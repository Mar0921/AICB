# AI Class Builder UAO · Frontend en React

Aplicación web (frontend) de AI Class Builder UAO, construida con **React 18 y JavaScript (JSX)**, sin librerías adicionales. Se conecta al backend AICB y a Supabase Auth (ver *Conexión con el backend*). Vite se usa únicamente como herramienta de desarrollo y compilación.

## Requisitos

- Node.js 18 o superior
- npm 9 o superior

## Cómo ejecutarla

```bash
npm install        # instala React, React DOM y Vite
npm run dev        # servidor local en http://localhost:5173
npm run build      # versión de producción en la carpeta dist
npm run preview    # revisa la versión de producción en http://localhost:4173
```

La carpeta `dist` se puede publicar en cualquier servidor estático (Apache, Nginx, IIS, GitHub Pages, etc.). Como la navegación usa rutas con `#`, no necesita configuración especial del servidor.

## Estructura

```
src/
  main.jsx                 Punto de entrada
  App.jsx                  Tabla de rutas y estado del menú principal
  components/
    Sidebar.jsx / .css     Menú principal (fijo a la altura de la pantalla y plegable)
    NavContext.js          Estado compartido: menú plegado, rol y apertura de la guía
    Guia.jsx / .css        Guía paso a paso de cada página
    MensajeIA.jsx          Burbuja con la respuesta (o el error) de un asistente
  lib/
    router.js              Navegación por rutas con # (sin librerías)
    auth.js                Sesión con Supabase Auth (token, renovación, cierre de sesión)
    api.js                 Cliente del backend AICB (/api/v1/...)
    pageLogic.js           Base para el estado de cada página (usePageLogic)
    sx.js                  Convierte estilos en línea a objetos de estilo de React
    guias.js               Pasos de la guía de cada página
  pages/                   Una página por archivo (.jsx) con su hoja de estilos (.css)
  styles/global.css        Estilos base (DM Sans y fondo crema)
  assets/                  Imágenes
```

Cada hoja de estilos de página lleva un prefijo propio (`.pg-nombre-de-pagina`), así los estilos de una página no afectan a las demás.

## Rutas

| Ruta | Página |
|---|---|
| `#/` | Inicio (página de presentación) |
| `#/iniciar-sesion` | Inicio de sesión |
| `#/mis-trayectorias` | Mis trayectorias (docente: solo las que creó) |
| `#/contextualizacion/1` a `#/contextualizacion/5` | Contextualización de la trayectoria, partes 1 a 5 |
| `#/centro-diseno` | Centro de diseño microcurricular |
| `#/asistentes/diseno-curricular` | Asistente 1 · Diseño curricular UAO |
| `#/asistentes/diseno-microcurricular` | Asistente 2 · Diseño microcurricular UAO |
| `#/asistentes/disena` | Asistente 3 · Diseña UAO |
| `#/asistentes/evaluacion` | Asistente 4 · Instrumentos de evaluación UAO |
| `#/asistentes/aurea` | Asistente 5 · AUREA |
| `#/asistentes/guiones` | Asistente 6 · Guiones técnicos audiovisuales |
| `#/historial` | Historial de versiones |
| `#/exportacion` | Consolidación y exportación |
| `#/vista-previa` | Vista previa del diseño microcurricular |
| `#/analitica-trayectoria` | Analítica de la trayectoria formativa |
| `#/analitica` | Analítica general · Uso de la IA |
| `#/chat` | Comentarios y revisión |
| `#/recursos` | Recursos CEEDi y CRAI |
| `#/recursos/plantillas` | Plantillas institucionales |
| `#/perfil` | Mi perfil (docente) |
| `#/ceedi/trayectorias` | Trayectorias de todo el cuerpo docente (colaborador CEEDi) |
| `#/ceedi/perfil` | Mi perfil (colaborador CEEDi) |
| `#/politica-privacidad` | Política de privacidad |

Una ruta desconocida lleva a la página de inicio.

## Conexión con el backend (AICB)

El frontend habla con el backend **AICB** (Next.js, `/api/v1/...`) y con **Supabase Auth** para iniciar sesión. No usa librerías adicionales: todo está en `fetch`.

### Configuración

1. Copia `.env.example` a `.env` y completa los valores (ver tabla). El proyecto de Supabase debe ser **el mismo** que usa el backend (`SUPABASE_URL` de `AICB/.env.local`).
2. Arranca el backend: en `AICB`, `npm run dev` (puerto 3001).
3. Arranca el frontend: `npm run dev` (puerto 5173). En desarrollo Vite reenvía `/api` al backend (`server.proxy` en `vite.config.js`), así que no hay problemas de CORS.

