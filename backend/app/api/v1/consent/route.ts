import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { adminClient } from '@/lib/supabase/admin';
import { fail, ok } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const { data, error } = await adminClient().rpc('get_consent', { p_user_id: auth.id });
  if (error) return fail(500, 'INTERNAL', 'No se pudo consultar el consentimiento');
  return ok(data?.[0] ?? null);
}

const Body = z.strictObject({
  decision: z.boolean(),
  policy_version: z.string().min(1).max(40),
});

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(422, 'INVALID_BODY', 'Cuerpo inválido');

  const { error } = await adminClient().rpc('record_consent', {
    p_user_id: auth.id,
    p_decision: parsed.data.decision,
    p_policy_version: parsed.data.policy_version,
  });
  if (error) return fail(500, 'INTERNAL', 'No se pudo registrar la decisión');
  return ok({ decision: parsed.data.decision, policy_version: parsed.data.policy_version }, {}, { status: 201 });
}
