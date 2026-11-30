-- AIClassBuilder: módulo de analítica (TG - A1 Corregido)
-- Principios: minimización (sin texto de prompts/respuestas), seudonimización (titular_id),
-- vínculo identidad-seudónimo en un esquema privado, todo acceso por el backend (service role).

-- ============================================================
-- 1. Esquema privado (vínculo identidad-seudónimo y consentimientos)
-- ============================================================
create schema if not exists private;
revoke all on schema private from anon, authenticated;

-- M13: vínculo perfil-seudónimo. Nunca visible en tableros.
create table private.titular_map (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  titular_id uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

-- M12: aviso, finalidad y decisión (con versión de la política)
create table private.consents (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references auth.users(id) on delete cascade,
  decision       boolean not null,
  policy_version text not null,
  decided_at     timestamptz not null default now()
);
create index on private.consents (user_id, decided_at desc);

-- ============================================================
-- 2. Catálogos (valores cerrados; los mantiene la UAO)
-- ============================================================
create table public.assistants (
  code   text primary key check (code ~ '^[a-z0-9_]{1,40}$'),
  name   text not null,
  active boolean not null default true
);
create table public.component_types (
  code text primary key check (code ~ '^[a-z0-9_]{1,40}$'),
  name text not null
);
create table public.academic_periods (
  id        text primary key,
  starts_on date not null,
  ends_on   date not null
);
create table public.faculties   (id text primary key, name text not null);
create table public.departments (id text primary key, faculty_id text references public.faculties(id), name text not null);
create table public.programs    (id text primary key, department_id text references public.departments(id), name text not null);

-- ============================================================
-- 3. Eventos (8 eventos del Tracking Plan). Sin columnas de texto libre.
-- ============================================================
create table public.events (
  event_id           uuid primary key,                -- generado por el cliente; deduplica
  event_name         text not null check (event_name in (
    'activity_created','activity_started','prompt_submitted','ai_suggestion_generated',
    'ai_suggestion_resolved','manual_edit_applied','activity_exported','activity_completed')),
  schema_version     text not null,
  occurred_at        timestamptz not null,
  received_at        timestamptz not null default now(),
  titular_id         uuid not null,                   -- lo pone el servidor, nunca el cliente
  session_id         uuid not null,
  activity_id        uuid not null,
  prompt_id          uuid,
  suggestion_id      uuid,
  assistant_type     text,
  component_type     text,
  academic_period_id text,
  faculty_id         text,
  department_id      text,
  program_id         text,
  resolution_type    text check (resolution_type in ('accepted','rejected','adjustment_requested')),
  edited_field       text check (edited_field ~ '^[a-z_]{1,40}$'),
  export_format      text check (export_format in ('docx','pdf','xlsx')),
  response_time_ms   integer check (response_time_ms >= 0),
  prompt_length      integer check (prompt_length >= 0),
  constraint chk_resolved  check (event_name <> 'ai_suggestion_resolved'  or (suggestion_id is not null and resolution_type is not null)),
  constraint chk_generated check (event_name <> 'ai_suggestion_generated' or suggestion_id is not null)
);
create index on public.events (event_name, occurred_at);
create index on public.events (activity_id);
create index on public.events (suggestion_id) where suggestion_id is not null;
create index on public.events (titular_id);

-- M11: calidad de captura (solo categoría, sin contenido). Retención propuesta: 90 días.
create table public.ingestion_rejections (
  id          bigint generated always as identity primary key,
  received_at timestamptz not null default now(),
  event_name  text,
  reason_code text not null
);

-- ============================================================
-- 4. Hechos por actividad (para IND-01, 02, 03)
-- ============================================================
create or replace view public.activity_facts with (security_invoker = true) as
select
  activity_id,
  (array_agg(titular_id order by occurred_at))[1] as titular_id,
  (array_agg(faculty_id order by occurred_at) filter (where faculty_id is not null))[1] as faculty_id,
  (array_agg(program_id order by occurred_at) filter (where program_id is not null))[1] as program_id,
  (array_agg(academic_period_id order by occurred_at) filter (where academic_period_id is not null))[1] as academic_period_id,
  min(occurred_at) filter (where event_name = 'activity_created')   as created_at,
  min(occurred_at) filter (where event_name = 'activity_started')   as started_at,
  min(occurred_at) filter (where event_name = 'activity_exported')  as first_exported_at,
  min(occurred_at) filter (where event_name = 'activity_completed') as completed_at,
  count(*) filter (where event_name = 'manual_edit_applied')        as manual_edits
from public.events
group by activity_id;

-- ============================================================
-- 5. Indicadores IND-01 a IND-06 (conteos; las tasas se calculan en el backend)
--    Convención: la unidad es la actividad única (activity_id).
--    IND-02/03 usan una cohorte: actividades iniciadas en el periodo cuya ventana de
--    observación ya terminó. La ventana (p_window) es una PROPUESTA a validar.
-- ============================================================
create or replace function public.compute_indicators(
  p_from        timestamptz,
  p_to          timestamptz,
  p_window      interval default interval '30 days',
  p_faculty_id  text default null,
  p_program_id  text default null,
  p_period_id   text default null
)
returns table (
  ind_01_created        bigint,
  ind_01_started        bigint,
  ind_02_cohort         bigint,
  ind_02_exported       bigint,
  ind_03_completed      bigint,
  ind_04_prompts        bigint,
  ind_04_suggestions    bigint,
  ind_05_generated      bigint,
  ind_05_accepted       bigint,
  ind_05_rejected       bigint,
  ind_05_adjustment     bigint,
  ind_06_edits          bigint,
  distinct_titulares    bigint,
  methodology_version   text,
  calculated_at         timestamptz
)
language sql stable
as $$
  with scoped_activities as (
    select * from public.activity_facts f
    where (p_faculty_id is null or f.faculty_id = p_faculty_id)
      and (p_program_id is null or f.program_id = p_program_id)
      and (p_period_id  is null or f.academic_period_id = p_period_id)
  ),
  scoped_events as (
    select e.* from public.events e
    join scoped_activities a using (activity_id)
    where e.occurred_at >= p_from and e.occurred_at < p_to
  ),
  cohort as (
    select * from scoped_activities
    where started_at >= p_from and started_at < p_to
      and started_at <= now() - p_window
  )
  select
    (select count(*) from scoped_activities where created_at >= p_from and created_at < p_to),
    (select count(*) from scoped_activities where started_at >= p_from and started_at < p_to),
    (select count(*) from cohort),
    (select count(*) from cohort where first_exported_at <= started_at + p_window),
    (select count(*) from cohort where completed_at <= started_at + p_window),
    (select count(*) from scoped_events where event_name = 'prompt_submitted'),
    (select count(*) from scoped_events where event_name = 'ai_suggestion_generated'),
    (select count(distinct suggestion_id) from scoped_events where event_name = 'ai_suggestion_generated'),
    (select count(distinct suggestion_id) from scoped_events where event_name = 'ai_suggestion_resolved' and resolution_type = 'accepted'),
    (select count(distinct suggestion_id) from scoped_events where event_name = 'ai_suggestion_resolved' and resolution_type = 'rejected'),
    (select count(distinct suggestion_id) from scoped_events where event_name = 'ai_suggestion_resolved' and resolution_type = 'adjustment_requested'),
    (select count(*) from scoped_events where event_name = 'manual_edit_applied'),
    (select count(distinct titular_id) from scoped_events),
    'v0.1-propuesta'::text,
    now();
$$;

-- ============================================================
-- 6. Funciones de identidad y consentimiento (solo service_role)
-- ============================================================
create or replace function public.resolve_titular_if_consented(p_user_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_ok boolean; v_titular uuid;
begin
  select decision into v_ok from private.consents
   where user_id = p_user_id order by decided_at desc, id desc limit 1;
  if coalesce(v_ok, false) is not true then
    return null;                                  -- sin consentimiento vigente no se registra nada
  end if;
  insert into private.titular_map (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select titular_id into v_titular from private.titular_map where user_id = p_user_id;
  return v_titular;
end $$;

create or replace function public.record_consent(p_user_id uuid, p_decision boolean, p_policy_version text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  insert into private.consents (user_id, decision, policy_version)
  values (p_user_id, p_decision, p_policy_version);
  if p_decision is false then
    -- Revocatoria: se destruye el vínculo; los eventos previos quedan sin identificar (M13).
    delete from private.titular_map where user_id = p_user_id;
  end if;
end $$;

create or replace function public.get_consent(p_user_id uuid)
returns table (decision boolean, policy_version text, decided_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.decision, c.policy_version, c.decided_at
  from private.consents c where c.user_id = p_user_id
  order by c.decided_at desc, c.id desc limit 1;
$$;

create or replace function public.purge_ingestion_rejections()
returns void language sql
as $$ delete from public.ingestion_rejections where received_at < now() - interval '90 days'; $$;

-- ============================================================
-- 7. Seguridad: todo pasa por el backend
-- ============================================================
alter table public.events               enable row level security;
alter table public.ingestion_rejections enable row level security;
alter table public.assistants           enable row level security;
alter table public.component_types      enable row level security;
alter table public.academic_periods     enable row level security;
alter table public.faculties            enable row level security;
alter table public.departments          enable row level security;
alter table public.programs             enable row level security;
-- Sin políticas: anon y authenticated no leen ni escriben nada. La clave secreta del backend omite RLS.

revoke all on all tables    in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;

-- Opcional (extensión pg_cron de Supabase): purga diaria de rechazos
-- select cron.schedule('purge-rejections', '0 3 * * *', 'select public.purge_ingestion_rejections()');

-- Datos semilla de ejemplo (reemplazar por los 6 asistentes reales y los catálogos de la UAO)
-- insert into public.assistants (code, name) values ('asistente_ejemplo', 'Asistente de ejemplo');
