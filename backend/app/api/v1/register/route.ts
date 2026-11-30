import { z } from 'zod';
import { requireUser } from '@/lib/auth';
import { adminClient } from '@/lib/supabase/admin';
import { fail, ok } from '@/lib/http';

export const dynamic = 'force-dynamic';

const Rol = z.enum(['docente', 'ceedi', 'tecnico', 'custodio']);

const Body = z.strictObject({
  nombre: z.string().min(1).max(120),
  email: z.string().email(),
  password: z.string().min(6).max(72),
  rol: Rol.default('docente'),
});

/** Registro con correo y contraseña. Crea el usuario de auth con su rol y la fila en public.usuarios. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(422, 'INVALID_BODY', 'Cuerpo inválido');

  const { nombre, email, password, rol } = parsed.data;
  const admin = adminClient();

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: nombre },
    app_metadata: { role: rol, provider: 'email', providers: ['email'] },
  });

  if (error || !data.user) {
    const yaExiste = /already|exists|registered|duplicate/i.test(error?.message ?? '');
    return fail(
      yaExiste ? 409 : 500,
      yaExiste ? 'EMAIL_EXISTS' : 'INTERNAL',
      yaExiste ? 'Ese correo ya está registrado.' : 'No se pudo crear la cuenta.',
    );
  }

  const uid = data.user.id;
  await admin.from('usuarios').upsert(
    { user_id: uid, nombre, email, rol, updated_at: new Date().toISOString() },
    { onConflict: 'user_id' },
  );

  return ok({ id: uid, email, rol }, {}, { status: 201 });
}

const RolBody = z.strictObject({ rol: Rol });

/** Fija el rol del usuario que acaba de entrar con Google (requiere su token de sesión). */
export async function PATCH(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const parsed = RolBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(422, 'INVALID_BODY', 'Cuerpo inválido');

  const admin = adminClient();
  const { data: userData } = await admin.auth.admin.getUserById(auth.id);
  const previo = (userData?.user?.app_metadata ?? {}) as Record<string, unknown>;

  const { error } = await admin.auth.admin.updateUserById(auth.id, {
    app_metadata: { ...previo, role: parsed.data.rol },
  });
  if (error) return fail(500, 'INTERNAL', 'No se pudo asignar el rol');

  await admin.from('usuarios').upsert(
    {
      user_id: auth.id,
      nombre: auth.name || auth.email,
      email: auth.email,
      rol: parsed.data.rol,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );

  return ok({ rol: parsed.data.rol });
}

/** Elimina la cuenta de auth de un usuario que inició con Google pero no está registrado. */
export async function DELETE(req: Request) {
  const auth = await requireUser(req);
  if (auth instanceof Response) return auth;

  const { error } = await adminClient().auth.admin.deleteUser(auth.id);
  if (error) return fail(500, 'INTERNAL', 'No se pudo eliminar la cuenta');
  return ok({ deleted: true });
}