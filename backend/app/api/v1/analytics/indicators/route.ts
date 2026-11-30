import { requireUser } from '@/lib/auth';
import { ok } from '@/lib/http';
import { INDICATORS } from '@/lib/indicators';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireUser(req, ['ceedi', 'tecnico']);
  if (auth instanceof Response) return auth;
  return ok(INDICATORS);
}
