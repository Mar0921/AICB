
-- ============================================================
-- AIClassBuilder: registro de ejecuciones de agentes
-- Solo metadatos. No almacenar prompts ni respuestas.
-- Acceso exclusivo desde el backend.
-- ============================================================

create table if not exists public.agent_runs (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null
    references auth.users(id) on delete cascade,

  agent_code text not null check (
    agent_code in (
      'diseno_curricular',
      'diseno_microcurricular',
      'actividades_aprendizaje',
      'instrumentos_evaluacion',
      'aurea',
      'guion_tecnico'
    )
  ),

  model text not null,
  response_id text,

  input_length integer not null check (input_length >= 0),
  output_length integer not null check (output_length >= 0),
  duration_ms integer not null check (duration_ms >= 0),

  created_at timestamptz not null default now()
);

create index if not exists agent_runs_user_created_idx
on public.agent_runs (user_id, created_at desc);

create index if not exists agent_runs_agent_created_idx
on public.agent_runs (agent_code, created_at desc);

-- Seguridad: acceso exclusivo al backend.
alter table public.agent_runs enable row level security;

revoke all on public.agent_runs from anon, authenticated;
grant all on public.agent_runs to service_role;
