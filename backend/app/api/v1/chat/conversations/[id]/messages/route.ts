import { requireUser } from '@/lib/auth';
import { ok, fail } from '@/lib/http';
import { adminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { id } = await params;
  // verify participant
  const { data: conv } = await adminClient().from('chat_conversations').select('user_a_id,user_b_id').eq('id', id).single();
  if (!conv || (conv.user_a_id !== auth.id && conv.user_b_id !== auth.id)) return fail(403, 'FORBIDDEN', 'No participas');
  const { data, error } = await adminClient()
    .from('chat_messages')
    .select('*')
    .eq('conversation_id', id)
    .order('sent_at', { ascending: true });
  if (error) return fail(500, 'DB_ERROR', error.message);
  return ok(data ?? []);
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;
  const { id } = await params;
  const { data: conv } = await adminClient().from('chat_conversations').select('user_a_id,user_b_id').eq('id', id).single();
  if (!conv || (conv.user_a_id !== auth.id && conv.user_b_id !== auth.id)) return fail(403, 'FORBIDDEN', 'No participas');
  const body = await req.json().catch(() => ({}));
  const text = body?.message_text ?? null;
  const files = Array.isArray(body?.file_paths) ? body.file_paths : [];
  const { data, error } = await adminClient()
    .from('chat_messages')
    .insert({ conversation_id: id, sender_id: auth.id, message_text: text, file_paths: files })
    .select('*')
    .single();
  if (error) return fail(500, 'DB_ERROR', error.message);
  return ok(data);
}
