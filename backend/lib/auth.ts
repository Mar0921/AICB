import { verifierClient } from '@/lib/supabase/admin';
import { fail } from '@/lib/http';

// Roles definidos en el documento: docente, colaborador CEEDi, rol técnico, custodio UAO.
export type Role = 'docente' | 'ceedi' | 'tecnico' | 'custodio';
const ROLES: Role[] = ['docente', 'ceedi', 'tecnico', 'custodio'];

export interface AuthedUser {
  id: string;
  role: Role;
  name: string;
  email: string;
}

/**
 * Valida el token Bearer con Supabase Auth y comprueba el rol.
 * El rol se lee de app_metadata (solo editable desde el servidor), nunca de user_metadata.
 * Sin rol asignado se asume 'docente' (mínimo privilegio).
 */
export async function requireUser(
  req: Request,
  allowed?: Role[],
): Promise<AuthedUser | Response> {
  const header = req.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return fail(401, 'UNAUTHENTICATED', 'Falta el token de sesión');

  const { data, error } = await verifierClient().auth.getUser(token);
  if (error || !data.user) return fail(401, 'UNAUTHENTICATED', 'Sesión inválida o vencida');

  const raw = data.user.app_metadata?.role as string | undefined;
  const role: Role = ROLES.includes(raw as Role) ? (raw as Role) : 'docente';

  if (allowed && !allowed.includes(role)) {
    return fail(403, 'FORBIDDEN', 'No tienes permiso para esta acción');
  }
  const meta = (data.user.user_metadata ?? {}) as Record<string, unknown>;
  const name = String(meta.full_name || meta.name || data.user.email || '').trim();
  const email = String(data.user.email || '').trim();
  return { id: data.user.id, role, name, email };
}
