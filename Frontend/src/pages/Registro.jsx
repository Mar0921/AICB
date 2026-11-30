import { useEffect } from 'react';
import { PageLogic, usePageLogic } from '../lib/pageLogic.js';
import { sx } from '../lib/sx.js';
import { iniciarSesion, iniciarConGoogle, reiniciarGuias, borrarSesion, guardarRolPendiente, AuthError } from '../lib/auth.js';
import { registrarUsuario, sincronizarRol, rolDeInterfaz, ApiError } from '../lib/api.js';
import './InicioSesion.css';

const ROLES = [
  { value: 'docente', label: 'Docente' },
  { value: 'ceedi', label: 'Colaboradora CEEDi' },
];

class Logic extends PageLogic {
  constructor(props) {
    super(props);
    this.state = { nombre: '', correo: '', clave: '', rol: 'docente', ver: false, intento: false, cargando: false, errorServidor: '' };
  }
  renderVals() {
    var self = this;
    var c = (this.state.correo || '').trim().toLowerCase();
    var errC = '';
    if (this.state.intento) {
      if (!c) errC = 'Escribe tu correo institucional.';
      else if (!/^[^@\s]+@uao\.edu\.co$/.test(c)) errC = 'Usa tu correo institucional, que termina en @uao.edu.co.';
    }
    var errK = this.state.intento && !this.state.clave;
    var errN = this.state.intento && !(this.state.nombre || '').trim();
    var ver = this.state.ver;
    return {
      nombre: this.state.nombre,
      correo: this.state.correo,
      clave: this.state.clave,
      rol: this.state.rol,
      cambiarNombre: function (e) { self.setState({ nombre: e.target.value }); },
      cambiarCorreo: function (e) { self.setState({ correo: e.target.value }); },
      cambiarClave: function (e) { self.setState({ clave: e.target.value }); },
      cambiarRol: function (e) { self.setState({ rol: e.target.value }); },
      hayErrorNombre: !!errN,
      errorNombre: errN,
      claseNombre: 'ctrl' + (errN ? ' error' : ''),
      hayErrorCorreo: !!errC,
      errorCorreo: errC,
      correoInvalido: errC ? 'true' : 'false',
      claseCorreo: 'ctrl' + (errC ? ' error' : ''),
      hayErrorClave: errK,
      claveInvalida: errK ? 'true' : 'false',
      claseClave: 'ctrl' + (errK ? ' error' : ''),
      tipoClave: ver ? 'text' : 'password',
      verClave: ver ? 'true' : 'false',
      claveVisible: ver,
      claveOculta: !ver,
      textoOjo: ver ? 'Ocultar contraseña' : 'Mostrar contraseña',
      alternarClave: function () { self.setState({ ver: !self.state.ver }); },
      opcionesRol: ROLES,
      cargando: this.state.cargando,
      textoCrear: this.state.cargando ? 'Creando cuenta…' : 'Crear cuenta',
      hayErrorServidor: !!this.state.errorServidor,
      errorServidor: this.state.errorServidor,
      entrarGoogle: function (e) {
        if (e && e.preventDefault) e.preventDefault();
        if (self.state.cargando) return;
        guardarRolPendiente(self.state.rol || 'docente');
        try { iniciarConGoogle(); } catch (err) { self.setState({ errorServidor: (err && err.message) || 'No fue posible iniciar con Google.' }); }
      },
      crear: async function (e) {
        if (e && e.preventDefault) e.preventDefault();
        if (self.state.cargando) return;
        var cc = (self.state.correo || '').trim().toLowerCase();
        var nn = (self.state.nombre || '').trim();
        if (!nn || !(/^[^@\s]+@uao\.edu\.co$/.test(cc) && self.state.clave)) { self.setState({ intento: true, errorServidor: '' }); return; }
        self.setState({ cargando: true, errorServidor: '' });
        try {
          await registrarUsuario({ nombre: nn, email: cc, password: self.state.clave, rol: self.state.rol || 'docente' });
          await iniciarSesion(cc, self.state.clave);
          var perfil = await sincronizarRol();
          reiniciarGuias();
          self.setState({ cargando: false, clave: '' });
          window.location.href = rolDeInterfaz(perfil.role) === 'ceedi' ? '#/ceedi/trayectorias' : '#/mis-trayectorias';
        } catch (err) {
          borrarSesion();
          var msg = (err instanceof AuthError || err instanceof ApiError) ? err.message : 'No fue posible crear la cuenta. Inténtalo de nuevo.';
          self.setState({ cargando: false, errorServidor: msg });
        }
      },
    };
  }
}

