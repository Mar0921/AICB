import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { adminClient } from '@/lib/supabase/admin';
import { fail, ok } from '@/lib/http';

export const dynamic = 'force-dynamic';

const Query = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  window_days: z.coerce.number().int().min(1).max(365).default(30),
  faculty_id: z.string().max(40).optional(),
  program_id: z.string().max(40).optional(),
  academic_period_id: z.string().max(40).optional(),
});

type Row = Record<string, number | string>;

const rate = (num: number, den: number) =>
  den > 0 ? Math.round((num / den) * 1000) / 10 : null;

export async function GET(req: Request) {
  const auth = await requireUser(req, ['ceedi', 'tecnico']);
  if (auth instanceof Response) return auth;

  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return fail(422, 'INVALID_QUERY', 'Parámetros inválidos');
  const q = parsed.data;
  if (q.from >= q.to) return fail(422, 'INVALID_QUERY', 'from debe ser anterior a to');

  const { data, error } = await adminClient().rpc('compute_indicators', {
    p_from: q.from.toISOString(),
    p_to: q.to.toISOString(),
    p_window: `${q.window_days} days`,
    p_faculty_id: q.faculty_id ?? null,
    p_program_id: q.program_id ?? null,
    p_period_id: q.academic_period_id ?? null,
  });
  if (error || !data?.[0]) return fail(500, 'INTERNAL', 'No se pudieron calcular los indicadores');

  const r = data[0] as Row;
  const n = (k: string) => Number(r[k]);

  const minGroup = Number(process.env.MIN_GROUP_SIZE ?? 5);
  const meta = {
    period: { from: q.from.toISOString(), to: q.to.toISOString() },
    filters: {
      faculty_id: q.faculty_id ?? null,
      program_id: q.program_id ?? null,
      academic_period_id: q.academic_period_id ?? null,
    },
    window_days: q.window_days,
    min_group_size: minGroup,
    methodology_version: r.methodology_version,
    calculated_at: r.calculated_at,
    coverage: null, // pendiente: definir cómo medir la cobertura de instrumentación
  };

  // Umbral de agrupación: no se exponen resultados de grupos pequeños
  if (n('distinct_titulares') < minGroup) {
    return ok(null, { ...meta, status: 'restricted', reason: 'MIN_GROUP_SIZE' });
  }

  return ok(
    {
      'IND-01': { created: n('ind_01_created'), started: n('ind_01_started') },
      'IND-02': {
        rate_pct: rate(n('ind_02_exported'), n('ind_02_cohort')),
        numerator: n('ind_02_exported'),
        denominator: n('ind_02_cohort'),
      },
      'IND-03': {
        rate_pct: rate(n('ind_03_completed'), n('ind_02_cohort')),
        numerator: n('ind_03_completed'),
        denominator: n('ind_02_cohort'),
      },
      'IND-04': { prompts: n('ind_04_prompts'), suggestions_generated: n('ind_04_suggestions') },
      'IND-05': {
        generated: n('ind_05_generated'),
        resolved:
          n('ind_05_accepted') + n('ind_05_rejected') + n('ind_05_adjustment'),
        pending:
          n('ind_05_generated') -
          (n('ind_05_accepted') + n('ind_05_rejected') + n('ind_05_adjustment')),
        resolution_rate_pct: rate(
          n('ind_05_accepted') + n('ind_05_rejected') + n('ind_05_adjustment'),
          n('ind_05_generated'),
        ),
        by_resolution: {
          accepted: n('ind_05_accepted'),
          rejected: n('ind_05_rejected'),
          adjustment_requested: n('ind_05_adjustment'),
        },
      },
      'IND-06': { manual_edits: n('ind_06_edits') },
    },
    { ...meta, status: 'ok' },
  );
}
