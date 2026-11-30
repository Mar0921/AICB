import { Fragment, useEffect } from 'react';
import { PageLogic, usePageLogic } from '../lib/pageLogic.js';
import { sx } from '../lib/sx.js';
import { ejecutarAsistente } from '../lib/api.js';
import MensajeIA from '../components/MensajeIA.jsx';
import Sidebar from '../components/Sidebar.jsx';
import { usuarioNombre, usuarioRol, usuarioIniciales } from '../lib/usuario.js';
import './AsistenteEvaluacion.css';

// Id del asistente en el backend (POST /api/v1/agents/:id/run).
const AGENTE = 'instrumentos_evaluacion';

// Lógica y datos de la página (el diálogo con la IA se pide al backend).
class Logic extends PageLogic {
constructor(props) {
super(props);
this.state = { decision: null, borrador: '', extra: [], enviando: false, cuestionario: false };
}
renderValsPagina() {
var self = this;
var d = this.state.decision;
var lista = [
['Selección del instrumento', 'Define si se diseñará un cuestionario o una rúbrica de evaluación.', 'hecha'],
['Recepción de insumos', 'Carga la matriz de alineación de actividades, el Canvas de la actividad o ambos.', 'hecha'],
['Análisis de alineación', 'Identifica y verifica la coherencia entre meta, medio, criterios y evidencias de aprendizaje.', 'hecha'],
['Configuración del instrumento', 'Define los parámetros y características necesarios para orientar su diseño.', 'hecha'],
['Estructuración', 'Organiza las especificaciones del cuestionario o los criterios y ponderaciones de la rúbrica.', 'hecha'],
['Diseño del instrumento', 'Construye las preguntas o los descriptores de evaluación según los lineamientos institucionales.', 'actual'],
['Validación y entrega', 'Verifica la calidad, la alineación y la consistencia del instrumento, y entrega la versión final.', 'pendiente']
];
var objeto = 'la rúbrica y el cuestionario';
var hechas = lista.filter(function (x) { return x[2] === 'hecha'; }).length;
var actual = lista.findIndex(function (x) { return x[2] === 'actual'; }) + 1;
var pct = Math.round(hechas / lista.length * 100);
var c = 'width: 30px; height: 30px; border-radius: 50%; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800; ';
var etapas = lista.map(function (x, i) {
var t = x[2];
return {
n: i + 1,
texto: x[1],
esActual: t === 'actual',
conTexto: t !== 'hecha',
noActual: t !== 'actual',
titulo: x[0],
marca: t === 'hecha' ? '✓' : String(i + 1),
estado: t === 'hecha' ? 'Completada' : (t === 'actual' ? 'En curso' : 'Pendiente'),
circulo: c + (t === 'hecha' ? 'background: #8A1428; color: #FBF5EC' : (t === 'actual' ? 'background: #FFFFFF; color: #FF051E; border: 2.5px solid #FF051E' : 'background: #FBF5EC; color: #A1434F; border: 1.5px solid #E3CFC2')),
linea: 'width: 2px; flex: 1 1 auto; min-height: 12px; background: ' + (t === 'hecha' ? '#8A1428' : '#F1E4D3'),
conLinea: i < lista.length - 1,
tituloEstilo: 'font-size: 15px; line-height: 1.3; font-weight: ' + (t === 'pendiente' ? '500; color: #A1434F' : '700; color: #8A1428'),
estadoEstilo: 'font-size: 13px; font-weight: ' + (t === 'actual' ? '700; color: #FF051E' : '500; color: #A1434F')
};
});
var abierto = this.state.cuestionario;
return {
etapas: etapas,
pct: pct,
barra: 'width: ' + pct + '%; height: 100%; border-radius: 999px; background: #FF051E',
etapaTexto: 'Etapa ' + actual + ' de ' + lista.length,
completadasTexto: hechas + ' de ' + lista.length + ' etapas completadas',
verCuestionario: abierto,
cuestionarioAbierto: abierto ? 'true' : 'false',
textoCuestionario: abierto ? 'Ocultar' : 'Ver preguntas',
alternarCuestionario: function () { self.setState({ cuestionario: !self.state.cuestionario }); },
pendiente: !d,
decidida: !!d,
decisionTexto: d === 'aceptada' ? 'Integraste ' + objeto + ' a tu trayectoria.' : 'Rechazaste esta propuesta. Pídele al asistente una nueva versión.',
aceptar: function () { self.setState({ decision: 'aceptada' }); },
rechazar: function () { self.setState({ decision: 'rechazada' }); },
deshacer: function () { self.setState({ decision: null }); },
borrador: this.state.borrador,
escribir: function (e) { self.setState({ borrador: e.target.value }); },
enviar: function (e) {
e.preventDefault();
var t = (self.state.borrador || '').trim();
if (!t) return;
if (self.state.enviando) return;
var previos = self.state.extra.length;
self.setState({ extra: self.state.extra.concat([{ texto: t }, { ia: true, pendiente: true, texto: '' }]), borrador: '', enviando: true });
var poner = function (msg) { var lista = self.state.extra.slice(); lista[previos + 1] = msg; self.setState({ extra: lista, enviando: false }); };
ejecutarAsistente(AGENTE, t).then(function (r) {
poner({ ia: true, texto: (r && r.output) || 'El asistente no devolvió contenido.' });
}).catch(function (err) {
poner({ error: true, texto: (err && err.message) || 'No fue posible obtener la respuesta del asistente.' });
});
},
extra: this.state.extra
};
}

renderVals() { return Object.assign({}, this.renderValsPagina(), this.usuarioVals()); }
// rol:inicio
usuarioVals() {
var rol = 'docente';
try { rol = window.localStorage.getItem('aicb-rol') === 'ceedi' ? 'ceedi' : 'docente'; } catch (e) { rol = 'docente'; }
var ceedi = rol === 'ceedi';
return {
usrTrayHref: ceedi ? '#/ceedi/trayectorias' : '#/mis-trayectorias',
usrTrayTexto: ceedi ? 'Trayectorias' : 'Mis trayectorias',
usrPerfilHref: ceedi ? '#/ceedi/perfil' : '#/perfil',
usrNombre: usuarioNombre(),
  usrRol: usuarioRol(),
  usrIni: usuarioIniciales()
};
}
// rol:fin
}

