import { z } from 'zod';

/**
 * Contrato de los 8 eventos del Tracking Plan.
 * Cada objeto es ESTRICTO: cualquier propiedad no autorizada (por ejemplo 'prompt_text')
 * se rechaza. El cliente NO envía titular_id: lo asigna el servidor.
 */
const slug = z.string().regex(/^[a-z0-9_]{1,40}$/);
const catalogId = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);

const base = {
  event_id: z.uuid(),
  schema_version: z.string().regex(/^\d+\.\d+$/),
  occurred_at: z.iso.datetime({ offset: true }),
  session_id: z.uuid(),
  activity_id: z.uuid(),
  // Dimensiones: solo si están disponibles y autorizadas por la institución
  academic_period_id: catalogId.optional(),
  faculty_id: catalogId.optional(),
  department_id: catalogId.optional(),
  program_id: catalogId.optional(),
  component_type: slug.optional(),
};

export const EventSchema = z.discriminatedUnion('event_name', [
  z.strictObject({ ...base, event_name: z.literal('activity_created') }),
  z.strictObject({ ...base, event_name: z.literal('activity_started'), assistant_type: slug }),
  z.strictObject({
    ...base,
    event_name: z.literal('prompt_submitted'),
    prompt_id: z.uuid(),
    assistant_type: slug,
    prompt_length: z.number().int().min(0).max(100_000).optional(), // M05: solo si se justifica
  }),
  z.strictObject({
    ...base,
    event_name: z.literal('ai_suggestion_generated'),
    prompt_id: z.uuid(),
    suggestion_id: z.uuid(),
    assistant_type: slug,
    response_time_ms: z.number().int().min(0).max(600_000),
  }),
  z.strictObject({
    ...base,
    event_name: z.literal('ai_suggestion_resolved'),
    suggestion_id: z.uuid(),
    resolution_type: z.enum(['accepted', 'rejected', 'adjustment_requested']),
  }),
  z.strictObject({
    ...base,
    event_name: z.literal('manual_edit_applied'),
    edited_field: z.string().regex(/^[a-z_]{1,40}$/), // nombre de campo, nunca el texto
  }),
  z.strictObject({
    ...base,
    event_name: z.literal('activity_exported'),
    export_format: z.enum(['docx', 'pdf', 'xlsx']),
  }),
  z.strictObject({ ...base, event_name: z.literal('activity_completed') }),
]);

export type AicbEvent = z.infer<typeof EventSchema>;

/** Traduce los errores de Zod a un código de rechazo sin contenido. */
export function rejectionCode(error: z.ZodError): string {
  if (error.issues.some((i) => i.code === 'unrecognized_keys')) return 'unauthorized_property';
  if (error.issues.some((i) => i.code === 'invalid_union')) return 'unknown_event';
  return 'invalid_schema';
}
