import { requireUser } from '@/lib/auth';
import { ok, fail } from '@/lib/http';
import { adminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const formData = await req.formData();
  const file = formData.get('file') as File | null;
  if (!file) return fail(400, 'BAD_REQUEST', 'file requerido');

  const maxSize = 50 * 1024 * 1024; // 50MB
  if (file.size > maxSize) return fail(400, 'FILE_TOO_LARGE', 'El archivo supera 50MB');

  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const timestamp = Date.now();
  const path = `chat/${auth.id}/${timestamp}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

  const { error } = await adminClient()
    .storage
    .from('chat-archivos')
    .upload(path, file, { contentType: file.type, upsert: false });

  if (error) return fail(500, 'UPLOAD_ERROR', error.message);

  return ok({ path, name: file.name, size: file.size, type: file.type });
}