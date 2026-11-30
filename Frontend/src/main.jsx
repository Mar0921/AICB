import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { capturarSesionDeUrl, borrarSesion, reiniciarGuias } from './lib/auth.js';
import { sincronizarRol } from './lib/api.js';
import './styles/global.css';

async function arrancar() {
  // Si volvemos de "Continuar con Google", Supabase deja la sesión en la URL (#access_token=...).
  if (capturarSesionDeUrl()) {
    try {
      const rol = await sincronizarRol();
      reiniciarGuias();
      window.location.hash = rol === 'ceedi' ? '#/ceedi/trayectorias' : '#/mis-trayectorias';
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
