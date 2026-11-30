import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { adminClient } from '@/lib/supabase/admin';
import { fail, ok } from '@/lib/http';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const { data, error } = await adminClient()
    .from('usuarios')
    .select('nombre, email, rol, telefono, extension, dependencia, especialidad, bio')
    .eq('user_id', auth.id)
    .maybeSingle();
  if (error) return fail(500, 'INTERNAL', 'No se pudo consultar el perfil');

  return ok(
    data ?? {
      nombre: auth.name || auth.email,
      email: auth.email,
      rol: auth.role,
      telefono: '',
      extension: '',
      dependencia: '',
      especialidad: '',
      bio: '',
    },
  );
}

const Body = z.strictObject({
  nombre: z.string().min(1).max(120),
  telefono: z.string().max(40).default(''),
  extension: z.string().max(20).default(''),
  dependencia: z.string().max(160).default(''),
  especialidad: z.string().max(200).default(''),
  bio: z.string().max(500).default(''),
});

export async function PUT(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(422, 'INVALID_BODY', 'Cuerpo inválido');

  const { error } = await adminClient()
    .from('usuarios')
    .upsert(
      {
        user_id: auth.id,
        nombre: parsed.data.nombre,
        email: auth.email,
        rol: auth.role,
        telefono: parsed.data.telefono,
        extension: parsed.data.extension,
        dependencia: parsed.data.dependencia,
        especialidad: parsed.data.especialidad,
        bio: parsed.data.bio,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
  if (error) return fail(500, 'INTERNAL', 'No se pudo guardar el perfil');

  return ok(parsed.data);
}