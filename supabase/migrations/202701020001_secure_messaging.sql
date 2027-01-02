-- LusoLanga Stage 1: secure one-to-one messaging foundation.
-- Re-runnable migration. Requires Supabase Auth users mirrored in public.profiles.

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  participant_one uuid not null references public.profiles(id) on delete cascade,
  participant_two uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined','blocked')),
  requested_by uuid not null references public.profiles(id) on delete cascade,
  context_post_id uuid references public.posts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  accepted_at timestamptz,
  constraint conversations_distinct_people check (participant_one <> participant_two),
  constraint conversations_ordered_people check (participant_one < participant_two),
  constraint conversations_requester_is_party check (requested_by in (participant_one, participant_two)),
  unique (participant_one, participant_two)
);

-- Compatibility upgrade for databases that already have an older public.conversations table
alter table public.conversations
  add column if not exists participant_one uuid references public.profiles(id) on delete cascade,
  add column if not exists participant_two uuid references public.profiles(id) on delete cascade,
  add column if not exists status text not null default 'pending',
  add column if not exists requested_by uuid references public.profiles(id) on delete cascade,
  add column if not exists context_post_id uuid references public.posts(id) on delete set null,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists accepted_at timestamptz;

-- Backfill participant_one / participant_two / requested_by from common legacy column names if present
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='conversations' and column_name='user_one')
     and exists (select 1 from information_schema.columns where table_schema='public' and table_name='conversations' and column_name='user_two') then
    execute 'update public.conversations set participant_one = least(user_one, user_two), participant_two = greatest(user_one, user_two), requested_by = coalesce(requested_by, user_one) where participant_one is null or participant_two is null';
  elsif exists (select 1 from information_schema.columns where table_schema='public' and table_name='conversations' and column_name='user_a')
     and exists (select 1 from information_schema.columns where table_schema='public' and table_name='conversations' and column_name='user_b') then
    execute 'update public.conversations set participant_one = least(user_a, user_b), participant_two = greatest(user_a, user_b), requested_by = coalesce(requested_by, user_a) where participant_one is null or participant_two is null';
  elsif exists (select 1 from information_schema.columns where table_schema='public' and table_name='conversations' and column_name='user1_id')
     and exists (select 1 from information_schema.columns where table_schema='public' and table_name='conversations' and column_name='user2_id') then
    execute 'update public.conversations set participant_one = least(user1_id, user2_id), participant_two = greatest(user1_id, user2_id), requested_by = coalesce(requested_by, user1_id) where participant_one is null or participant_two is null';
  elsif exists (select 1 from information_schema.columns where table_schema='public' and table_name='conversations' and column_name='participant_a')
     and exists (select 1 from information_schema.columns where table_schema='public' and table_name='conversations' and column_name='participant_b') then
    execute 'update public.conversations set participant_one = least(participant_a, participant_b), participant_two = greatest(participant_a, participant_b), requested_by = coalesce(requested_by, participant_a) where participant_one is null or participant_two is null';
  end if;
end $$;

create unique index if not exists conversations_pair_uq
  on public.conversations(participant_one, participant_two)
  where participant_one is not null and participant_two is not null;

create table if not exists public.message_blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint message_blocks_not_self check (blocker_id <> blocked_id)
);

alter table public.messages
  add column if not exists conversation_id uuid references public.conversations(id) on delete cascade,
  add column if not exists client_message_id uuid,
  add column if not exists delivery_status text not null default 'sent'
    check (delivery_status in ('sent','delivered','read')),
  add column if not exists reply_to uuid references public.messages(id) on delete set null,
  add column if not exists post_id uuid references public.posts(id) on delete set null,
  add column if not exists attachment_path text,
  add column if not exists delivered_at timestamptz;

create unique index if not exists messages_sender_client_id_uq
  on public.messages(sender_id, client_message_id) where client_message_id is not null;
create index if not exists messages_conversation_created_idx
  on public.messages(conversation_id, created_at desc);
