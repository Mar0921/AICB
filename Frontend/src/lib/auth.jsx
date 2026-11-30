import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from './supabase.js';

/**
 * Sesión y rol reales (Supabase Auth). El rol viene de app_metadata.role, que el usuario
 * no puede editar. El backend vuelve a validar el rol en cada petición: esto es solo para
 * decidir qué interfaz mostrar.
 *
 * Roles del backend: docente (por defecto), ceedi, tecnico, custodio.
 * Interfaz: 'ceedi' para ceedi y tecnico (ambos ven la analítica); 'docente' para el resto.
 */
const ROLES_INTERFAZ_CEEDI = ['ceedi', 'tecnico'];

export function rolDeInterfaz(role) {
  return ROLES_INTERFAZ_CEEDI.includes(role) ? 'ceedi' : 'docente';
}

export const ROL_TEXTO = {
  docente: 'Docente UAO',
  ceedi: 'Colaborador CEEDi',
  tecnico: 'Equipo técnico',
  custodio: 'Custodio UAO',
};

/**
 * Muchas páginas deciden su vista leyendo localStorage['aicb-rol'].
 * Aquí lo escribe la sesión real (antes lo escribía la navegación), así esas páginas
 * no necesitan cambios.
 */
function sincronizarRolEnPaginas(user) {
  try {
    if (user) window.localStorage.setItem('aicb-rol', rolDeInterfaz(user.app_metadata?.role));
    else window.localStorage.removeItem('aicb-rol');
  } catch {
    /* el navegador no permite guardar: las páginas usan docente */
  }
}

const AuthContext = createContext({
  loading: true, session: null, user: null, role: null, rolUI: null,
  signOut: async () => {},
});

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let vivo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!vivo) return;
      sincronizarRolEnPaginas(data.session?.user ?? null);
      setSession(data.session);
      setLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_evento, s) => {
      sincronizarRolEnPaginas(s?.user ?? null);
      setSession(s);
    });
    return () => {
      vivo = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const value = useMemo(() => {
    const user = session?.user ?? null;
    const role = user ? user.app_metadata?.role ?? 'docente' : null;
    return {
      loading,
      session,
      user,
      role,
      rolUI: user ? rolDeInterfaz(role) : null,
      signOut: async () => {
        await supabase.auth.signOut();
        sincronizarRolEnPaginas(null);
      },
    };
  }, [session, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

// Para las páginas con class Logic (no pueden usar hooks).
export async function iniciarSesion(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  // Se fija el rol antes de navegar, para que la primera página ya use la vista correcta.
  sincronizarRolEnPaginas(data.user);
}

export function mensajeDeLogin(err) {
  const code = err?.code;
  if (code === 'invalid_credentials') return 'Correo o contraseña incorrectos.';
  if (code === 'email_not_confirmed') return 'Debes confirmar tu correo antes de ingresar.';
  if (err?.status === 0 || err?.name === 'AuthRetryableFetchError') return 'No hay conexión con el servidor. Inténtalo de nuevo.';
  if (err?.status === 429) return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.';
  return 'No fue posible iniciar sesión. Inténtalo de nuevo.';
}
