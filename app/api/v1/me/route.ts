import { requireUser } from '@/lib/auth';
import { ok } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  // Solo comodidad para la interfaz; el backend vuelve a validar cada acción.
  return ok({ role: auth.role });
}