export default function AsistenteEvaluacion(props) {
  const v = usePageLogic(Logic, props);
  useEffect(() => {
    document.title = "Instrumentos de evaluación UAO · AI Class Builder UAO";
  }, []);

  return (
    <div className="pg-asistente-evaluacion">
      {" "}
      {" "}
      <div style={sx("min-height: 100vh; display: flex; flex-wrap: wrap; background: #FBF5EC; color: #8A1428; font-family: 'DM Sans', sans-serif")}>
        {" "}
        {" "}
        <Sidebar active="trayectorias" />
        {" "}
        <main style={sx("flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; background: #FBF5EC")}>
          {" "}
          <div style={sx("padding: 14px clamp(16px, 3vw, 32px) 0; background: #FFFFFF")}>
            {" "}
            <nav aria-label="Ruta de navegación">
              <ol style={sx("list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 10px; font-size: 14px; color: #8A1428")}>
                {" "}
                <li>
                  <a href={v.usrTrayHref} style={sx("display: inline-flex; align-items: center; min-height: 36px; font-weight: 600; color: #FF051E; text-underline-offset: 3px")}>
                    {v.usrTrayTexto}
                  </a>
                </li>
                {" "}
                <li aria-hidden="true" style={sx("color: #A1434F")}>
                  ›
                </li>
                {" "}
                <li>
                  <a href="#/centro-diseno" style={sx("display: inline-flex; align-items: center; min-height: 36px; font-weight: 600; color: #FF051E; text-underline-offset: 3px")}>
                    Centro de diseño microcurricular
                  </a>
                </li>
                {" "}
                <li aria-hidden="true" style={sx("color: #A1434F")}>
                  ›
                </li>
                {" "}
                <li aria-current="page" style={sx("font-weight: 700")}>
                  Instrumentos de evaluación UAO
                </li>
                {" "}
              </ol>
            </nav>
            {" "}
          </div>
          {" "}
          <header data-guia="encabezado" style={sx("display: flex; flex-wrap: wrap; align-items: center; gap: 16px; padding: 12px clamp(16px, 3vw, 32px) 18px; background: #FFFFFF; border-bottom: 1px solid #F1E4D3")}>
            {" "}
            <span style={sx("flex: none; width: 48px; height: 48px; border-radius: 14px; background: #AC0B32; color: #FFFFFF; display: inline-flex; align-items: center; justify-content: center")}>
              {" "}
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="8"></circle>
                <circle cx="12" cy="12" r="4.5"></circle>
                <circle cx="12" cy="12" r="1"></circle>
              </svg>
            </span>
            {" "}
            <div style={sx("flex: 1 1 220px; min-width: 0; display: flex; flex-direction: column; gap: 2px")}>
              {" "}
              <span style={sx("font-size: 13px; font-weight: 700; color: #AC0B32")}>
                Asistente 4
              </span>
              {" "}
              <h1 style={sx("margin: 0; font-size: 22px; line-height: 1.2; font-weight: 800")}>
                Instrumentos de evaluación UAO
              </h1>
              {" "}
              <span style={sx("font-size: 14px")}>
                Trayectoria:{" "}
                <strong>
                  Diseño Web
                </strong>
                {" "}· Ingeniería Multimedia
              </span>
              {" "}
            </div>
            {" "}
            <button type="button" aria-label="Más opciones del asistente" title="Más opciones" style={sx("width: 44px; height: 44px; border-radius: 10px; border: 1px solid #F1E4D3; background: #FBF5EC; color: #8A1428; display: inline-flex; align-items: center; justify-content: center; cursor: pointer")}>
              <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <circle cx="12" cy="5" r="1.8"></circle>
                <circle cx="12" cy="12" r="1.8"></circle>
                <circle cx="12" cy="19" r="1.8"></circle>
              </svg>
            </button>
            {" "}
          </header>
          {" "}
          <div role="log" aria-label="Conversación con el asistente" style={sx("flex: 1 1 auto; padding: 28px clamp(16px, 3vw, 32px); display: flex; flex-direction: column; gap: 24px")}>
            {" "}
            <div style={sx("display: flex; justify-content: flex-end; align-items: flex-start; gap: 12px")}>
              {" "}
              <div style={sx("max-width: 660px; background: #8A1428; color: #FBF5EC; border-radius: 18px 4px 18px 18px; padding: 16px 20px; display: flex; flex-direction: column; gap: 8px")}>
                {" "}
                <p style={sx("margin: 0; font-size: 16px; line-height: 1.55")}>
                  Genera una rúbrica analítica para evaluar el informe final, con escala de 0 a 5 y ponderación del 100 %. Crea también un cuestionario de 5 preguntas de opción múltiple.
                </p>
                {" "}
                <span style={sx("align-self: flex-end; font-size: 12px")}>
                  11:02 a. m.
                </span>
                {" "}
              </div>
              {" "}
              <span aria-hidden="true" style={sx("flex: none; width: 40px; height: 40px; border-radius: 50%; background: #FF836C; color: #8A1428; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800")}>
                JM
              </span>
              {" "}
            </div>
            {" "}
            <div style={sx("display: flex; align-items: flex-start; gap: 12px")}>
              {" "}
              <span aria-hidden="true" style={sx("flex: none; width: 40px; height: 40px; border-radius: 12px; background: #AC0B32; color: #FFFFFF; display: inline-flex; align-items: center; justify-content: center")}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="8"></circle>
                  <circle cx="12" cy="12" r="4.5"></circle>
                  <circle cx="12" cy="12" r="1"></circle>
                </svg>
              </span>
              {" "}
              <div style={sx("flex: 0 1 940px; min-width: 0; background: #FFFFFF; border-radius: 4px 18px 18px 18px; padding: 22px 24px; display: flex; flex-direction: column; gap: 16px")}>
                {" "}
                <p style={sx("margin: 0; font-size: 16px; line-height: 1.6")}>
                  Estos son la rúbrica y el cuestionario. Revísalos y pídeme los ajustes que necesites.
                </p>
                {" "}
                <div style={sx("border-radius: 12px; border: 1px solid #F1E4D3; overflow: hidden")}>
                  {" "}
                  <div style={sx("display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 8px; padding: 12px 14px; background: #FBF5EC")}>
                    {" "}
                    <h2 style={sx("margin: 0; font-size: 16px; font-weight: 800")}>
                      Rúbrica analítica del informe final
                    </h2>
                    {" "}
                    <span style={sx("font-size: 13px; font-weight: 600")}>
                      Escala de 0 a 5 · Ponderación total: 100 %
                    </span>
                    {" "}
                  </div>
                  {" "}
                  <div style={sx("overflow-x: auto")}>
                    {" "}
                    <table style={sx("width: 100%; min-width: 680px; border-collapse: collapse; font-size: 15px")}>
                      <caption style={sx("position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)")}>
                        Rúbrica analítica del informe final
                      </caption>
                      <thead>
                        <tr style={sx("border-top: 1px solid #F1E4D3")}>
                          <th scope="col" className="th">
                            Criterio
                          </th>
                          <th scope="col" className="th">
                            Peso
                          </th>
                          <th scope="col" className="th">
                            0 a 1
                          </th>
                          <th scope="col" className="th">
                            2 a 3
                          </th>
                          <th scope="col" className="th">
                            4 a 5
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr style={sx("border-top: 1px solid #F1E4D3")}>
                          <th scope="row" className="td" style={sx("text-align: left; font-weight: 700")}>
                            Análisis del caso
                          </th>
                          <td className="td">
                            <span className="peso">
                              30 %
                              <i style={sx("width: 30px")}></i>
                            </span>
                          </td>
                          <td className="td">
                            No analiza
                          </td>
                          <td className="td">
                            Análisis parcial
                          </td>
                          <td className="td">
                            Análisis completo
                          </td>
                        </tr>
                        <tr style={sx("border-top: 1px solid #F1E4D3")}>
                          <th scope="row" className="td" style={sx("text-align: left; font-weight: 700")}>
                            Argumentación
                          </th>
                          <td className="td">
                            <span className="peso">
                              25 %
                              <i style={sx("width: 25px")}></i>
                            </span>
                          </td>
                          <td className="td">
                            Débil
                          </td>
                          <td className="td">
                            Parcial
                          </td>
                          <td className="td">
                            Sólida
                          </td>
                        </tr>
                        <tr style={sx("border-top: 1px solid #F1E4D3")}>
                          <th scope="row" className="td" style={sx("text-align: left; font-weight: 700")}>
                            Estructura del informe
                          </th>
                          <td className="td">
                            <span className="peso">
                              20 %
                              <i style={sx("width: 20px")}></i>
                            </span>
                          </td>
                          <td className="td">
                            Desorganizada
                          </td>
                          <td className="td">
                            Parcial
                          </td>
                          <td className="td">
                            Clara y coherente
                          </td>
                        </tr>
                        <tr style={sx("border-top: 1px solid #F1E4D3")}>
                          <th scope="row" className="td" style={sx("text-align: left; font-weight: 700")}>
                            Formato y redacción
                          </th>
                          <td className="td">
                            <span className="peso">
                              15 %
                              <i style={sx("width: 15px")}></i>
                            </span>
                          </td>
                          <td className="td">
                            Deficiente
                          </td>
                          <td className="td">
                            Aceptable
                          </td>
                          <td className="td">
                            Excelente
                          </td>
                        </tr>
                        <tr style={sx("border-top: 1px solid #F1E4D3")}>
                          <th scope="row" className="td" style={sx("text-align: left; font-weight: 700")}>
                            Fuentes y referencias
                          </th>
                          <td className="td">
                            <span className="peso">
                              10 %
                              <i style={sx("width: 10px")}></i>
                            </span>
                          </td>
                          <td className="td">
                            No usa fuentes
                          </td>
                          <td className="td">
                            Limitadas
                          </td>
                          <td className="td">
                            Adecuadas
                          </td>
                        </tr>
                        <tr style={sx("border-top: 1.5px solid #8A1428; background: #FBF5EC")}>
                          <th scope="row" className="td" style={sx("text-align: left; font-weight: 800")}>
                            Total
                          </th>
                          <td className="td" style={sx("font-weight: 800")}>
                            100 %
                          </td>
                          <td className="td" colSpan="3"></td>
                        </tr>
                      </tbody>
                    </table>
                    {" "}
                  </div>
                  {" "}
                </div>
                {" "}
                <div style={sx("border-radius: 12px; border: 1px solid #F1E4D3")}>
                  {" "}
                  <button type="button" onClick={v.alternarCuestionario} aria-expanded={v.cuestionarioAbierto} style={sx("display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; min-height: 52px; padding: 0 14px; border: 0; border-radius: 12px; background: #FFFFFF; color: #8A1428; font-family: inherit; font-size: 16px; font-weight: 800; text-align: left; cursor: pointer")}>
                    {" "}
                    <span style={sx("display: inline-flex; align-items: center; gap: 10px")}>
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#FF051E" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 6h11"></path>
                        <path d="M9 12h11"></path>
                        <path d="M9 18h11"></path>
                        <circle cx="4.5" cy="6" r="1"></circle>
                        <circle cx="4.5" cy="12" r="1"></circle>
                        <circle cx="4.5" cy="18" r="1"></circle>
                      </svg>
                      Cuestionario de opción múltiple · 5 preguntas
                    </span>
                    {" "}
                    <span style={sx("font-size: 14px; font-weight: 700; color: #FF051E")}>
                      {v.textoCuestionario}
                    </span>
                    {" "}
                  </button>
                  {" "}
                  {v.verCuestionario ? (
                    <>
                      {" "}
                      <ol style={sx("margin: 0; padding: 4px 14px 14px 40px; display: flex; flex-direction: column; gap: 8px; font-size: 15px; line-height: 1.5")}>
                        {" "}
                        <li>
                          ¿Cuál es el problema central que plantea el caso?
                        </li>
                        {" "}
                        <li>
                          ¿Qué concepto del curso explica mejor la situación analizada?
                        </li>
                        {" "}
                        <li>
                          ¿Qué evidencia del caso respalda la conclusión principal?
                        </li>
                        {" "}
                        <li>
                          ¿Qué alternativa de solución es más viable y por qué?
                        </li>
                        {" "}
                        <li>
                          ¿Qué fuente es más pertinente para sustentar el análisis?
                        </li>
                        {" "}
                      </ol>
                      {" "}
                    </>
                  ) : null}
                  {" "}
                </div>
                {" "}
                {v.pendiente ? (
                  <>
                    {" "}
                    <div data-guia="propuesta" style={sx("display: flex; flex-wrap: wrap; gap: 8px")}>
                      {" "}
                      <button type="button" className="btn-pri" onClick={v.aceptar}>
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12l5 5 9-10"></path>
                        </svg>
                        Aceptar e integrar
                      </button>
                      {" "}
                      <button type="button" className="btn-sec">
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 20h4L19 9l-4-4L4 16z"></path>
                          <path d="M13.5 6.5l4 4"></path>
                        </svg>
                        Editar
                      </button>
                      {" "}
                      <button type="button" className="btn-sec">
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M4 12a8 8 0 0 1 13.7-5.7L20 8.5"></path>
                          <path d="M20 4v4.5h-4.5"></path>
                          <path d="M20 12a8 8 0 0 1-13.7 5.7L4 15.5"></path>
                          <path d="M4 20v-4.5h4.5"></path>
                        </svg>
                        Regenerar
                      </button>
                      {" "}
                      <button type="button" className="btn-baja" onClick={v.rechazar}>
                        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M6 6l12 12"></path>
                          <path d="M18 6L6 18"></path>
                        </svg>
                        Rechazar
                      </button>
                      {" "}
                    </div>
                    {" "}
                  </>
                ) : null}
                {" "}
                {v.decidida ? (
                  <>
                    {" "}
                    <div role="status" style={sx("display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 16px; border-radius: 12px; background: #FBF5EC")}>
                      {" "}
                      <span style={sx("font-size: 15px; font-weight: 600")}>
                        {v.decisionTexto}
                      </span>
                      {" "}
                      <button type="button" onClick={v.deshacer} style={sx("min-height: 44px; padding: 0 12px; border: 0; background: transparent; color: #FF051E; font-family: inherit; font-size: 15px; font-weight: 700; cursor: pointer")}>
                        Deshacer
                      </button>
                      {" "}
                    </div>
                    {" "}
                  </>
                ) : null}
                {" "}
                <span style={sx("align-self: flex-end; font-size: 12px; color: #A1434F")}>
                  11:03 a. m.
                </span>
                {" "}
              </div>
              {" "}
            </div>
            {" "}
            {(v.extra || []).map((m, m_i) => (m?.ia || m?.error) ? (
              <MensajeIA key={m_i} mensaje={m} />
            ) : (
              <Fragment key={m_i}>
                {" "}
                <div style={sx("display: flex; justify-content: flex-end; align-items: flex-start; gap: 12px")}>
                  {" "}
                  <div style={sx("max-width: 640px; background: #8A1428; color: #FBF5EC; border-radius: 18px 4px 18px 18px; padding: 16px 20px")}>
                    <p style={sx("margin: 0; font-size: 16px; line-height: 1.55")}>
                      {m?.texto}
                    </p>
                  </div>
                  {" "}
                  <span aria-hidden="true" style={sx("flex: none; width: 40px; height: 40px; border-radius: 50%; background: #FF836C; color: #8A1428; display: inline-flex; align-items: center; justify-content: center; font-size: 14px; font-weight: 800")}>
                    JM
                  </span>
                  {" "}
                </div>
                {" "}
              </Fragment>
            ))}
            {" "}
          </div>
          {" "}
          <form data-guia="mensaje" onSubmit={v.enviar} style={sx("padding: 16px clamp(16px, 3vw, 32px) 24px; background: #FFFFFF; border-top: 1px solid #F1E4D3")}>
            {" "}
            <div style={sx("display: flex; align-items: center; gap: 8px; padding: 6px 6px 6px 8px; border-radius: 14px; border: 1.5px solid #F1E4D3; background: #FBF5EC")}>
              {" "}
              <details className="adjuntar">
                {" "}
                <summary aria-label="Adjuntar" title="Adjuntar" style={sx("flex: none; width: 44px; height: 44px; border-radius: 10px; border: 0; background: transparent; color: #8A1428; display: inline-flex; align-items: center; justify-content: center; cursor: pointer")}>
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"></path>
                  </svg>
                </summary>
                {" "}
                <div className="adjuntar-menu" role="group" aria-label="Adjuntar">
                  {" "}
                  <span className="adjuntar-tit" aria-hidden="true">
                    Adjuntar
                  </span>
                  {" "}
                  <label className="adjuntar-op">
                    <span className="adjuntar-ic" style={sx("background: #FF051E; color: #FFFFFF")}>
                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"></path>
                        <path d="M14 3v5h5"></path>
                        <path d="M9 13h6"></path>
                        <path d="M9 17h4"></path>
                      </svg>
                    </span>
                    Documento
                    <input type="file" className="adjuntar-in" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv" aria-label="Adjuntar documento" />
                  </label>
                  {" "}
                  <label className="adjuntar-op">
                    <span className="adjuntar-ic" style={sx("background: #8A1428; color: #FBF5EC")}>
                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="16" rx="2"></rect>
                        <circle cx="9" cy="10" r="2"></circle>
                        <path d="M21 16l-5-5-9 9"></path>
                      </svg>
                    </span>
                    Fotos y videos
                    <input type="file" className="adjuntar-in" accept="image/*,video/*" aria-label="Adjuntar fotos y videos" />
                  </label>
                  {" "}
                  <label className="adjuntar-op">
                    <span className="adjuntar-ic" style={sx("background: #FF836C; color: #8A1428")}>
                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M9 18V6l11-2v12"></path>
                        <circle cx="6" cy="18" r="3"></circle>
                        <circle cx="17" cy="16" r="3"></circle>
                      </svg>
                    </span>
                    Audio
                    <input type="file" className="adjuntar-in" accept="audio/*" aria-label="Adjuntar audio" />
                  </label>
                  {" "}
                  <label className="adjuntar-op">
                    <span className="adjuntar-ic" style={sx("background: #AC0B32; color: #FFFFFF")}>
                      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="8" r="4"></circle>
                        <path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"></path>
                      </svg>
                    </span>
                    Contacto
                    <input type="file" className="adjuntar-in" accept=".vcf,text/vcard" aria-label="Adjuntar contacto" />
                  </label>
                  {" "}
                </div>
                {" "}
              </details>
              {" "}
              <label style={sx("flex: 1 1 auto; min-width: 0; display: flex")}>
                <span style={sx("position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)")}>
                  Mensaje para el asistente
                </span>
                {" "}
                <input type="text" value={v.borrador ?? ''} onChange={v.escribir} placeholder="Escribe tu mensaje o una instrucción para el asistente" style={sx("flex: 1 1 auto; min-width: 0; min-height: 44px; border: 0; outline: none; background: transparent; font-family: inherit; font-size: 16px; color: #8A1428")} />
              </label>
              {" "}
              <button type="submit" aria-label="Enviar mensaje" title="Enviar" style={sx("flex: none; width: 48px; height: 48px; border-radius: 12px; border: 0; background: #FF051E; color: #FFFFFF; display: inline-flex; align-items: center; justify-content: center; cursor: pointer")}>
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14"></path>
                  <path d="M13 6l6 6-6 6"></path>
                </svg>
              </button>
              {" "}
            </div>
            {" "}
            <p style={sx("margin: 10px 0 0; font-size: 13px; color: #A1434F")}>
              La IA propone; tú decides. Revisa cada propuesta antes de integrarla a tu trayectoria.
            </p>
            {" "}
          </form>
          {" "}
        </main>
        {" "}
        <aside aria-label="Progreso del diseño" className="progreso" style={sx("flex: 1 1 320px; max-width: 100%; box-sizing: border-box; background: #FFFFFF; border-left: 1px solid #F1E4D3; padding: 28px 24px; display: flex; flex-direction: column; gap: 24px")}>
          {" "}
          <div style={sx("display: flex; flex-direction: column; gap: 10px")}>
            {" "}
            <h2 style={sx("margin: 0; font-size: 20px; font-weight: 800")}>
              Progreso del diseño
            </h2>
            {" "}
            <div style={sx("display: flex; justify-content: space-between; font-size: 14px")}>
              <span>
                {v.etapaTexto}
              </span>
              <span style={sx("font-weight: 700")}>
                {v.pct}{" "}%
              </span>
            </div>
            {" "}
            <div role="progressbar" aria-label="Avance del diseño" aria-valuenow={v.pct} aria-valuemin="0" aria-valuemax="100" style={sx("height: 10px; border-radius: 999px; background: #F1E4D3; overflow: hidden")}>
              <div style={sx(v.barra)}></div>
            </div>
            {" "}
            <span style={sx("font-size: 14px; color: #A1434F")}>
              {v.completadasTexto}
            </span>
            {" "}
          </div>
          {" "}
          <ol className="progreso-lista" style={sx("list-style: none; margin: 0; padding: 0 4px 0 0; display: flex; flex-direction: column")}>
            {" "}
            {(v.etapas || []).map((e, e_i) => (
              <Fragment key={e_i}>
                {" "}
                <li style={sx("display: flex; gap: 14px")}>
                  {" "}
                  <div style={sx("flex: none; display: flex; flex-direction: column; align-items: center")}>
                    <span aria-hidden="true" style={sx(e?.circulo)}>
                      {e?.marca}
                    </span>
                    {e?.conLinea ? (
                      <>
                        <span aria-hidden="true" style={sx(e?.linea)}></span>
                      </>
                    ) : null}
                  </div>
                  {" "}
                  <div style={sx("padding: 3px 0 16px; display: flex; flex-direction: column; gap: 2px")}>
                    <span style={sx(e?.tituloEstilo)}>
                      <span style={sx("position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)")}>
                        Etapa{" "}{e?.n}.{" "}
                      </span>
                      {e?.titulo}
                    </span>
                    {e?.conTexto ? (
                      <>
                        <span style={sx("font-size: 13px; line-height: 1.4; color: #A1434F")}>
                          {e?.texto}
                        </span>
                      </>
                    ) : null}
                    {e?.esActual ? (
                      <>
                        <span style={sx(e?.estadoEstilo)}>
                          {e?.estado}
                        </span>
                      </>
                    ) : null}
                    {e?.noActual ? (
                      <>
                        <span style={sx("position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0)")}>
                          {e?.estado}
                        </span>
                      </>
                    ) : null}
                  </div>
                  {" "}
                </li>
                {" "}
              </Fragment>
            ))}
            {" "}
          </ol>
          {" "}
          <div data-guia="siguiente" style={sx("flex: none; margin-top: auto; position: relative; overflow: hidden; border-radius: 18px; background: #FF051E; color: #FFFFFF; padding: 22px 22px 70px; display: flex; flex-direction: column; gap: 10px")}>
            {" "}
            <div aria-hidden="true" style={sx("position: absolute; left: 50%; bottom: -190px; width: 260px; height: 240px; margin-left: -130px; border-radius: 50%; background: #FFFFFF")}></div>
            {" "}
            <span style={sx("position: relative; font-size: 13px; font-weight: 700")}>
              Siguiente paso sugerido
            </span>
            {" "}
            <p style={sx("position: relative; margin: 0; font-size: 15px; line-height: 1.5")}>
              Cuando guardes el instrumento, continúa con{" "}
              <strong>
                AUREA
              </strong>
              {" "}para seleccionar o generar los recursos visuales de tu curso.
            </p>
            {" "}
            <a href="#/asistentes/aurea" style={sx("position: relative; align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 14px; border-radius: 10px; background: #FFFFFF; color: #8A1428; font-size: 14px; font-weight: 700; text-decoration: none")}>
              <span>
                Ir al asistente
              </span>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12h14"></path>
                <path d="M13 6l6 6-6 6"></path>
              </svg>
            </a>
            {" "}
          </div>
          {" "}
        </aside>
        {" "}
      </div>
      {" "}
    </div>
  );
}
