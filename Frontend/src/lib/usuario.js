/**
 * Datos del usuario en sesión (nombre, correo, iniciales) para la interfaz.
 * Se guardan al iniciar sesión (sincronizarRol) y se leen en el badge de cada pantalla.
 * La fuente real es GET /api/v1/me; aquí solo se persiste en localStorage.
 */
const K_NOMBRE = 'aicb-nombre';
const K_EMAIL = 'aicb-email';
const K_INICIALES = 'aicb-iniciales';

function leer(k) {
  try {
    return window.localStorage.getItem(k) || '';
  } catch {
    return '';
  }
}

function nombreDesdeEmail(email) {
  const base = String(email || '').split('@')[0] || '';
  const partes = base.split(/[._-]+/).filter(Boolean);
  if (!partes.length) return '';
  return partes.map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

function inicialesDe(nombre) {
  const p = String(nombre || '').trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '';
  return (p[0].charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase();
}

/** Guarda nombre y correo del usuario real y deriva las iniciales. */
export function guardarUsuario({ nombre, email } = {}) {
  try {
    const nom = (nombre && String(nombre).trim()) || nombreDesdeEmail(email) || 'Usuario';
    const em = email || '';
    window.localStorage.setItem(K_NOMBRE, nom);
    if (em) window.localStorage.setItem(K_EMAIL, em);
    window.localStorage.setItem(K_INICIALES, inicialesDe(nom) || 'U');
  } catch {
    /* el navegador no permite guardar: se ignora */
  }
}

export function usuarioNombre() {
  return leer(K_NOMBRE) || nombreDesdeEmail(leer(K_EMAIL)) || 'Usuario';
}

export function usuarioEmail() {
  return leer(K_EMAIL);
}

export function usuarioIniciales() {
  return leer(K_INICIALES) || inicialesDe(usuarioNombre()) || 'U';
}

/** Etiqueta de rol para la interfaz: 'Colaboradora CEEDi' o 'Docente UAO'. */
export function usuarioRol() {
  let rol = 'docente';
  try {
    rol = window.localStorage.getItem('aicb-rol') === 'ceedi' ? 'ceedi' : 'docente';
  } catch {
    rol = 'docente';
  }
  return rol === 'ceedi' ? 'Colaboradora CEEDi' : 'Docente UAO';
}