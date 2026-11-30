import { requireUser } from '@/lib/auth';
import { adminClient } from '@/lib/supabase/admin';
import { fail, ok } from '@/lib/http';
import { EventSchema, rejectionCode, type AicbEvent } from '@/lib/events/schema';

export const dynamic = 'force-dynamic';

const MAX_BATCH = 50;
const MAX_FUTURE_MS = 5 * 60 * 1000;

// Caché breve del catálogo de asistentes (valores cerrados)
let assistantCache: { at: number; codes: Set<string> } | undefined;
async function assistantCodes(): Promise<Set<string>> {
  if (assistantCache && Date.now() - assistantCache.at < 60_000) return assistantCache.codes;
  const { data, error } = await adminClient().from('assistants').select('code').eq('active', true);
  if (error) throw error;
  assistantCache = { at: Date.now(), codes: new Set((data ?? []).map((r) => r.code as string)) };
  return assistantCache.codes;
}

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const body = (await req.json().catch(() => null)) as { events?: unknown } | null;
  const raw = body?.events;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_BATCH) {
    return fail(422, 'INVALID_BATCH', `events debe ser un arreglo de 1 a ${MAX_BATCH} elementos`);
  }

  const db = adminClient();

  // 1) Consentimiento vigente + seudónimo. Sin consentimiento no se registra nada.
  const { data: titularId, error: tErr } = await db.rpc('resolve_titular_if_consented', {
    p_user_id: auth.id,
  });
  if (tErr) return fail(500, 'INTERNAL', 'No se pudo procesar la solicitud');
  if (!titularId) {
    return fail(403, 'CONSENT_REQUIRED', 'Se requiere consentimiento vigente para registrar eventos');
  }

  // 2) Validar cada evento por separado: uno inválido no tumba el lote
  const assistants = await assistantCodes();
  const valid: AicbEvent[] = [];
  const rejected: { index: number; reason: string; event_name?: string }[] = [];

  raw.forEach((item, index) => {
    const parsed = EventSchema.safeParse(item);
    const name = typeof (item as { event_name?: unknown })?.event_name === 'string'
      ? ((item as { event_name: string }).event_name)
      : undefined;
    if (!parsed.success) {
      rejected.push({ index, reason: rejectionCode(parsed.error), event_name: name });
      return;
    }
    const e = parsed.data;
    if (Date.parse(e.occurred_at) > Date.now() + MAX_FUTURE_MS) {
      rejected.push({ index, reason: 'timestamp_in_future', event_name: e.event_name });
      return;
    }
    if ('assistant_type' in e && !assistants.has(e.assistant_type)) {
      rejected.push({ index, reason: 'unknown_catalog_value', event_name: e.event_name });
      return;
    }
    valid.push(e);
  });

  // 3) Una persona no puede publicar eventos sobre una actividad de otra
  let toInsert = valid;
  if (valid.length > 0) {
    const ids = [...new Set(valid.map((e) => e.activity_id))];
    const { data: foreign } = await db
      .from('events')
      .select('activity_id')
      .in('activity_id', ids)
      .neq('titular_id', titularId);
    const blocked = new Set((foreign ?? []).map((r) => r.activity_id as string));
    if (blocked.size > 0) {
      toInsert = [];
      valid.forEach((e) => {
        if (blocked.has(e.activity_id)) {
          rejected.push({ index: -1, reason: 'activity_not_owned', event_name: e.event_name });
        } else {
          toInsert.push(e);
        }
      });
    }
  }

  // 4) Inserción idempotente: event_id repetido se ignora
  let accepted = 0;
  if (toInsert.length > 0) {
    const rows = toInsert.map((e) => ({ ...e, titular_id: titularId }));
    const { data: inserted, error } = await db
      .from('events')
      .upsert(rows, { onConflict: 'event_id', ignoreDuplicates: true })
      .select('event_id');
    if (error) return fail(500, 'INTERNAL', 'No se pudieron guardar los eventos');
    accepted = inserted?.length ?? 0;
  }
  const duplicates = toInsert.length - accepted;

  // 5) Calidad de captura: se guarda solo categoría, sin contenido
  if (rejected.length > 0) {
    await db.from('ingestion_rejections').insert(
      rejected.map((r) => ({ event_name: r.event_name ?? null, reason_code: r.reason })),
    );
  }

  return ok(
    { accepted, duplicates, rejected: rejected.map(({ index, reason }) => ({ index, reason })) },
    {},
    { status: 202 },
  );
}
