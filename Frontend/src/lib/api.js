/**
 * Cliente del backend AICB (Next.js, /api/v1/...).
 *
 * - En desarrollo deja VITE_API_URL vacío: Vite reenvía /api a VITE_DEV_API_TARGET (ver vite.config.js).
 * - En producción, si el backend está en otro dominio, define VITE_API_URL y agrega el dominio
 *   del frontend a ALLOWED_ORIGIN del backend (CORS).
 *
 * El backend responde { data, meta } si todo sale bien y { error: { code, message, request_id } } si no.
 */
import { navigate } from './router.js';
import { borrarSesion, guardarRol, obtenerToken } from './auth.js';
import { guardarUsuario } from './usuario.js';

const ENV = import.meta.env ?? {};
const BASE = String(ENV.VITE_API_URL || '').replace(/\/$/, '');
const API = `${BASE}/api/v1`;
const SUPABASE_URL = String(ENV.VITE_SUPABASE_URL || '').replace(/\/$/, '');

/** Devuelve la URL del archivo (pasa por el backend para redirigir al bucket público). */
export function urlArchivo(path) {
  if (!path) return '';
  return `${API}/chat/files/${path}`;
}

export class ApiError extends Error {
  constructor(status, code, message, requestId) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.requestId = requestId || null;
  }
}

async function peticion(ruta, { metodo = 'GET', cuerpo, consulta, timeoutMs = 90000 } = {}) {
  const token = await obtenerToken();
  if (!token) {
    sesionExpirada();
    throw new ApiError(401, 'UNAUTHENTICATED', 'Tu sesión venció. Inicia sesión de nuevo.');
  }

  let url = `${API}${ruta}`;
  if (consulta) {
    const qs = new URLSearchParams();
    Object.entries(consulta).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    });
    const texto = qs.toString();
    if (texto) url += `?${texto}`;
  }

  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(url, {
      method: metodo,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(cuerpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
      signal: control.signal,
    });
  } catch (e) {
    if (e && e.name === 'AbortError') {
      throw new ApiError(0, 'TIMEOUT', 'El servidor tardó demasiado en responder. Inténtalo de nuevo.');
    }
    throw new ApiError(0, 'NETWORK', 'No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.');
  } finally {
    clearTimeout(temporizador);
  }

  let json = null;
  try {
    json = await res.json();
  } catch {
    /* sin cuerpo JSON */
  }

  if (!res.ok) {
    const e = (json && json.error) || {};
    if (res.status === 401) sesionExpirada();
    throw new ApiError(res.status, e.code || `HTTP_${res.status}`, e.message || `Error ${res.status} del servidor.`, e.request_id);
  }
  return json || { data: null, meta: {} };
}

function sesionExpirada() {
  borrarSesion();
  navigate('/iniciar-sesion');
}

/* ---------- Endpoints ---------- */

/** GET /me → rol real del usuario según el backend. */
export async function obtenerPerfil() {
  return (await peticion('/me')).data;
}

/** GET /profile → perfil editable guardado en public.usuarios. */
export async function obtenerPerfilUsuario() {
  return (await peticion('/profile')).data;
}

/** PUT /profile → guarda nombre y datos de contacto en public.usuarios. */
export async function guardarPerfilUsuario(datos) {
  return (await peticion('/profile', { metodo: 'PUT', cuerpo: datos })).data;
}

