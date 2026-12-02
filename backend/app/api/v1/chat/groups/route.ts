import { requireUser } from '@/lib/auth';
import { ok, fail } from '@/lib/http';
import { adminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  // Obtener IDs de grupos donde el usuario es miembro
  const { data: memberGroups, error: memberError } = await adminClient()
    .from('chat_group_members')
    .select('group_id')
    .eq('user_id', auth.id);

  if (memberError) return fail(500, 'DB_ERROR', memberError.message);

  const groupIds = (memberGroups ?? []).map(m => m.group_id);
  if (groupIds.length === 0) return ok([]);

  const { data: groups, error: groupsError } = await adminClient()
    .from('chat_groups')
    .select('*')
    .in('id', groupIds)
    .order('updated_at', { ascending: false });

  if (groupsError) return fail(500, 'DB_ERROR', groupsError.message);

  // Obtener miembros de cada grupo con sus perfiles
  const allMemberRows = await adminClient()
    .from('chat_group_members')
    .select('group_id, user_id')
    .in('group_id', groupIds);

  const userIds = [...new Set((allMemberRows.data ?? []).map(m => m.user_id))];
  const profileMap: Record<string, { id: string; name: string; email: string; role: string }> = {};

  if (userIds.length > 0) {
    const { data: { users } } = await adminClient().auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of users ?? []) {
      const meta = u.user_metadata || {};
      profileMap[u.id] = {
        id: u.id,
        name: meta.full_name || meta.name || u.email?.split('@')[0] || 'Usuario',
        email: u.email || '',
        role: meta.role || 'docente'
      };
    }
  }

  const result = (groups ?? []).map(g => {
    const members = (allMemberRows.data ?? [])
      .filter(m => m.group_id === g.id)
      .map(m => profileMap[m.user_id] || { id: m.user_id, name: 'Usuario', email: '', role: 'docente' });
    return { ...g, members };
  });

  return ok(result);
}

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const body = await req.json().catch(() => ({}));
  const name = String(body?.name ?? '').trim();
  const memberIds: string[] = Array.isArray(body?.member_ids) ? body.member_ids : [];

  if (!name) return fail(400, 'BAD_REQUEST', 'nombre requerido');
  if (memberIds.length < 1) return fail(400, 'BAD_REQUEST', 'al menos un integrante requerido');

  // Crear grupo
  const { data: group, error: groupError } = await adminClient()
    .from('chat_groups')
    .insert({ name, created_by: auth.id })
    .select('*')
    .single();

  if (groupError) return fail(500, 'DB_ERROR', groupError.message);

  // Agregar miembros (incluyendo al creador)
  const allMembers = [...new Set([auth.id, ...memberIds])];
  const memberRows = allMembers.map(uid => ({ group_id: group.id, user_id: uid }));

  const { error: membersError } = await adminClient()
    .from('chat_group_members')
    .insert(memberRows);

  if (membersError) return fail(500, 'DB_ERROR', membersError.message);

  return ok(group);
}