-- MiniPort human support inbox, callback requests and published grievance contacts.
-- Review-only migration: do not apply until the target database is verified and staging tests pass.

create table if not exists public.support_contact_settings (
  id boolean primary key default true check (id is true),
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
    (customer_support_name is null or char_length(btrim(customer_support_name)) <= 120)
    and (customer_support_email is null or char_length(btrim(customer_support_email)) <= 254)
    and (customer_support_phone is null or char_length(btrim(customer_support_phone)) between 7 and 24)
    and (grievance_officer_name is null or char_length(btrim(grievance_officer_name)) <= 120)
    and (grievance_officer_designation is null or char_length(btrim(grievance_officer_designation)) <= 120)
    and (grievance_officer_email is null or char_length(btrim(grievance_officer_email)) <= 254)
    and (grievance_officer_phone is null or char_length(btrim(grievance_officer_phone)) between 7 and 24)
  )
);
--> statement-breakpoint
alter table public.support_contact_settings enable row level security;
--> statement-breakpoint
revoke all on public.support_contact_settings from anon, authenticated;
--> statement-breakpoint
grant select on public.support_contact_settings to anon, authenticated;
--> statement-breakpoint
grant insert, update on public.support_contact_settings to authenticated;
--> statement-breakpoint
drop policy if exists "published support contacts are readable" on public.support_contact_settings;
--> statement-breakpoint
create policy "published support contacts are readable"
  on public.support_contact_settings for select
  using (
    is_published is true
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
--> statement-breakpoint
drop policy if exists "admins insert support contacts" on public.support_contact_settings;
--> statement-breakpoint
create policy "admins insert support contacts"
  on public.support_contact_settings for insert to authenticated
  with check (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    and updated_by = (select auth.uid())
  );
--> statement-breakpoint
drop policy if exists "admins update support contacts" on public.support_contact_settings;
--> statement-breakpoint
create policy "admins update support contacts"
  on public.support_contact_settings for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (
    public.has_role((select auth.uid()), 'admin'::public.app_role)
    and updated_by = (select auth.uid())
  );
--> statement-breakpoint
create table if not exists public.support_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_role text not null check (user_role in ('customer', 'driver')),
  subject text not null default 'Support request'
    check (char_length(btrim(subject)) between 1 and 160),
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'called_back', 'resolved')),
  assigned_admin_id uuid references auth.users(id),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
--> statement-breakpoint
create index if not exists support_conversations_user_role_updated_idx
  on public.support_conversations(user_id, user_role, updated_at desc);
--> statement-breakpoint
create index if not exists support_conversations_status_last_message_idx
  on public.support_conversations(status, last_message_at desc);
--> statement-breakpoint
alter table public.support_conversations enable row level security;
--> statement-breakpoint
revoke all on public.support_conversations from anon, authenticated;
--> statement-breakpoint
grant select, insert, update on public.support_conversations to authenticated;
--> statement-breakpoint
drop policy if exists "users and admins read support conversations" on public.support_conversations;
--> statement-breakpoint
create policy "users and admins read support conversations"
  on public.support_conversations for select to authenticated
  using (
    user_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
--> statement-breakpoint
drop policy if exists "users create own support conversations" on public.support_conversations;
--> statement-breakpoint
create policy "users create own support conversations"
  on public.support_conversations for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and user_role in ('customer', 'driver')
    and public.has_role((select auth.uid()), user_role::public.app_role)
    and status = 'new'
  );
--> statement-breakpoint
drop policy if exists "admins update support conversations" on public.support_conversations;
--> statement-breakpoint
create policy "admins update support conversations"
  on public.support_conversations for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
--> statement-breakpoint
create table if not exists public.support_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer', 'driver', 'admin')),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
--> statement-breakpoint
create index if not exists support_messages_conversation_created_idx
  on public.support_messages(conversation_id, created_at);
--> statement-breakpoint
alter table public.support_messages enable row level security;
--> statement-breakpoint
revoke all on public.support_messages from anon, authenticated;
--> statement-breakpoint
grant select, insert on public.support_messages to authenticated;
--> statement-breakpoint
drop policy if exists "conversation participants read support messages" on public.support_messages;
--> statement-breakpoint
create policy "conversation participants read support messages"
  on public.support_messages for select to authenticated
  using (
    exists (
      select 1
      from public.support_conversations c
      where c.id = support_messages.conversation_id
        and (
          c.user_id = (select auth.uid())
          or public.has_role((select auth.uid()), 'admin'::public.app_role)
        )
    )
  );