| Variable | Uso |
|---|---|
| `VITE_SUPABASE_URL` | URL del proyecto Supabase (la misma del backend). |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Clave **publicable** (`sb_publishable_...`). Nunca la secreta. |
| `VITE_API_URL` | Vacío en desarrollo. En producción, URL del backend (ej. `https://api.ejemplo.edu.co`). Ese backend debe tener el dominio del frontend en su `ALLOWED_ORIGIN`. |
| `VITE_DEV_API_TARGET` | Solo desarrollo: destino del proxy (por defecto `http://localhost:3001`). |

> Si publicas `dist` en un servidor estático y el backend está en otro dominio, `VITE_API_URL` es obligatorio: con el valor vacío las peticiones irían al propio servidor estático.

### Cómo funciona

```
src/lib/auth.js   Sesión con Supabase Auth (correo+contraseña, Google). Guarda y renueva el token.
src/lib/api.js    Cliente del backend: añade "Authorization: Bearer <token>" y traduce los errores.
src/components/MensajeIA.jsx   Burbuja de respuesta del asistente (pendiente, respuesta o error).
```

- **Inicio de sesión** (`InicioSesion.jsx`): valida con Supabase y luego pregunta el rol real al backend (`GET /api/v1/me`). El rol ya no se decide en el navegador.
- **Asistentes** (6 páginas): al enviar un mensaje llaman a `POST /api/v1/agents/<id>/run` con `{ "message": "..." }` y muestran la respuesta (o el error).

| Página | Id del agente en el backend |
|---|---|
| Asistente 1 · Diseño curricular | `diseno_curricular` |
| Asistente 2 · Diseño microcurricular | `diseno_microcurricular` |
| Asistente 3 · Diseña UAO | `actividades_aprendizaje` |
| Asistente 4 · Instrumentos de evaluación | `instrumentos_evaluacion` |
| Asistente 5 · AUREA | `aurea` |
| Asistente 6 · Guiones técnicos | `guion_tecnico` |

- **Sesión vencida**: si el backend responde 401 se borra la sesión y se vuelve al inicio de sesión.
- **Cerrar sesión** (menú de la cuenta): cierra la sesión en Supabase y borra la local.
- **Continuar con Google**: requiere activar el proveedor Google en Supabase y agregar la URL del frontend en *Authentication → URL Configuration → Redirect URLs*.

`src/lib/api.js` ya incluye funciones para el resto de la API (`obtenerConsentimiento`, `registrarConsentimiento`, `enviarEventos`, `listarIndicadores`, `obtenerResumenAnalitica`), pendientes de conectar a sus pantallas.

### Qué sigue siendo de ejemplo

Trayectorias, historial, analítica, chat de comentarios, recursos y los textos de cada asistente (etapas, propuestas) siguen siendo datos de demostración dentro de `class Logic` de cada página. El nombre y las iniciales de la cuenta (menú lateral) también son fijos por rol. Las conversaciones con los asistentes no se guardan: al salir de la página se pierden, y cada mensaje se envía sin el historial anterior (el backend recibe solo `message`).

## Roles

El rol lo entrega el backend (`GET /api/v1/me`, desde `app_metadata.role` de Supabase) y la interfaz lo guarda en `localStorage` (`aicb-rol`) solo para pintar el menú:

- `docente` (y cualquier rol sin asignar): ve **Mis trayectorias** y **Mi perfil** de docente.
- `ceedi` y `tecnico`: ven las páginas `#/ceedi/...`.

Un docente que entra a una página `#/ceedi/...` es devuelto a `#/mis-trayectorias`. El backend vuelve a validar el rol en cada acción, así que modificar `localStorage` no da acceso a datos.

## Guía de cada página

- Tienen guía paso a paso: Mis trayectorias (docente y CEEDi), el formulario de contextualización (una guía para las 5 partes), los 6 asistentes y la exportación. Aparece la primera vez que se entra a cada una después de iniciar sesión.
- Se puede volver a ver con el botón **Ayuda** del menú lateral, que solo aparece en esas páginas.
- Los pasos están en `src/lib/guias.js` (título, texto y selector CSS del elemento que se resalta). Las secciones se marcan en las páginas con el atributo `data-guia`.
- Cada inicio de sesión (Iniciar sesión o Continuar con Google) reinicia las guías: las claves `aicb-guia-…` de `localStorage` se borran.

## Pantalla de referencia

Diseñada para computador a 1920 × 1080 px: el menú principal queda fijo y completo a la altura de la pantalla, y el contenido de cada página se desplaza.
