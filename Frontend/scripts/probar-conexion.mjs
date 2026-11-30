// Prueba de escritorio de la conexión frontend ↔ backend, SIN Vite y SIN navegador.
// Repite las mismas llamadas HTTP que hace el frontend (src/lib/api.js).
//
// Uso (desde la carpeta del frontend):
//   $env:AICB_EMAIL = 'docente.prueba@uao.edu.co'
//   $env:AICB_PASSWORD = 'tu-clave'
//   node scripts/probar-conexion.mjs            # prueba completa
//   node scripts/probar-conexion.mjs --sin-ia   # omite la llamada al asistente (no usa OpenAI)
//
// Variables opcionales: AICB_API (por defecto http://localhost:3001) y AICB_ORIGIN (http://localhost:5173).
// Lee VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY del archivo .env del frontend.
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

// ---------- configuración ----------
function leerEnv() {
  const out = {};
  try {
    for (const linea of readFileSync(new URL('../.env', import.meta.url), 'utf8').split(/\r?\n/)) {
      const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m && !linea.trim().startsWith('#')) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  } catch { /* sin .env: se usan las variables del sistema */ }
  return out;
}
const env = { ...leerEnv(), ...process.env };
const SUPABASE_URL = (env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_KEY = env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const API = (env.AICB_API || 'http://localhost:3001').replace(/\/$/, '') + '/api/v1';
const ORIGIN = env.AICB_ORIGIN || 'http://localhost:5173';
const EMAIL = env.AICB_EMAIL || '';
const PASSWORD = env.AICB_PASSWORD || '';
const SIN_IA = process.argv.includes('--sin-ia');

// ---------- utilidades ----------
const res = { ok: 0, fallo: 0, aviso: 0 };
function mostrar(tipo, nombre, detalle = '') {
  const etiqueta = { ok: '[ OK ]', fallo: '[FALLO]', aviso: '[AVISO]' }[tipo];
  res[tipo] += 1;
  console.log(`${etiqueta} ${nombre}${detalle ? '\n         ' + detalle : ''}`);
}
const ok = (n, d) => mostrar('ok', n, d);
const fallo = (n, d) => mostrar('fallo', n, d);
const aviso = (n, d) => mostrar('aviso', n, d);
function titulo(t) { console.log(`\n== ${t}`); }

async function llamar(metodo, ruta, { token, body, headers = {}, base = API } = {}) {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (body !== undefined) h['Content-Type'] = 'application/json';
  const t0 = Date.now();
  try {
    const r = await fetch(base + ruta, {
      method: metodo,
      headers: h,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30000),
    });
    const json = await r.json().catch(() => null);
    return { status: r.status, json, headers: r.headers, ms: Date.now() - t0 };
  } catch (e) {
    return { status: 0, json: null, headers: new Headers(), ms: Date.now() - t0, error: e.message };
  }
}

function terminar() {
  console.log(`\n== Resumen: ${res.ok} correctas, ${res.fallo} con fallo, ${res.aviso} avisos`);
  if (res.fallo > 0) console.log('Hay fallos: revisa las pistas debajo de cada [FALLO].');
  else if (res.aviso > 0) console.log('Sin fallos. Los avisos son cosas a revisar, no errores de la conexión.');
  else console.log('Todo en orden.');
  process.exit(res.fallo > 0 ? 1 : 0);
}

// ---------- pruebas ----------
console.log(`Backend: ${API}`);
if (!SUPABASE_URL || !SUPABASE_KEY) {
  fallo('Configuración', 'Faltan VITE_SUPABASE_URL o VITE_SUPABASE_PUBLISHABLE_KEY (archivo .env del frontend).');
  terminar();
}
if (!EMAIL || !PASSWORD) {
  fallo('Configuración', 'Define AICB_EMAIL y AICB_PASSWORD (un usuario creado en Supabase, Authentication > Users).');
  terminar();
}