--> statement-breakpoint
drop policy if exists "conversation participants send support messages" on public.support_messages;
--> statement-breakpoint
create policy "conversation participants send support messages"
  on public.support_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (
      (
        sender_role in ('customer', 'driver')
        and public.has_role((select auth.uid()), sender_role::public.app_role)
        and exists (
          select 1
          from public.support_conversations c
          where c.id = support_messages.conversation_id
            and c.user_id = (select auth.uid())
            and c.user_role = sender_role
        )
      )
      or (
        sender_role = 'admin'
        and public.has_role((select auth.uid()), 'admin'::public.app_role)
        and exists (
          select 1
          from public.support_conversations c
          where c.id = support_messages.conversation_id
        )
      )
    )
  );
--> statement-breakpoint
create table if not exists public.support_callback_requests (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.support_conversations(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  phone_number text not null check (phone_number ~ '^[6-9][0-9]{9}$'),
  issue_summary text not null check (char_length(btrim(issue_summary)) between 1 and 1000),
  status text not null default 'new'
    check (status in ('new', 'in_progress', 'called_back', 'resolved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
--> statement-breakpoint
create index if not exists support_callback_requests_status_created_idx
  on public.support_callback_requests(status, created_at desc);
--> statement-breakpoint
create index if not exists support_callback_requests_requester_created_idx
  on public.support_callback_requests(requester_id, created_at desc);
--> statement-breakpoint
alter table public.support_callback_requests enable row level security;
--> statement-breakpoint
revoke all on public.support_callback_requests from anon, authenticated;
--> statement-breakpoint
grant select, insert, update on public.support_callback_requests to authenticated;
--> statement-breakpoint
drop policy if exists "requester and admins read callback requests" on public.support_callback_requests;
--> statement-breakpoint
create policy "requester and admins read callback requests"
  on public.support_callback_requests for select to authenticated
  using (
    requester_id = (select auth.uid())
    or public.has_role((select auth.uid()), 'admin'::public.app_role)
  );
--> statement-breakpoint
drop policy if exists "users create own callback requests" on public.support_callback_requests;
--> statement-breakpoint
create policy "users create own callback requests"
  on public.support_callback_requests for insert to authenticated
  with check (
    requester_id = (select auth.uid())
    and status = 'new'
    and exists (
      select 1
      from public.support_conversations c
      where c.id = support_callback_requests.conversation_id
        and c.user_id = (select auth.uid())
        and public.has_role((select auth.uid()), c.user_role::public.app_role)
    )
  );
--> statement-breakpoint
drop policy if exists "admins update callback requests" on public.support_callback_requests;
--> statement-breakpoint
create policy "admins update callback requests"
  on public.support_callback_requests for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
--> statement-breakpoint
create or replace function public.guard_support_message_identity()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.sender_id is distinct from (select auth.uid()) then
    raise exception 'Invalid support message sender';
  end if;

  if new.sender_role = 'admin' then
    if not public.has_role((select auth.uid()), 'admin'::public.app_role) then
      raise exception 'Admin role required';
    end if;
  elsif new.sender_role in ('customer', 'driver') then
    if not public.has_role((select auth.uid()), new.sender_role::public.app_role)
       or not exists (
         select 1
         from public.support_conversations c
         where c.id = new.conversation_id
           and c.user_id = (select auth.uid())
           and c.user_role = new.sender_role
       ) then
      raise exception 'Conversation participant required';
    end if;
  else
    raise exception 'Invalid support sender role';
  end if;

  return new;
end;
$$;
--> statement-breakpoint
revoke all on function public.guard_support_message_identity() from public, anon;
--> statement-breakpoint
drop trigger if exists support_message_identity_guard on public.support_messages;
--> statement-breakpoint
create trigger support_message_identity_guard
  before insert on public.support_messages
  for each row execute function public.guard_support_message_identity();
--> statement-breakpoint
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
--> statement-breakpoint
revoke all on function public.touch_support_conversation() from public, anon, authenticated;
--> statement-breakpoint
drop trigger if exists support_message_touch_conversation on public.support_messages;
--> statement-breakpoint
create trigger support_message_touch_conversation
  after insert on public.support_messages
  for each row execute function public.touch_support_conversation();
--> statement-breakpoint
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'support_conversations'
    ) then
      execute 'alter publication supabase_realtime add table public.support_conversations';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'support_messages'
    ) then
      execute 'alter publication supabase_realtime add table public.support_messages';
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'support_callback_requests'
    ) then
      execute 'alter publication supabase_realtime add table public.support_callback_requests';
    end if;
  end if;
end;
$$;
