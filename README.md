<<<<<<< HEAD
# AICB
=======
# aicb-api — backend del módulo de analítica (Next.js + Supabase)

Backend de AIClassBuilder basado en el documento **TG - A1 Corregido**: recibe los 8 eventos del Tracking Plan,
los guarda de forma minimizada y seudonimizada, calcula IND-01 a IND-06 y los entrega al tablero del CEEDi con
umbral mínimo de agrupación. El frontend React es un proyecto aparte y se comunica por REST con `Authorization: Bearer`.

## Arquitectura

```
React (frontend)  --supabase-js-->  Supabase Auth  (inicio de sesión, JWT)
      |
      |  HTTPS + Authorization: Bearer <access_token>
      v
Next.js (solo /api/v1)  --clave secreta-->  Supabase Postgres
   - valida token y rol (app_metadata.role)
   - valida eventos con Zod (esquema estricto)
   - aplica consentimiento y umbral de agrupación
```

Todo acceso a datos pasa por este backend: las tablas tienen RLS activado sin políticas y se revocaron los permisos
de `anon` y `authenticated`. El navegador nunca habla con las tablas.

## Endpoints

| Método | Ruta | Rol | Qué hace |
|---|---|---|---|
| GET | /api/v1/health | público | Estado del servicio |
| GET | /api/v1/me | cualquiera | Rol del usuario |
| GET/POST | /api/v1/consent | cualquiera | Consultar / registrar decisión de consentimiento |
| POST | /api/v1/events | cualquiera con consentimiento | Ingesta de eventos (lote de 1 a 50) |
| GET | /api/v1/analytics/overview | ceedi, tecnico | IND-01 a IND-06 con filtros y umbral |
| GET | /api/v1/analytics/indicators | ceedi, tecnico | Fichas metodológicas de los indicadores |

## Puesta en marcha

1. **Proyecto Supabase.** Crea uno en supabase.com. En el plan gratuito el proyecto se pausa tras 7 días de poca actividad
   y no hay copias de seguridad automáticas (ver "Riesgos").
2. **Migración.** En el *SQL Editor* de Supabase pega y ejecuta `supabase/migrations/0001_init.sql`
   (o usa la CLI de Supabase con `supabase db push`).
3. **Catálogos.** Inserta los asistentes reales (los eventos con un `assistant_type` desconocido se rechazan):
   ```sql
   insert into public.assistants (code, name) values ('asistente_ejemplo', 'Asistente de ejemplo');
   ```
4. **Roles.** El rol vive en `app_metadata` (no editable por el usuario). Asígnalo desde el SQL Editor:
   ```sql
   update auth.users
   set raw_app_meta_data = raw_app_meta_data || '{"role":"ceedi"}'::jsonb
   where email = 'persona@uao.edu.co';
   ```
   Valores: `docente` (por defecto), `ceedi`, `tecnico`, `custodio`.
5. **Variables.** Copia `.env.example` a `.env.local` y complétalo (Project Settings > API Keys).
6. **Instalar y ejecutar:**
   ```
   npm install
   npm run dev
   ```
   La API queda en `http://localhost:3001/api/v1/health`.

## Probar con PowerShell (Windows)

```powershell
$env:SUPABASE_URL = 'https://TU-PROYECTO.supabase.co'
$env:SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_...'

# 1) Iniciar sesión (usuario creado en Authentication > Users)
$login = Invoke-RestMethod -Method Post -Uri "$env:SUPABASE_URL/auth/v1/token?grant_type=password" `
  -Headers @{ apikey = $env:SUPABASE_PUBLISHABLE_KEY } -ContentType 'application/json' `
  -Body (@{ email = 'persona@uao.edu.co'; password = 'TU_CLAVE' } | ConvertTo-Json)
$h = @{ Authorization = "Bearer $($login.access_token)" }

# 2) Consentimiento
Invoke-RestMethod -Method Post -Uri http://localhost:3001/api/v1/consent -Headers $h -ContentType 'application/json' `
  -Body '{"decision":true,"policy_version":"v1"}'

