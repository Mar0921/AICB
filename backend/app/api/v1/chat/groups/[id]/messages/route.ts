import { requireUser } from '@/lib/auth';
import { ok, fail } from '@/lib/http';
import { adminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

async function verifyGroupMember(groupId: string, userId: string): Promise<boolean> {
  const { data } = await adminClient()
    .from('chat_group_members')
    .select('id')
    .eq('group_id', groupId)
    .eq('user_id', userId)
    .single();
  return !!data;
}

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { id } = await params;

  const isMember = await verifyGroupMember(id, auth.id);
  if (!isMember) return fail(403, 'FORBIDDEN', 'No eres miembro del grupo');

  const { data, error } = await adminClient()
    .from('chat_messages')
    .select('*')
    .eq('group_id', id)
    .order('sent_at', { ascending: true });

  if (error) return fail(500, 'DB_ERROR', error.message);

  const rows = data ?? [];

  // Resolver nombre del remitente
  const senderIds = [...new Set(rows.map(m => m.sender_id).filter(Boolean))];
  const nameMap: Record<string, string> = {};
  if (senderIds.length > 0) {
    const { data: { users } } = await adminClient().auth.admin.listUsers({ page: 1, perPage: 1000 });
    for (const u of users ?? []) {
      const meta = u.user_metadata || {};
      nameMap[u.id] = meta.full_name || meta.name || u.email?.split('@')[0] || 'Usuario';
    }
  }

  const result = rows.map(m => ({ ...m, sender_name: nameMap[m.sender_id] || 'Usuario' }));
  return ok(result);
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { id } = await params;

  const isMember = await verifyGroupMember(id, auth.id);
  if (!isMember) return fail(403, 'FORBIDDEN', 'No eres miembro del grupo');

  const body = await req.json().catch(() => ({}));
  const text = body?.message_text ?? null;
  const files = Array.isArray(body?.file_paths) ? body.file_paths : [];

  const { data, error } = await adminClient()
    .from('chat_messages')
    .insert({ group_id: id, sender_id: auth.id, message_text: text, file_paths: files })
    .select('*')
    .single();

  if (error) return fail(500, 'DB_ERROR', error.message);
  return ok(data);
}