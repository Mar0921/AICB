import { requireUser } from '@/lib/auth';
import { ok, fail } from '@/lib/http';
import { adminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const url = new URL(req.url);
  const q = url.searchParams.get('q')?.trim().toLowerCase();
  if (!q || q.length < 2) return ok([]);

  // Usar admin API de Supabase para buscar en auth.users
  const { data: { users }, error } = await adminClient().auth.admin.listUsers({
    page: 1,
    perPage: 1000
  });

  if (error) return fail(500, 'DB_ERROR', error.message);

  const filtered = (users ?? [])
    .filter(u => u.id !== auth.id)
    .filter(u => {
      const email = (u.email || '').toLowerCase();
      const meta = u.user_metadata || {};
      const name = (meta.full_name || meta.name || '').toLowerCase();
      return email.includes(q) || name.includes(q);
    })
    .slice(0, 10)
    .map(u => {
      const meta = u.user_metadata || {};
      return {
        id: u.id,
        email: u.email,
        name: meta.full_name || meta.name || u.email?.split('@')[0] || 'Usuario',
        role: meta.role || 'docente'
      };
    });

  return ok(filtered);
}