export default function Registro(props) {
  const v = usePageLogic(Logic, props);
  useEffect(() => {
    document.title = "Crear cuenta · AI Class Builder UAO";
  }, []);

  return (
    <div className="pg-inicio-sesion">
      <div className="lienzo">
        <div className="foto" role="img" aria-label="Una docente explica en una pantalla interactiva junto a un asistente robótico de IA">
          <div className="foto-arco" aria-hidden="true"></div>
          <div className="foto-txt">
            <strong>Diseñemos juntos tu trayectoria con IA</strong>
            <span>Asistentes que proponen; tu criterio pedagógico decide.</span>
          </div>
        </div>
        <main className="panel">
          <div className="caja">
            <a href="#/" className="marca" aria-label="Universidad Autónoma de Occidente, ir a la página de inicio">
              <b aria-hidden="true">uao</b>
              <i aria-hidden="true"></i>
              <span aria-hidden="true">Universidad<br />Autónoma de<br />Occidente</span>
            </a>
            <div style={sx("display: flex; flex-direction: column; gap: 8px")}>
              <span style={sx("font-size: 15px; font-weight: 700; color: #FF051E")}>AI Class Builder</span>
              <h1 style={sx("margin: 0; font-size: 38px; line-height: 1.1; font-weight: 800; letter-spacing: -1px")}>Crear cuenta</h1>
              <p style={sx("margin: 0; font-size: 17px; line-height: 1.5")}>Regístrate con tu cuenta institucional y elige tu rol.</p>
            </div>
            <div style={sx("display: flex; flex-direction: column; gap: 18px")}>
              <div className="campo">
                <label htmlFor="nombre">Nombre completo</label>
                <div className={v.claseNombre}>
                  <input id="nombre" type="text" autoComplete="name" placeholder="Ej. Laura Gómez" value={v.nombre ?? ''} onChange={v.cambiarNombre} aria-invalid={v.hayErrorNombre ? 'true' : 'false'} />
                </div>
                {v.hayErrorNombre ? <span className="msj" role="alert">{v.errorNombre}</span> : null}
              </div>
              <div className="campo">
                <label htmlFor="correo">Correo institucional</label>
                <div className={v.claseCorreo}>
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="5" width="18" height="14" rx="2"></rect>
                    <path d="M3 7l9 6 9-6"></path>
                  </svg>
                  <input id="correo" type="email" autoComplete="username" placeholder="nombre@uao.edu.co" value={v.correo ?? ''} onChange={v.cambiarCorreo} aria-invalid={v.correoInvalido} />
                </div>
                {v.hayErrorCorreo ? <span className="msj" role="alert">{v.errorCorreo}</span> : null}
              </div>
              <div className="campo">
                <label htmlFor="clave">Contraseña</label>
                <div className={v.claseClave}>
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="5" y="10" width="14" height="10" rx="2"></rect>
                    <path d="M8 10V7a4 4 0 0 1 8 0v3"></path>
                  </svg>
                  <input id="clave" type={v.tipoClave} autoComplete="new-password" placeholder="Mínimo 6 caracteres" value={v.clave ?? ''} onChange={v.cambiarClave} aria-invalid={v.claveInvalida} />
                  <button type="button" className="ojo" onClick={v.alternarClave} aria-pressed={v.verClave} aria-label={v.textoOjo} title={v.textoOjo}>
                    {v.claveVisible ? (
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 3l18 18"></path>
                        <path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.8"></path>
                        <path d="M6.6 6.6A16 16 0 0 0 2.5 12S6 18.5 12 18.5a9 9 0 0 0 4.2-1"></path>
                        <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"></path>
                      </svg>
                    ) : (
                      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                      </svg>
                    )}
                  </button>
                </div>
                {v.hayErrorClave ? <span className="msj" role="alert">Escribe tu contraseña.</span> : null}
              </div>
              <div className="campo">
                <label htmlFor="rol">Rol</label>
                <select id="rol" className="ctrl" value={v.rol ?? 'docente'} onChange={v.cambiarRol} style={sx("cursor: pointer")}>
                  {(v.opcionesRol || []).map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </div>
              <button type="button" className="btn btn-pri" onClick={v.crear} disabled={v.cargando} aria-busy={v.cargando}>
                {v.textoCrear}{" "}
                <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14"></path>
                  <path d="M13 6l6 6-6 6"></path>
                </svg>
              </button>
              {v.hayErrorServidor ? (
                <p role="alert" style={sx("margin: 0; font-size: 14px; line-height: 1.4; font-weight: 600; color: #FF051E")}>{v.errorServidor}</p>
              ) : null}
              <div className="sep">o</div>
              <a href="#/registro" className="btn btn-sec" onClick={v.entrarGoogle}>Registrarte con Google</a>
            </div>
            <div className="pie">
              <span>¿Ya tienes cuenta?</span>
              <a href="#/iniciar-sesion">Inicia sesión</a>
              <a href="#/politica-privacidad">Política de privacidad</a>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}