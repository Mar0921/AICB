import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { capturarSesionDeUrl, borrarSesion, reiniciarGuias, leerRolPendiente, limpiarRolPendiente } from './lib/auth.js';
import { sincronizarRol, fijarRolRegistro, eliminarCuentaNoRegistrada, rolDeInterfaz } from './lib/api.js';
import './styles/global.css';

async function arrancar() {
  // Si volvemos de "Continuar con Google", Supabase deja la sesión en la URL (#access_token=...).
  if (capturarSesionDeUrl()) {
    try {
      let perfil = await sincronizarRol();
      const pendiente = leerRolPendiente();
      if (pendiente) {
        // Viene de "Registrarte con Google": se crea el usuario con el rol elegido.
        await fijarRolRegistro(pendiente);
        limpiarRolPendiente();
        perfil = await sincronizarRol();
        reiniciarGuias();
        const rol = rolDeInterfaz(perfil.role);
        window.location.hash = rol === 'ceedi' ? '#/ceedi/trayectorias' : '#/mis-trayectorias';
      } else if (perfil.registered) {
        reiniciarGuias();
        const rol = rolDeInterfaz(perfil.role);
        window.location.hash = rol === 'ceedi' ? '#/ceedi/trayectorias' : '#/mis-trayectorias';
      } else {
        // Google autenticó, pero no está registrado: se elimina la cuenta y se avisa.
        try { await eliminarCuentaNoRegistrada(); } catch { /* se ignora */ }
        borrarSesion();
        window.alert('No estás registrado en AI Class Builder. Crea una cuenta para ingresar.');
        window.location.hash = '#/registro';
      }
    } catch {
      borrarSesion();
      window.location.hash = '#/iniciar-sesion';
    }
  }

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

arrancar();