create index if not exists conversations_participant_one_idx
  on public.conversations(participant_one, updated_at desc);
create index if not exists conversations_participant_two_idx
  on public.conversations(participant_two, updated_at desc);


create or replace function public.is_message_blocked(user_a uuid, user_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.message_blocks b
    where (b.blocker_id = user_a and b.blocked_id = user_b)
       or (b.blocker_id = user_b and b.blocked_id = user_a)
  );
$$;
revoke all on function public.is_message_blocked(uuid, uuid) from public;
grant execute on function public.is_message_blocked(uuid, uuid) to authenticated;

alter table public.conversations enable row level security;
alter table public.message_blocks enable row level security;
alter table public.messages enable row level security;

drop policy if exists conversations_participant_read on public.conversations;
create policy conversations_participant_read on public.conversations
  for select to authenticated
  using (auth.uid() in (participant_one, participant_two));

drop policy if exists conversations_create_request on public.conversations;
create policy conversations_create_request on public.conversations
  for insert to authenticated
  with check (
    auth.uid() = requested_by
    and auth.uid() in (participant_one, participant_two)
    and not public.is_message_blocked(participant_one, participant_two)
  );

drop policy if exists conversations_accept_or_decline on public.conversations;
create policy conversations_accept_or_decline on public.conversations
  for update to authenticated
  using (auth.uid() in (participant_one, participant_two))
  with check (
    auth.uid() in (participant_one, participant_two)
    and auth.uid() <> requested_by
  );

drop policy if exists message_blocks_read_own on public.message_blocks;
create policy message_blocks_read_own on public.message_blocks
  for select to authenticated using (auth.uid() = blocker_id);

drop policy if exists message_blocks_create_own on public.message_blocks;
create policy message_blocks_create_own on public.message_blocks
  for insert to authenticated with check (auth.uid() = blocker_id and blocker_id <> blocked_id);

drop policy if exists message_blocks_remove_own on public.message_blocks;
create policy message_blocks_remove_own on public.message_blocks
  for delete to authenticated using (auth.uid() = blocker_id);

-- Remove the old broad insert policy. It allowed a signed-in user to choose
-- any sender_id while relying on a client-provided recipient_id.
drop policy if exists messages_send_self on public.messages;
drop policy if exists messages_read_parties on public.messages;

drop policy if exists messages_read_conversation_parties on public.messages;
create policy messages_read_conversation_parties on public.messages
  for select to authenticated
  using (
    auth.uid() in (sender_id, recipient_id)
    and conversation_id is not null
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and auth.uid() in (c.participant_one, c.participant_two)
        and (c.status = 'accepted' or c.requested_by = auth.uid())
    )
  );

drop policy if exists messages_insert_conversation_party on public.messages;
create policy messages_insert_conversation_party on public.messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and sender_id <> recipient_id
    and conversation_id is not null
    and exists (
      select 1 from public.conversations c
      where c.id = messages.conversation_id
        and auth.uid() in (c.participant_one, c.participant_two)
        and ((c.status = 'accepted') or (c.status = 'pending' and c.requested_by = auth.uid()))
        and ((c.participant_one = sender_id and c.participant_two = recipient_id)
          or (c.participant_two = sender_id and c.participant_one = recipient_id))
    )
    and not public.is_message_blocked(sender_id, recipient_id)
  );

drop policy if exists messages_update_recipient_read on public.messages;
create policy messages_update_recipient_read on public.messages
  for update to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid() and delivery_status in ('delivered','read'));

-- Realtime must be enabled for the table in the Supabase project. This block
-- safely adds messages to the standard publication when it exists.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public' and tablename = 'messages'
     ) then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;

comment on table public.conversations is
  'Private one-to-one threads. A first message creates a pending request; recipient acceptance unlocks replies.';
comment on table public.message_blocks is
  'Directional user blocks enforced by messaging RLS policies.';