titulo('1. El backend responde');
{
  const r = await llamar('GET', '/health');
  if (r.status === 200 && r.json?.data?.status === 'ok') ok('GET /health', `${r.ms} ms`);
  else {
    fallo('GET /health', r.status === 0
      ? `Sin respuesta (${r.error}). ¿Está encendido el backend en ${API}?`
      : `Código ${r.status}.`);
    terminar(); // sin backend no tiene sentido seguir
  }
}
{
  const r = await llamar('GET', '/me');
  if (r.status === 401 && r.json?.error?.code === 'UNAUTHENTICATED') ok('Sin token, /me rechaza (401)');
  else fallo('Sin token, /me debía responder 401', `Respondió ${r.status}.`);
}

titulo('2. Inicio de sesión (Supabase Auth)');
let token = '';
let rol = 'docente';
{
  const r = await llamar('POST', '/auth/v1/token?grant_type=password', {
    base: SUPABASE_URL,
    headers: { apikey: SUPABASE_KEY },
    body: { email: EMAIL, password: PASSWORD },
  });
  if (r.status === 200 && r.json?.access_token) {
    token = r.json.access_token;
    rol = r.json.user?.app_metadata?.role || 'docente';
    ok('Inicio de sesión', `rol en la sesión: ${rol}`);
  } else {
    const causa = r.json?.error_code || r.json?.msg || r.error || `código ${r.status}`;
    fallo('Inicio de sesión', `Supabase respondió: ${causa}. Revisa el correo, la clave y que el proyecto sea el de tu .env.`);
    terminar();
  }
}
{
  const r = await llamar('GET', '/me', { token });
  if (r.status === 200 && r.json?.data?.role === rol) ok('GET /me reconoce la sesión', `rol que ve el backend: ${r.json.data.role}`);
  else if (r.status === 401) fallo('GET /me rechazó un token válido (401)', 'El backend usa OTRO proyecto de Supabase que el del frontend: compara SUPABASE_URL de ambos.');
  else fallo('GET /me', `Código ${r.status}; rol ${r.json?.data?.role} (esperado ${rol}).`);
}

titulo('3. Consentimiento');
{
  const g = await llamar('GET', '/consent', { token });
  if (g.status === 200) ok('GET /consent', g.json?.data ? `decisión vigente: ${g.json.data.decision}` : 'aún sin decisión');
  else fallo('GET /consent', `Código ${g.status}.`);
  const p = await llamar('POST', '/consent', { token, body: { decision: true, policy_version: 'v1' } });
  if (p.status === 201) ok('POST /consent (autorizar)');
  else fallo('POST /consent', `Código ${p.status}. ¿Se ejecutó la migración 0001 en Supabase?`);
  const g2 = await llamar('GET', '/consent', { token });
  if (g2.json?.data?.decision === true && g2.json.data.policy_version === 'v1') ok('El consentimiento quedó guardado');
  else fallo('El consentimiento no quedó guardado', JSON.stringify(g2.json?.data));
}

titulo('4. Eventos de analítica');
{
  const base = () => ({
    event_id: randomUUID(), schema_version: '1.0', occurred_at: new Date().toISOString(),
    session_id: randomUUID(), activity_id: randomUUID(),
  });
  const a = await llamar('POST', '/events', { token, body: { events: [{ ...base(), event_name: 'activity_created' }] } });
  if (a.status === 202 && a.json?.data?.accepted === 1) ok('Evento activity_created aceptado');
  else fallo('Evento activity_created', `Código ${a.status}; ${JSON.stringify(a.json?.data ?? a.json?.error)}`);

  const b = await llamar('POST', '/events', { token, body: { events: [{ ...base(), event_name: 'activity_created', prompt_text: 'texto' }] } });
  const motivo = b.json?.data?.rejected?.[0]?.reason;
  if (b.json?.data?.accepted === 0 && motivo === 'unauthorized_property') ok('Privacidad: un evento con texto (prompt_text) se rechaza');
  else fallo('Privacidad: el backend aceptó una propiedad no autorizada', JSON.stringify(b.json?.data ?? b.json?.error));

  const c = await llamar('POST', '/events', { token, body: { events: [{ ...base(), event_name: 'prompt_submitted', prompt_id: randomUUID(), assistant_type: 'diseno_curricular' }] } });
  if (c.json?.data?.accepted === 1) ok('Los asistentes están en el catálogo (assistant_type aceptado)');
  else if (c.json?.data?.rejected?.[0]?.reason === 'unknown_catalog_value') {
    fallo('El catálogo de asistentes está vacío', 'Falta insertar los 6 asistentes en la tabla public.assistants (lo hace quien administra el backend).');
  } else fallo('Evento prompt_submitted', `Código ${c.status}; ${JSON.stringify(c.json?.data ?? c.json?.error)}`);
}

