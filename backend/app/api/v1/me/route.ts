import { requireUser } from '@/lib/auth';
import { ok } from '@/lib/http';
import { adminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  // ¿Existe una fila en public.usuarios? Solo el registro crea usuarios; el login con Google no.
  const { data } = await adminClient()
    .from('usuarios')
    .select('user_id')
    .eq('user_id', auth.id)
    .maybeSingle();

  // Solo comodidad para la interfaz; el backend vuelve a validar cada acción.
  return ok({ id: auth.id, role: auth.role, name: auth.name, email: auth.email, registered: !!data });
}