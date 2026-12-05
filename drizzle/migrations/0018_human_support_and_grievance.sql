-- Human support inbox, callback requests and published support contacts.
-- This migration is committed for review only; it is not applied to production.

create table if not exists public.support_contact_settings (
  id boolean primary key default true check (id),
  customer_support_name text,
  customer_support_email text,
  customer_support_phone text,
  grievance_officer_name text,
  grievance_officer_designation text,
  grievance_officer_email text,
  grievance_officer_phone text,
  is_published boolean not null default false,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  constraint support_contact_lengths check (
    char_length(coalesce(customer_support_name, '')) <= 120 and
    char_length(coalesce(customer_support_email, '')) <= 254 and
    char_length(coalesce(customer_support_phone, '')) <= 30 and
    char_length(coalesce(grievance_officer_name, '')) <= 120 and
    char_length(coalesce(grievance_officer_designation, '')) <= 120 and
    char_length(coalesce(grievance_officer_email, '')) <= 254 and
    char_length(coalesce(grievance_officer_phone, '')) <= 30
  )
);
alter table public.support_contact_settings enable row level security;
revoke all on public.support_contact_settings from anon, authenticated;
grant select on public.support_contact_settings to anon, authenticated;
grant insert, update on public.support_contact_settings to authenticated;
drop policy if exists "published support contacts are readable" on public.support_contact_settings;
create policy "published support contacts are readable"
  on public.support_contact_settings for select to anon, authenticated
  using (is_published = true or public.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "admins insert support contacts" on public.support_contact_settings;
create policy "admins insert support contacts"
  on public.support_contact_settings for insert to authenticated
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role)
    and updated_by = (select auth.uid()));
drop policy if exists "admins update support contacts" on public.support_contact_settings;
create policy "admins update support contacts"
  on public.support_contact_settings for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role)
    and updated_by = (select auth.uid()));

create table if not exists public.support_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_role text not null check (user_role in ('customer','driver')),
  subject text not null default 'Support request' check (char_length(btrim(subject)) between 1 and 160),
  status text not null default 'new' check (status in ('new','in_progress','called_back','resolved')),
  assigned_admin_id uuid references auth.users(id),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_conversations_user_updated_idx
  on public.support_conversations(user_id, updated_at desc);
create index if not exists support_conversations_status_updated_idx
  on public.support_conversations(status, updated_at desc);
alter table public.support_conversations enable row level security;
revoke all on public.support_conversations from anon, authenticated;
grant select, insert, update on public.support_conversations to authenticated;
drop policy if exists "users and admins read support conversations" on public.support_conversations;
create policy "users and admins read support conversations"
  on public.support_conversations for select to authenticated
  using (user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "users create own support conversations" on public.support_conversations;
create policy "users create own support conversations"
  on public.support_conversations for insert to authenticated
  with check (user_id = (select auth.uid())
    and user_role in ('customer','driver')
    and public.has_role((select auth.uid()), user_role::public.app_role)
    and assigned_admin_id is null
    and status = 'new');
drop policy if exists "admins update support conversations" on public.support_conversations;
create policy "admins update support conversations"
  on public.support_conversations for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer','driver','admin')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists support_messages_conversation_created_idx
  on public.support_messages(conversation_id, created_at);
alter table public.support_messages enable row level security;
revoke all on public.support_messages from anon, authenticated;
grant select, insert on public.support_messages to authenticated;
drop policy if exists "conversation participants read support messages" on public.support_messages;
create policy "conversation participants read support messages"
  on public.support_messages for select to authenticated
  using (exists (
    select 1 from public.support_conversations c
    where c.id = support_messages.conversation_id
      and (c.user_id = (select auth.uid())
        or public.has_role((select auth.uid()), 'admin'::public.app_role))
  ));
drop policy if exists "conversation participants send support messages" on public.support_messages;
create policy "conversation participants send support messages"
  on public.support_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (sender_role in ('customer','driver')
        and public.has_role((select auth.uid()), sender_role::public.app_role)
        and exists (
        select 1 from public.support_conversations c
        where c.id = support_messages.conversation_id
          and c.user_id = (select auth.uid())
          and c.user_role = support_messages.sender_role
          and c.status <> 'resolved'
      ))
      or (sender_role = 'admin'
        and public.has_role((select auth.uid()), 'admin'::public.app_role)
        and exists (
          select 1 from public.support_conversations c
          where c.id = support_messages.conversation_id
        ))
    )
  );

