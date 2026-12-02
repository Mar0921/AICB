import { requireUser } from '@/lib/auth';
import { ok, fail } from '@/lib/http';
import { adminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const { data: convs, error } = await adminClient()
    .from('chat_conversations')
    .select('*')
    .or(`user_a_id.eq.${auth.id},user_b_id.eq.${auth.id}`)
    .order('updated_at', { ascending: false });
  if (error) return fail(500, 'DB_ERROR', error.message);

  const conversations = convs ?? [];
  const otherIds = conversations.map(c => c.user_a_id === auth.id ? c.user_b_id : c.user_a_id);

  // Fetch profiles from auth.users via admin API
  const profileMap: Record<string, { id: string; name: string; email: string; role: string }> = {};
  if (otherIds.length > 0) {
    const { data: { users }, error: usersError } = await adminClient().auth.admin.listUsers({
      page: 1,
      perPage: 1000
    });
    if (!usersError && users) {
      for (const u of users) {
        const meta = u.user_metadata || {};
        profileMap[u.id] = {
          id: u.id,
          name: meta.full_name || meta.name || u.email?.split('@')[0] || 'Usuario',
          email: u.email || '',
          role: meta.role || 'docente'
        };
      }
    }
  }

const result = conversations.map(c => {
    const otherId = c.user_a_id === auth.id ? c.user_b_id : c.user_a_id;
    const otherProfile = profileMap[otherId] || { id: otherId, name: 'Usuario', email: '', role: 'docente' };
    const myId = auth.id;
    const myProfile = profileMap[myId] || { id: myId, name: 'Usuario', email: '', role: 'docente' };
    return {
      ...c,
      user_a: c.user_a_id === myId ? myProfile : otherProfile,
      user_b: c.user_b_id === myId ? myProfile : otherProfile
    };
  });

  return ok(result);
}

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const body = await req.json().catch(() => ({}));
  const other = String(body?.user_id ?? '');
  if (!other) return fail(400, 'BAD_REQUEST', 'user_id requerido');
  const { data: id, error } = await adminClient().rpc('get_or_create_conversation', {
    p_user_a_id: auth.id,
    p_user_b_id: other,
  });
  if (error) return fail(500, 'DB_ERROR', error.message);
  const { data: conv } = await adminClient()
    .from('chat_conversations')
    .select('*')
    .eq('id', id)
    .single();
  return ok(conv);
}