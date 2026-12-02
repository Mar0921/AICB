-- AIClassBuilder: grupos de chat
-- Acceso exclusivo desde el backend (service_role).

-- ============================================================
-- 1. Grupos
-- ============================================================
create table if not exists public.chat_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_message_text text,
  last_message_at timestamptz
);

create index if not exists chat_groups_created_by_idx on public.chat_groups (created_by);
create index if not exists chat_groups_updated_idx on public.chat_groups (updated_at desc);

-- ============================================================
-- 2. Miembros de grupos
-- ============================================================
create table if not exists public.chat_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.chat_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  constraint chat_group_members_unique unique (group_id, user_id)
);

create index if not exists chat_group_members_group_idx on public.chat_group_members (group_id);
create index if not exists chat_group_members_user_idx on public.chat_group_members (user_id);

-- ============================================================
-- 3. Actualizar chat_messages para soportar grupos
--    conversation_id ahora puede ser NULL si group_id está seteado
-- ============================================================
alter table public.chat_messages add column if not exists group_id uuid references public.chat_groups(id) on delete cascade;
alter table public.chat_messages alter column conversation_id drop not null;
alter table public.chat_messages add constraint chat_messages_convo_or_group check (
  (conversation_id is not null and group_id is null) or
  (conversation_id is null and group_id is not null)
);

create index if not exists chat_messages_group_idx on public.chat_messages (group_id, sent_at desc);

-- ============================================================
-- 4. Trigger para actualizar updated_at y last_message en grupos
-- ============================================================
create or replace function public.update_group_on_message()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if NEW.group_id is not null then
    update public.chat_groups
    set
      last_message_text = coalesce(NEW.message_text, '[Archivo]'),
      last_message_at = NEW.sent_at,
      updated_at = NEW.sent_at
    where id = NEW.group_id;
  end if;
  return NEW;
end $$;

drop trigger if exists trg_chat_group_message_insert on public.chat_messages;
create trigger trg_chat_group_message_insert
after insert on public.chat_messages
for each row when (NEW.group_id is not null) execute function public.update_group_on_message();

-- ============================================================
-- 5. Función: verificar si usuario es miembro de grupo
-- ============================================================
create or replace function public.is_group_member(p_group_id uuid, p_user_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.chat_group_members
    where group_id = p_group_id and user_id = p_user_id
  );
$$;

-- ============================================================
-- 6. Seguridad
-- ============================================================
alter table public.chat_groups enable row level security;
alter table public.chat_group_members enable row level security;

revoke all on public.chat_groups from anon, authenticated;
revoke all on public.chat_group_members from anon, authenticated;
grant all on public.chat_groups to service_role;
grant all on public.chat_group_members to service_role;

grant execute on function public.is_group_member(uuid, uuid) to service_role;
grant execute on function public.update_group_on_message() to service_role;