/** POST /register → crea la cuenta (correo+contraseña) con rol y fila en public.usuarios. No requiere token. */
export async function registrarUsuario(datos) {
  let res;
  try {
    res = await fetch(`${API}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(datos),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'No se pudo conectar con el servidor.');
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (json && json.error) || {};
    throw new ApiError(res.status, e.code || `HTTP_${res.status}`, e.message || 'No se pudo crear la cuenta.');
  }
  return json.data;
}

/** PATCH /register → fija el rol del usuario que entró con Google (requiere sesión). */
export async function fijarRolRegistro(rol) {
  return (await peticion('/register', { metodo: 'PATCH', cuerpo: { rol } })).data;
}

/** DELETE /register → elimina la cuenta de un usuario Google no registrado. */
export async function eliminarCuentaNoRegistrada() {
  return (await peticion('/register', { metodo: 'DELETE' })).data;
}

/**
 * La interfaz solo distingue 'docente' y 'ceedi'.
 * Los roles ceedi y tecnico ven las pantallas de CEEDi (son los que pueden consultar la analítica).
 */
export function rolDeInterfaz(rolBackend) {
  return rolBackend === 'ceedi' || rolBackend === 'tecnico' ? 'ceedi' : 'docente';
}

/** Consulta el rol al backend, lo guarda para la interfaz y devuelve el perfil completo. */
export async function sincronizarRol() {
  const perfil = (await obtenerPerfil()) || {};
  const rol = rolDeInterfaz(perfil.role);
  guardarRol(rol);
  guardarUsuario({ nombre: perfil.name, email: perfil.email });
  return perfil;
}

/** GET /agents → catálogo público de asistentes (sin instrucciones internas). */
export async function listarAsistentes() {
  return (await peticion('/agents')).data;
}

/**
 * POST /agents/:id/run → ejecuta un asistente.
 * ids válidos: diseno_curricular, diseno_microcurricular, actividades_aprendizaje,
 * instrumentos_evaluacion, aurea, guion_tecnico.
 * Devuelve { agent, output, responseId, model, durationMs }.
 */
export async function ejecutarAsistente(agentId, mensaje) {
  return (await peticion(`/agents/${encodeURIComponent(agentId)}/run`, { metodo: 'POST', cuerpo: { message: mensaje } })).data;
}

/** GET /consent → decisión vigente o null. */
export async function obtenerConsentimiento() {
  return (await peticion('/consent')).data;
}

/** POST /consent → registra aceptación o rechazo de la política. */
export async function registrarConsentimiento(decision, versionPolitica) {
  return (await peticion('/consent', { metodo: 'POST', cuerpo: { decision, policy_version: versionPolitica } })).data;
}

/** POST /events → lote de 1 a 50 eventos de uso (requiere consentimiento vigente). */
export async function enviarEventos(eventos) {
  return (await peticion('/events', { metodo: 'POST', cuerpo: { events: eventos } })).data;
}

/** GET /analytics/indicators → catálogo de indicadores (roles ceedi y tecnico). */
export async function listarIndicadores() {
  return (await peticion('/analytics/indicators')).data;
}

/**
 * GET /analytics/overview → { data, meta } (roles ceedi y tecnico).
 * parametros: { from, to, window_days?, faculty_id?, program_id?, academic_period_id? }
 * Si el grupo es menor al umbral, data es null y meta.status === 'restricted'.
 */
export async function obtenerResumenAnalitica(parametros) {
  return peticion('/analytics/overview', { consulta: parametros });
}

/** GET /chat/conversations → lista de conversaciones del usuario autenticado. */
export async function listarConversaciones() {
  return (await peticion('/chat/conversations')).data;
}

/** POST /chat/conversations → crea o recupera una conversación con otro usuario. */
export async function crearConversacion(userId) {
  return (await peticion('/chat/conversations', { metodo: 'POST', cuerpo: { user_id: userId } })).data;
}

/** GET /chat/conversations/:id/messages → mensajes de una conversación. */
export async function obtenerMensajes(conversationId) {
  return (await peticion(`/chat/conversations/${encodeURIComponent(conversationId)}/messages`)).data;
}

/** POST /chat/conversations/:id/messages → envía un mensaje en una conversación. */
export async function enviarMensaje(conversationId, texto, filePaths = []) {
  return (await peticion(`/chat/conversations/${encodeURIComponent(conversationId)}/messages`, {
    metodo: 'POST',
    cuerpo: { message_text: texto, file_paths: filePaths },
  })).data;
}

/** GET /users/search?q=... → busca usuarios por nombre o email (mín 2 chars). */
export async function buscarUsuarios(query) {
  if (!query || query.length < 2) return [];
  return (await peticion('/users/search', { consulta: { q: query } })).data;
}

/** POST /chat/upload → sube un archivo al bucket chat-archivos. Devuelve { path, name, size, type }. */
export async function subirArchivo(file) {
  const token = await obtenerToken();
  if (!token) throw new ApiError(401, 'UNAUTHENTICATED', 'Tu sesión venció.');

  const formData = new FormData();
  formData.append('file', file);

  let res;
  try {
    res = await fetch(`${API}/chat/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: formData,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'No se pudo conectar con el servidor.');
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e = (json && json.error) || {};
    throw new ApiError(res.status, e.code || `HTTP_${res.status}`, e.message || 'Error al subir archivo.');
  }
  return json.data;
}

/** GET /chat/groups → lista de grupos del usuario. */
export async function listarGrupos() {
  return (await peticion('/chat/groups')).data;
}

/** POST /chat/groups → crea un grupo con nombre e integrantes. */
export async function crearGrupo(name, memberIds) {
  return (await peticion('/chat/groups', { metodo: 'POST', cuerpo: { name, member_ids: memberIds } })).data;
}

/** GET /chat/groups/:id/messages → mensajes de un grupo. */
export async function obtenerMensajesGrupo(groupId) {
  return (await peticion(`/chat/groups/${encodeURIComponent(groupId)}/messages`)).data;
}

/** POST /chat/groups/:id/messages → envía mensaje a un grupo. */
export async function enviarMensajeGrupo(groupId, texto, filePaths = []) {
  return (await peticion(`/chat/groups/${encodeURIComponent(groupId)}/messages`, {
    metodo: 'POST',
    cuerpo: { message_text: texto, file_paths: filePaths },
  })).data;
}
