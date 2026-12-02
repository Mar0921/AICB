import { fail } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const filePath = path.join('/');

  const supabaseUrl = process.env.SUPABASE_URL;
  if (!supabaseUrl) return fail(500, 'CONFIG', 'Falta SUPABASE_URL');

  const publicUrl = `${supabaseUrl}/storage/v1/object/public/chat-archivos/${encodeURIComponent(filePath)}`;
  return Response.redirect(publicUrl, 302);
}