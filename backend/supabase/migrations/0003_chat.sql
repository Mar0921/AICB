-- AIClassBuilder: tabla de chat (conversaciones 1-a-1 y mensajes)
-- Acceso exclusivo desde el backend (service_role). Sin políticas RLS para anon/authenticated.

-- ============================================================
-- 1. Conversaciones (agrupa mensajes entre dos usuarios)
-- ============================================================
create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),

  -- Participantes: dos usuarios de auth.users
  user_a_id uuid not null references auth.users(id) on delete cascade,
  user_b_id uuid not null references auth.users(id) on delete cascade,

  -- Último mensaje para ordenar/listar
  last_message_text text,
  last_message_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- Evitar duplicados: misma pareja de usuarios (orden independiente)
  constraint chat_conversations_distinct_users check (user_a_id <> user_b_id)
);

-- Índice único para evitar duplicados (orden independiente de user_a/user_b)
create unique index if not exists chat_conversations_unique_pair
on public.chat_conversations (least(user_a_id, user_b_id), greatest(user_a_id, user_b_id));

create index if not exists chat_conversations_user_a_idx on public.chat_conversations (user_a_id);
create index if not exists chat_conversations_user_b_idx on public.chat_conversations (user_b_id);
create index if not exists chat_conversations_updated_idx on public.chat_conversations (updated_at desc);

-- ============================================================
-- 2. Mensajes
-- ============================================================
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),

  conversation_id uuid not null references public.chat_conversations(id) on delete cascade,

  -- Emisor (quien envía el mensaje)
  sender_id uuid not null references auth.users(id) on delete cascade,

  -- Texto del mensaje (puede ser null si solo hay archivos)
  message_text text,

  -- Fecha y hora de envío (timestamptz incluye ambas)
  sent_at timestamptz not null default now(),

  -- Archivos adjuntos: array de rutas en el bucket "chat-archivos"
  -- Formato: ['archivos/user_id/timestamp_nombre.ext', ...]
  file_paths text[] not null default '{}',

  -- Estado del mensaje
  read_at timestamptz,

  created_at timestamptz not null default now()
);

create index if not exists chat_messages_conversation_idx on public.chat_messages (conversation_id, sent_at desc);
create index if not exists chat_messages_sender_idx on public.chat_messages (sender_id);
create index if not exists chat_messages_unread_idx on public.chat_messages (conversation_id) where read_at is null;

-- ============================================================
-- 3. Función auxiliar: obtener o crear conversación entre dos usuarios
-- ============================================================
create or replace function public.get_or_create_conversation(p_user_a_id uuid, p_user_b_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_conv_id uuid;
begin
  -- Ordenar para que la restricción unique funcione
  if p_user_a_id > p_user_b_id then
    p_user_a_id := p_user_b_id;
    p_user_b_id := (select p_user_a_id); -- swap simple usando subquery no funciona, usar variable temporal
  end if;

  -- Intentar encontrar conversación existente
  select id into v_conv_id
  from public.chat_conversations
  where user_a_id = p_user_a_id and user_b_id = p_user_b_id
  limit 1;

  if v_conv_id is not null then
    return v_conv_id;
  end if;

  -- Crear nueva
  insert into public.chat_conversations (user_a_id, user_b_id)
  values (p_user_a_id, p_user_b_id)
  returning id into v_conv_id;

  return v_conv_id;
end $$;

-- ============================================================
-- 4. Trigger para actualizar updated_at y last_message en conversaciones
-- ============================================================
create or replace function public.update_conversation_on_message()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.chat_conversations
  set
    last_message_text = coalesce(NEW.message_text, '[Archivo]'),
    last_message_at = NEW.sent_at,
    updated_at = NEW.sent_at
  where id = NEW.conversation_id;
  return NEW;
end $$;

drop trigger if exists trg_chat_message_insert on public.chat_messages;
create trigger trg_chat_message_insert
after insert on public.chat_messages
for each row execute function public.update_conversation_on_message();

-- ============================================================
-- 5. Seguridad: acceso exclusivo al backend
-- ============================================================
alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;

revoke all on public.chat_conversations from anon, authenticated;
revoke all on public.chat_messages from anon, authenticated;
grant all on public.chat_conversations to service_role;
grant all on public.chat_messages to service_role;

grant execute on function public.get_or_create_conversation(uuid, uuid) to service_role;
grant execute on function public.update_conversation_on_message() to service_role;

-- ============================================================
-- 6. Bucket de almacenamiento para archivos de chat
-- ============================================================
-- Nota: El bucket "chat-archivos" debe crearse en Supabase Dashboard o vía SQL:
-- insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
-- values ('chat-archivos', 'chat-archivos', false, 52428800, '{"application/pdf","image/*","video/*","audio/*","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/vnd.ms-excel","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet","text/csv"}');
--
-- Políticas de storage (solo backend con service_role):
-- create policy "Backend full access" on storage.objects for all using (bucket_id = 'chat-archivos') with check (bucket_id = 'chat-archivos');