# 3) Enviar un evento
$ev = @{ events = @(@{
  event_id = [guid]::NewGuid().ToString(); event_name = 'activity_created'; schema_version = '1.0'
  occurred_at = (Get-Date).ToUniversalTime().ToString('o')
  session_id = [guid]::NewGuid().ToString(); activity_id = [guid]::NewGuid().ToString()
}) } | ConvertTo-Json -Depth 5
Invoke-RestMethod -Method Post -Uri http://localhost:3001/api/v1/events -Headers $h -ContentType 'application/json' -Body $ev
```

Para consultar el tablero, usa una cuenta con rol `ceedi`:
`GET /api/v1/analytics/overview?from=2026-09-01&to=2026-12-31`.

## Cómo se aplican los principios del documento

| Principio (documento) | Dónde está |
|---|---|
| Sin texto de prompts, respuestas ni ediciones (Tabla 4) | `events` no tiene columnas de texto libre; Zod usa objetos estrictos y rechaza propiedades no autorizadas |
| Seudónimo `titular_id`; vínculo separado y restringido (M01, M13) | `private.titular_map`; el servidor asigna el `titular_id`, el cliente no lo envía |
| Consentimiento visible, consultable, renovable (M12) | `/consent`; sin consentimiento vigente `/events` responde 403 |
| Revocatoria destruye el vínculo (M13) | `record_consent(..., false)` borra el vínculo |
| Deduplicación por `event_id` (M02) | `upsert ... ignoreDuplicates` |
| Umbral mínimo de agrupación | `MIN_GROUP_SIZE` en `/analytics/overview`; responde `status: restricted` |
| Tasas con numerador, denominador y ventana | Respuesta de `/overview` y `window_days` |
| `methodology_version`, `calculated_at` (M14) | `meta` de cada respuesta |
| Rechazos solo por categoría (M11) | `ingestion_rejections` (retención propuesta de 90 días) |

## Decisiones tomadas y pendientes de validar

- **Numeración de indicadores.** El documento usa dos numeraciones: Tablas 3 y 9 (IND-02 exportación, IND-03 finalización,
  IND-04 interacciones, IND-05 resolución, IND-06 edición) y Tabla 7 / Tabla de tratamiento de datos (otras asociaciones).
  Este código usa **Tablas 3 y 9**. Conviene unificar el documento.
- **Ec. 1 del documento** dice «Actividades Únicas Importadas»; el código usa actividades **exportadas**.
- **Ventana de observación** (30 días por defecto) para IND-02 e IND-03: propuesta, el documento pide definirla.
- **Umbral mínimo de agrupación**: 5 es un valor propuesto; el documento no fija el número.
- **Cobertura** (`meta.coverage`) queda en `null` hasta definir cómo medirla.
- **Eventos de la Tabla 7** fuera del MVP (`session_started`, `version_restored`, `trajectory_shared`, `resource_*`,
  `experience_socialized`): se agregan ampliando el `check` de `events` y el esquema Zod.
- **Etapa de recepción de 90 días vs. eventos consolidados**: aquí hay una sola tabla `events`; si se requiere separar
  recepción y consolidación, se crea una tabla de recepción con purga.
- **Vistas por contexto** (detalle por facultad/programa): `/overview` ya acepta filtros; falta el desglose por categoría
  con supresión por celda.


## Despliegue

Next.js se puede desplegar en Vercel u otro proveedor; define las variables de `.env.example` como secretos del
servidor y `ALLOWED_ORIGIN` con el dominio del frontend. Verifica los términos del plan gratuito del proveedor para
uso académico/institucional.

## Siguientes pasos sugeridos

1. Pruebas con Vitest del esquema de eventos y de `compute_indicators` con datos sintéticos.
2. Generar un contrato OpenAPI desde estas rutas para el cliente del frontend (SDK).
3. Desglose por contexto con supresión de celdas pequeñas y exportación de reportes con filtros y versión.
4. Extender el catálogo de eventos hacia trayectorias y recursos (Tabla 7).
>>>>>>> f4890db (Initial commit)
