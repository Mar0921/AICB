/**
 * Sesión con Supabase Auth (GoTrue) usando solo fetch: no requiere librerías.
 * Solo se usa la clave PUBLICABLE (VITE_SUPABASE_PUBLISHABLE_KEY); la secreta vive únicamente en el backend.
 *
 * El token guardado (access_token) es el que el backend valida en cada petición
 * con el encabezado  Authorization: Bearer <token>.
 */
const ENV = import.meta.env ?? {};
const SUPABASE_URL = String(ENV.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = String(ENV.VITE_SUPABASE_PUBLISHABLE_KEY || '');

const CLAVE_SESION = 'aicb-sesion';
export const CLAVE_ROL = 'aicb-rol';
const MARGEN_SEG = 60; // renueva el token un minuto antes de que venza

export class AuthError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

function ahoraSeg() {
  return Math.floor(Date.now() / 1000);
}

function exigirConfig() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    throw new AuthError('CONFIG', 'Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY en el archivo .env del frontend.');
  }
}

/* ---------- almacenamiento ---------- */

export function leerSesion() {
  try {
    const crudo = window.localStorage.getItem(CLAVE_SESION);
    const s = crudo ? JSON.parse(crudo) : null;
    return s && s.access_token ? s : null;
  } catch {
    return null;
  }
}

function guardarSesion(datos) {
  const expiraEn = Number(datos.expires_in) || 3600;
  const sesion = {
    access_token: datos.access_token,
    refresh_token: datos.refresh_token || null,
    expires_at: Number(datos.expires_at) || ahoraSeg() + expiraEn,
  };
  try {
    window.localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
  } catch {
    /* el navegador no permite guardar: la sesión durará solo mientras la pestaña esté abierta */
  }
  return sesion;
}

export function borrarSesion() {
  try {
    window.localStorage.removeItem(CLAVE_SESION);
    window.localStorage.removeItem(CLAVE_ROL);
  } catch {
    /* sin almacenamiento */
  }
}

export function haySesion() {
  return Boolean(leerSesion());
}

/** Guarda el rol que confirmó el backend (la interfaz solo conoce 'docente' y 'ceedi'). */
export function guardarRol(rol) {
  try {
    window.localStorage.setItem(CLAVE_ROL, rol);
  } catch {
    /* sin almacenamiento */
  }
}

/** Borra las guías ya vistas para que reaparezcan tras iniciar sesión. */
export function reiniciarGuias() {
  try {
    Object.keys(window.localStorage).forEach((k) => {
      if (k.indexOf('aicb-guia-') === 0) window.localStorage.removeItem(k);
    });
  } catch {
    /* sin almacenamiento */
  }
}

/* ---------- rol pendiente de registro (para el flujo con Google) ---------- */
const CLAVE_ROL_PENDIENTE = 'aicb-registro-rol';
const VIGENCIA_PENDIENTE_MS = 10 * 60 * 1000; // 10 minutos

export function guardarRolPendiente(rol) {
  try {
    window.localStorage.setItem(CLAVE_ROL_PENDIENTE, JSON.stringify({ rol: rol, ts: Date.now() }));
  } catch {
    /* sin almacenamiento */
  }
}

export function leerRolPendiente() {
  try {
    const crudo = window.localStorage.getItem(CLAVE_ROL_PENDIENTE);
    if (!crudo) return '';
    const o = JSON.parse(crudo);
    if (!o || !o.rol) {
      window.localStorage.removeItem(CLAVE_ROL_PENDIENTE);
      return '';
    }
    if (Date.now() - (o.ts || 0) > VIGENCIA_PENDIENTE_MS) {
      window.localStorage.removeItem(CLAVE_ROL_PENDIENTE);
      return '';
    }
    return String(o.rol);
  } catch {
    return '';
  }
}

export function limpiarRolPendiente() {
  try {
    window.localStorage.removeItem(CLAVE_ROL_PENDIENTE);
  } catch {
    /* sin almacenamiento */
  }
}

/* ---------- llamadas a Supabase Auth ---------- */

async function pedirAuth(ruta, cuerpo, { bearer } = {}) {
  exigirConfig();
  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/auth/v1${ruta}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new AuthError('NETWORK', 'No se pudo conectar con el servicio de autenticación. Revisa tu conexión.');
  }
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* respuesta sin cuerpo (por ejemplo, logout) */
  }
  if (!res.ok) {
    const code = (json && (json.error_code || json.code)) || `HTTP_${res.status}`;
    throw new AuthError(String(code), mensajeDeAuth(String(code), res.status));
  }
  return json;
}

function mensajeDeAuth(code, status) {
  if (code === 'invalid_credentials') return 'Correo o contraseña incorrectos.';
  if (code === 'email_not_confirmed') return 'Debes confirmar tu correo antes de ingresar.';
  if (code === 'over_request_rate_limit' || status === 429) return 'Demasiados intentos. Espera un momento e inténtalo de nuevo.';
  return 'No fue posible iniciar sesión. Inténtalo de nuevo.';
}

/** Inicia sesión con correo y contraseña. Guarda la sesión y la devuelve. */
export async function iniciarSesion(correo, clave) {
  const datos = await pedirAuth('/token?grant_type=password', { email: correo, password: clave });
  return guardarSesion(datos);
}

/** Redirige a Google (Supabase). Al volver, main.jsx llama a capturarSesionDeUrl(). */
export function iniciarConGoogle() {
  exigirConfig();
  const retorno = window.location.origin + window.location.pathname;
  window.location.href = `${SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(retorno)}`;
}

/**
 * Si la URL trae la sesión devuelta por Supabase (#access_token=...), la guarda y limpia la URL.
 * Devuelve true si capturó una sesión.
 */
export function capturarSesionDeUrl() {
  const hash = window.location.hash || '';
  if (!hash.includes('access_token=')) return false;
  const p = new URLSearchParams(hash.replace(/^#\/?/, ''));
  const token = p.get('access_token');
  if (!token) return false;
  guardarSesion({
    access_token: token,
    refresh_token: p.get('refresh_token'),
    expires_in: p.get('expires_in'),
    expires_at: p.get('expires_at'),
  });
  window.history.replaceState(null, '', window.location.pathname + window.location.search);
  return true;
}

let renovacion = null;

async function renovar(sesion) {
  if (!sesion.refresh_token) return null;
  // Una sola renovación a la vez: el refresh token de Supabase es de un solo uso.
  renovacion ??= pedirAuth('/token?grant_type=refresh_token', { refresh_token: sesion.refresh_token })
    .then(guardarSesion)
    .catch(() => null)
    .finally(() => {
      renovacion = null;
    });
  return renovacion;
}

/** Devuelve un access_token vigente (lo renueva si está por vencer) o null si no hay sesión. */
export async function obtenerToken() {
  const sesion = leerSesion();
  if (!sesion) return null;
  if (sesion.expires_at - ahoraSeg() > MARGEN_SEG) return sesion.access_token;
  const nueva = await renovar(sesion);
  if (!nueva) {
    borrarSesion();
    return null;
  }
  return nueva.access_token;
}

export async function cerrarSesion() {
  const sesion = leerSesion();
  borrarSesion();
  if (!sesion) return;
  try {
    await pedirAuth('/logout', null, { bearer: sesion.access_token });
  } catch {
    /* la sesión local ya se borró; si Supabase no responde no hay nada más que hacer */
  }
}