titulo('5. Asistentes');
{
  const l = await llamar('GET', '/agents');
  const lista = l.json?.data;
  if (l.status === 200 && Array.isArray(lista) && lista.length > 0) {
    ok(`GET /agents (${lista.length} asistentes)`);
    if (lista.some((x) => 'instructions' in x)) fallo('GET /agents expone las instrucciones internas');
    else ok('Las instrucciones internas no se exponen');
  } else fallo('GET /agents', `Código ${l.status}.`);

  const v = await llamar('POST', '/agents/diseno_curricular/run', { token, body: { message: '' } });
  if (v.status === 400 && v.json?.error?.code === 'INVALID_MESSAGE') ok('Un mensaje vacío se rechaza (400), sin llamar a la IA');
  else fallo('Mensaje vacío', `Respondió ${v.status}; esperado 400.`);

  const n = await llamar('POST', '/agents/no_existe/run', { token, body: { message: 'hola' } });
  if (n.status === 404 && n.json?.error?.code === 'AGENT_NOT_FOUND') ok('Un asistente inexistente devuelve 404');
  else fallo('Asistente inexistente', `Respondió ${n.status}; esperado 404.`);

  if (SIN_IA) {
    aviso('Llamada real al asistente omitida (--sin-ia)');
  } else {
    const r = await llamar('POST', '/agents/diseno_curricular/run', { token, body: { message: 'Mensaje de prueba de conexión.' } });
    if (r.status === 200 && typeof r.json?.data?.output === 'string' && r.json.data.output.length > 0) {
      const falso = r.json.data.output.startsWith('[RESPUESTA DE PRUEBA');
      ok('POST /agents/diseno_curricular/run', `${r.ms} ms · ${falso ? 'respuesta del servidor falso (sin OpenAI)' : 'respuesta de la IA real'}`);
    } else if (r.json?.error?.code === 'RUN_LOG_ERROR') {
      fallo('El asistente respondió, pero no se pudo registrar la ejecución', 'Falta aplicar la migración 0002 (tabla agent_runs) en Supabase.');
    } else if (r.json?.error?.code === 'AGENT_EXECUTION_ERROR') {
      aviso('El backend no pudo obtener respuesta de OpenAI', 'Es lo esperado si no hay clave real ni servidor falso. Ver "Sin la API de GPT" en la guía. Para omitir esta prueba: --sin-ia');
    } else fallo('POST /agents/diseno_curricular/run', `Código ${r.status}; ${JSON.stringify(r.json?.error ?? r.json)}`);
  }
}

titulo('6. Analítica (según el rol)');
{
  const puede = rol === 'ceedi' || rol === 'tecnico';
  const r = await llamar('GET', '/analytics/overview?from=2026-01-01&to=2026-12-31', { token });
  if (puede && r.status === 200) ok('GET /analytics/overview', r.json?.meta?.status === 'restricted'
    ? 'estado "restringido": hay menos personas que el umbral mínimo (es lo correcto con pocos datos)'
    : 'con cifras');
  else if (!puede && r.status === 403) ok('GET /analytics/overview rechaza este rol (403), como debe ser', `rol: ${rol}`);
  else fallo('GET /analytics/overview', `Con rol ${rol} respondió ${r.status}; esperado ${puede ? 200 : 403}.`);
}

titulo('7. CORS (solo importa si el frontend se sirve desde otro origen sin proxy)');
{
  const r = await llamar('OPTIONS', '/me', {
    headers: { Origin: ORIGIN, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization' },
  });
  const permitido = r.headers.get('access-control-allow-origin');
  if (permitido === ORIGIN) ok(`El backend permite el origen ${ORIGIN}`);
  else aviso('El backend no devolvió el origen esperado en CORS', `Recibido: ${permitido ?? '(nada)'}. En desarrollo no afecta (el proxy de Vite lo evita); en producción el backend debe tener ese origen en ALLOWED_ORIGIN.`);
}

terminar();
