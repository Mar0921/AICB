// SOLO SERVIDOR. Nunca importar desde código que llegue al navegador.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const opts = { auth: { persistSession: false, autoRefreshToken: false } } as const;

function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Falta la variable de entorno ${name}`);
  return v;
}

let admin: SupabaseClient | undefined;
let verifier: SupabaseClient | undefined;

/** Cliente con la clave secreta: omite RLS. Úsalo solo tras verificar usuario y rol. */
export function adminClient(): SupabaseClient {
  admin ??= createClient(need('SUPABASE_URL'), need('SUPABASE_SECRET_KEY'), opts);
  return admin;
}

/** Cliente con la clave publicable: solo para validar el token del usuario. */
export function verifierClient(): SupabaseClient {
  verifier ??= createClient(need('SUPABASE_URL'), need('SUPABASE_PUBLISHABLE_KEY'), opts);
  return verifier;
}