create table if not exists public.support_callback_requests (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  phone_number text not null check (phone_number ~ '^[6-9][0-9]{9}
  issue_summary text not null check (char_length(btrim(issue_summary)) between 1 and 1000),
  status text not null default 'new' check (status in ('new','in_progress','called_back','resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_callback_requests_status_created_idx
  on public.support_callback_requests(status, created_at desc);
alter table public.support_callback_requests enable row level security;
revoke all on public.support_callback_requests from anon, authenticated;
grant select, insert, update on public.support_callback_requests to authenticated;
drop policy if exists "requester and admins read callback requests" on public.support_callback_requests;
create policy "requester and admins read callback requests"
  on public.support_callback_requests for select to authenticated
  using (requester_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "users create own callback requests" on public.support_callback_requests;
create policy "users create own callback requests"
  on public.support_callback_requests for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and exists (
      select 1 from public.support_conversations c
      where c.id = support_callback_requests.conversation_id
        and c.user_id = (select auth.uid())
    )
    and status = 'new'
  );
drop policy if exists "admins update callback requests" on public.support_callback_requests;
create policy "admins update callback requests"
  on public.support_callback_requests for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

-- Sender identity and role are checked again by the database, not trusted from UI.
create or replace function public.guard_support_message_identity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.sender_id <> (select auth.uid()) then
    raise exception 'Invalid support message sender';
  end if;
  if new.sender_role = 'admin' and not public.has_role((select auth.uid()), 'admin'::public.app_role) then
    raise exception 'Admin role required';
  end if;
  if new.sender_role in ('customer','driver') and not exists (
    select 1 from public.support_conversations c
    where c.id = new.conversation_id
      and c.user_id = (select auth.uid())
      and c.user_role = new.sender_role
  ) then
    raise exception 'Conversation participant required';
  end if;
  return new;
end;
$$;
drop trigger if exists support_message_identity_guard on public.support_messages;
create trigger support_message_identity_guard
  before insert on public.support_messages
  for each row execute function public.guard_support_message_identity();

-- Keep conversation ordering current for the inbox.
create or replace function public.touch_support_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.support_conversations
  set last_message_at = new.created_at, updated_at = now()
  where id = new.conversation_id;
  return new;
end;
$$;
revoke all on function public.touch_support_conversation() from public, anon, authenticated;
create trigger support_message_touch_conversation
  after insert on public.support_messages
  for each row execute function public.touch_support_conversation();

alter publication supabase_realtime add table public.support_conversations;
alter publication supabase_realtime add table public.support_messages;
alter publication supabase_realtime add table public.support_callback_requests;
),
  issue_summary text not null check (char_length(btrim(issue_summary)) between 1 and 1000),
  status text not null default 'new' check (status in ('new','in_progress','called_back','resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists support_callback_requests_status_created_idx
  on public.support_callback_requests(status, created_at desc);
alter table public.support_callback_requests enable row level security;
revoke all on public.support_callback_requests from anon, authenticated;
grant select, insert, update on public.support_callback_requests to authenticated;
drop policy if exists "requester and admins read callback requests" on public.support_callback_requests;
create policy "requester and admins read callback requests"
  on public.support_callback_requests for select to authenticated
  using (requester_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "users create own callback requests" on public.support_callback_requests;
create policy "users create own callback requests"
  on public.support_callback_requests for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and exists (
      select 1 from public.support_conversations c
      where c.id = support_callback_requests.conversation_id
        and c.user_id = (select auth.uid())
    )
    and status = 'new'
  );
drop policy if exists "admins update callback requests" on public.support_callback_requests;
create policy "admins update callback requests"
  on public.support_callback_requests for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

-- Sender identity and role are checked again by the database, not trusted from UI.
create or replace function public.guard_support_message_identity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.sender_id <> (select auth.uid()) then
    raise exception 'Invalid support message sender';
  end if;
  if new.sender_role = 'admin' and not public.has_role((select auth.uid()), 'admin'::public.app_role) then
    raise exception 'Admin role required';
  end if;
  if new.sender_role in ('customer','driver') and not exists (
    select 1 from public.support_conversations c
    where c.id = new.conversation_id
      and c.user_id = (select auth.uid())
      and c.user_role = new.sender_role
  ) then
    raise exception 'Conversation participant required';
  end if;
  return new;
end;
$$;
drop trigger if exists support_message_identity_guard on public.support_messages;
create trigger support_message_identity_guard
  before insert on public.support_messages
  for each row execute function public.guard_support_message_identity();

-- Keep conversation ordering current for the inbox.
create or replace function public.touch_support_conversation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.support_conversations
  set last_message_at = new.created_at, updated_at = now()
  where id = new.conversation_id;
  return new;
end;
$$;
revoke all on function public.touch_support_conversation() from public, anon, authenticated;
create trigger support_message_touch_conversation
  after insert on public.support_messages
  for each row execute function public.touch_support_conversation();

alter publication supabase_realtime add table public.support_conversations;
alter publication supabase_realtime add table public.support_messages;
alter publication supabase_realtime add table public.support_callback_requests;
