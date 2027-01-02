-- LusoLanga Combined Migrations (001 through 007)
-- Run in Supabase SQL Editor after base schema.sql exists.


-- ==================== supabase\migrations\202701020001_secure_messaging.sql ====================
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


-- ==================== supabase\migrations\202701020002_messaging_rpc_hardening.sql ====================
-- LusoLanga Stage 1 hardening: prevent participant/status tampering via direct UPDATE.
-- Re-runnable. Apply after 202701020001_secure_messaging.sql.

create or replace function public.luso_start_conversation(
  p_other_user uuid,
  p_context_post_id uuid default null
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_one uuid;
  v_two uuid;
  v_id uuid;
  v_status text;
begin
  if v_me is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_other_user is null or p_other_user = v_me then raise exception 'Invalid recipient' using errcode = '22023'; end if;
  if not exists (select 1 from public.profiles where id = p_other_user and not is_suspended) then
    raise exception 'Recipient unavailable' using errcode = 'P0002';
  end if;
  if public.is_message_blocked(v_me, p_other_user) then raise exception 'Messaging unavailable' using errcode = '42501'; end if;

  v_one := least(v_me, p_other_user);
  v_two := greatest(v_me, p_other_user);
  select id, status into v_id, v_status
    from public.conversations
    where participant_one = v_one and participant_two = v_two;

  if v_id is null then
    insert into public.conversations(participant_one, participant_two, requested_by, context_post_id)
    values (v_one, v_two, v_me, p_context_post_id)
    returning id into v_id;
  elsif v_status = 'declined' then
    -- Only the original requester may retry a declined request. The other party
    -- must initiate a fresh conversation from their side.
    update public.conversations
      set status = 'pending', requested_by = v_me,
          context_post_id = coalesce(p_context_post_id, context_post_id),
          updated_at = now(), accepted_at = null
      where id = v_id and requested_by = v_me;
  elsif v_status = 'blocked' then
    raise exception 'Messaging unavailable' using errcode = '42501';
  end if;
  return v_id;
end;
$$;

create or replace function public.luso_respond_to_conversation(
  p_conversation_id uuid,
  p_accept boolean
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_requester uuid;
  v_status text;
begin
  if v_me is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select requested_by, status into v_requester, v_status
    from public.conversations
    where id = p_conversation_id
      and v_me in (participant_one, participant_two);
  if not found then raise exception 'Conversation not found' using errcode = 'P0002'; end if;
  if v_requester = v_me or v_status <> 'pending' then
    raise exception 'This request cannot be changed by this account' using errcode = '42501';
  end if;
  if p_accept then
    update public.conversations set status = 'accepted', accepted_at = now(), updated_at = now()
      where id = p_conversation_id;
  else
    update public.conversations set status = 'declined', updated_at = now()
      where id = p_conversation_id;
  end if;
  return true;
end;
$$;

create or replace function public.luso_mark_conversation_read(p_conversation_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_count integer;
begin
  if v_me is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  update public.messages m
    set delivery_status = 'read', read_at = coalesce(read_at, now())
    where m.conversation_id = p_conversation_id
      and m.recipient_id = v_me
      and m.delivery_status <> 'read'
      and exists (
        select 1 from public.conversations c
        where c.id = p_conversation_id and v_me in (c.participant_one, c.participant_two)
          and c.status = 'accepted'
      );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Direct conversation mutation would allow a participant to rewrite the other
-- participant or request state. All state transitions now go through RPCs.
drop policy if exists conversations_accept_or_decline on public.conversations;
drop policy if exists conversations_create_request on public.conversations;
drop policy if exists conversations_rpc_only_insert on public.conversations;
create policy conversations_rpc_only_insert on public.conversations
  for insert to authenticated with check (false);

-- Prevent recipients from editing message contents or sender metadata merely
-- because they are allowed to update delivery status. Read transitions use RPC.
drop policy if exists messages_update_recipient_read on public.messages;

revoke all on function public.luso_start_conversation(uuid, uuid) from public;
revoke all on function public.luso_respond_to_conversation(uuid, boolean) from public;
revoke all on function public.luso_mark_conversation_read(uuid) from public;
grant execute on function public.luso_start_conversation(uuid, uuid) to authenticated;
grant execute on function public.luso_respond_to_conversation(uuid, boolean) to authenticated;
grant execute on function public.luso_mark_conversation_read(uuid) to authenticated;

comment on function public.luso_start_conversation(uuid, uuid) is 'Creates or returns a private one-to-one message request for auth.uid().';
comment on function public.luso_respond_to_conversation(uuid, boolean) is 'Allows only the requested recipient to accept or decline a pending request.';
comment on function public.luso_mark_conversation_read(uuid) is 'Marks only messages addressed to auth.uid() as read.';


-- ==================== supabase\migrations\202701020003_trust_workflow_features.sql ====================
-- LusoLanga trust and work workflows. Re-runnable; apply after 001 and 002.
create extension if not exists pgcrypto;

create table if not exists public.work_deals (
 id uuid primary key default gen_random_uuid(),
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 client_id uuid not null references public.profiles(id) on delete cascade,
 worker_id uuid not null references public.profiles(id) on delete cascade,
 task_title text not null check(length(trim(task_title)) between 3 and 160),
 task_description text not null default '',
 agreed_price numeric(12,2), currency text not null default 'MWK', due_date date,
 client_accepted_at timestamptz, worker_accepted_at timestamptz,
 status text not null default 'proposed' check(status in ('proposed','accepted','in_progress','done','cancelled','disputed')),
 completed_at timestamptz, created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(client_id <> worker_id)
);
create index if not exists work_deals_client_idx on public.work_deals(client_id,updated_at desc);
create index if not exists work_deals_worker_idx on public.work_deals(worker_id,updated_at desc);

create table if not exists public.job_confirmations (
 id uuid primary key default gen_random_uuid(), deal_id uuid not null references public.work_deals(id) on delete cascade,
 issued_by uuid not null references public.profiles(id) on delete cascade, code_hash text not null,
 expires_at timestamptz not null, used_at timestamptz, created_at timestamptz not null default now()
);
create table if not exists public.job_handshakes (
 id uuid primary key default gen_random_uuid(), deal_id uuid not null unique references public.work_deals(id) on delete cascade,
 client_id uuid not null references public.profiles(id) on delete cascade,
 worker_id uuid not null references public.profiles(id) on delete cascade,
 confirmed_at timestamptz not null default now(), method text not null default 'one_time_code' check(method in ('one_time_code','qr')),
 check(client_id <> worker_id)
);
create index if not exists job_handshakes_pair_idx on public.job_handshakes(client_id,worker_id,confirmed_at desc);

create table if not exists public.problem_posts (
 id uuid primary key default gen_random_uuid(), author_id uuid not null references public.profiles(id) on delete cascade,
 title text not null, description text not null, category text not null, district text not null,
 photo_path text, urgency text not null default 'normal' check(urgency in ('low','normal','urgent')),
 status text not null default 'open' check(status in ('open','choosing','assigned','closed')),
 chosen_proposal_id uuid, created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table if not exists public.problem_proposals (
 id uuid primary key default gen_random_uuid(), problem_id uuid not null references public.problem_posts(id) on delete cascade,
 worker_id uuid not null references public.profiles(id) on delete cascade, approach text not null,
 price_amount numeric(12,2), currency text not null default 'MWK', estimated_days integer,
 status text not null default 'submitted' check(status in ('submitted','shortlisted','chosen','declined','withdrawn')),
 created_at timestamptz not null default now(), unique(problem_id,worker_id)
);
do $$ begin
 if not exists(select 1 from pg_constraint where conname='problem_posts_chosen_proposal_fk') then
  alter table public.problem_posts add constraint problem_posts_chosen_proposal_fk
  foreign key(chosen_proposal_id) references public.problem_proposals(id) on delete set null;
 end if;
end $$;

create table if not exists public.proof_posts (
 id uuid primary key default gen_random_uuid(), post_id uuid not null unique references public.posts(id) on delete cascade,
 before_media_path text, after_media_path text, process_steps jsonb not null default '[]'::jsonb
 check(jsonb_typeof(process_steps)='array' and jsonb_array_length(process_steps)<=20), created_at timestamptz not null default now()
);
create table if not exists public.worker_availability (
 profile_id uuid primary key references public.profiles(id) on delete cascade,
 is_available_today boolean not null default false, district text not null default '',
 skills text[] not null default '{}', available_until timestamptz, updated_at timestamptz not null default now()
);
create index if not exists worker_availability_lookup_idx on public.worker_availability(district,is_available_today);
create table if not exists public.voice_job_requests (
 id uuid primary key default gen_random_uuid(), requester_id uuid not null references public.profiles(id) on delete cascade,
 district text not null, category text not null, audio_path text not null, photo_path text, transcript text,
 status text not null default 'open' check(status in ('open','matched','closed')), created_at timestamptz not null default now()
);
create table if not exists public.skill_vouches (
 id uuid primary key default gen_random_uuid(), voucher_id uuid not null references public.profiles(id) on delete cascade,
 vouched_id uuid not null references public.profiles(id) on delete cascade, skill_name text not null,
 evidence_note text not null default '', created_at timestamptz not null default now(),
 check(voucher_id<>vouched_id), unique(voucher_id,vouched_id,skill_name)
);
create table if not exists public.apprentice_participants (
 id uuid primary key default gen_random_uuid(), deal_id uuid not null references public.work_deals(id) on delete cascade,
 apprentice_id uuid not null references public.profiles(id) on delete cascade,
 mentor_id uuid not null references public.profiles(id) on delete cascade, role_description text not null default 'Apprentice',
 accepted_at timestamptz, created_at timestamptz not null default now(),
 check(apprentice_id<>mentor_id), unique(deal_id,apprentice_id)
);
create table if not exists public.work_teams (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
 name text not null, description text not null default '', district text not null default '',
 status text not null default 'forming' check(status in ('forming','active','completed','archived')), created_at timestamptz not null default now()
);
create table if not exists public.work_team_members (
 team_id uuid not null references public.work_teams(id) on delete cascade,
 profile_id uuid not null references public.profiles(id) on delete cascade, role_name text not null default 'Member',
 status text not null default 'invited' check(status in ('invited','accepted','declined','removed')),
 joined_at timestamptz, primary key(team_id,profile_id)
);
create table if not exists public.work_warranties (
 id uuid primary key default gen_random_uuid(), deal_id uuid not null unique references public.work_deals(id) on delete cascade,
 worker_id uuid not null references public.profiles(id) on delete cascade, duration_days integer not null check(duration_days between 1 and 365),
 terms text not null default '', starts_at timestamptz not null default now(), ends_at timestamptz not null, created_at timestamptz not null default now(),
 check(ends_at>starts_at)
);
create table if not exists public.warranty_claims (
 id uuid primary key default gen_random_uuid(), warranty_id uuid not null references public.work_warranties(id) on delete cascade,
 client_id uuid not null references public.profiles(id) on delete cascade, description text not null, evidence_path text,
 status text not null default 'open' check(status in ('open','reviewing','resolved','rejected')), created_at timestamptz not null default now()
);
create table if not exists public.public_job_links (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references public.profiles(id) on delete cascade,
 token_hash text not null unique, label text not null default 'Portfolio', expires_at timestamptz, revoked_at timestamptz,
 created_at timestamptz not null default now()
);
create table if not exists public.conversation_presence (
 conversation_id uuid not null references public.conversations(id) on delete cascade,
 profile_id uuid not null references public.profiles(id) on delete cascade,
 is_typing boolean not null default false, updated_at timestamptz not null default now(),
 primary key(conversation_id,profile_id)
);

-- RLS: user-owned records and party-only records. No client-provided role grants admin access.
alter table public.work_deals enable row level security;
alter table public.job_confirmations enable row level security;
alter table public.job_handshakes enable row level security;
alter table public.problem_posts enable row level security;
alter table public.problem_proposals enable row level security;
alter table public.proof_posts enable row level security;
alter table public.worker_availability enable row level security;
alter table public.voice_job_requests enable row level security;
alter table public.skill_vouches enable row level security;
alter table public.apprentice_participants enable row level security;
alter table public.work_teams enable row level security;
alter table public.work_team_members enable row level security;
alter table public.work_warranties enable row level security;
alter table public.warranty_claims enable row level security;
alter table public.public_job_links enable row level security;
alter table public.conversation_presence enable row level security;

drop policy if exists work_deals_parties_read on public.work_deals;
create policy work_deals_parties_read on public.work_deals for select to authenticated using(auth.uid() in(client_id,worker_id) or public.is_admin());
drop policy if exists work_deals_party_insert on public.work_deals;
create policy work_deals_party_insert on public.work_deals for insert to authenticated with check(
 auth.uid()=client_id and client_id<>worker_id and exists(select 1 from public.conversations c where c.id=conversation_id and auth.uid() in(c.participant_one,c.participant_two) and c.status='accepted'));
drop policy if exists work_deals_party_update on public.work_deals;
create policy work_deals_party_update on public.work_deals for update to authenticated using(auth.uid() in(client_id,worker_id)) with check(auth.uid() in(client_id,worker_id));

drop policy if exists job_confirmations_party_read on public.job_confirmations;
create policy job_confirmations_party_read on public.job_confirmations for select to authenticated using(exists(select 1 from public.work_deals d where d.id=deal_id and auth.uid() in(d.client_id,d.worker_id)));
drop policy if exists job_handshakes_party_read on public.job_handshakes;
create policy job_handshakes_party_read on public.job_handshakes for select to authenticated using(auth.uid() in(client_id,worker_id) or public.is_admin());

drop policy if exists problem_posts_read on public.problem_posts;
create policy problem_posts_read on public.problem_posts for select to authenticated using(true);
drop policy if exists problem_posts_insert on public.problem_posts;
create policy problem_posts_insert on public.problem_posts for insert to authenticated with check(auth.uid()=author_id);
drop policy if exists problem_posts_update on public.problem_posts;
create policy problem_posts_update on public.problem_posts for update to authenticated using(auth.uid()=author_id or public.is_admin()) with check(auth.uid()=author_id or public.is_admin());
drop policy if exists problem_posts_delete on public.problem_posts;
create policy problem_posts_delete on public.problem_posts for delete to authenticated using(auth.uid()=author_id or public.is_admin());

drop policy if exists problem_proposals_read on public.problem_proposals;
create policy problem_proposals_read on public.problem_proposals for select to authenticated using(auth.uid()=worker_id or exists(select 1 from public.problem_posts p where p.id=problem_id and p.author_id=auth.uid()) or public.is_admin());
drop policy if exists problem_proposals_insert on public.problem_proposals;
create policy problem_proposals_insert on public.problem_proposals for insert to authenticated with check(auth.uid()=worker_id and exists(select 1 from public.problem_posts p where p.id=problem_id and p.status='open' and p.author_id<>auth.uid()));
drop policy if exists problem_proposals_update on public.problem_proposals;
create policy problem_proposals_update on public.problem_proposals for update to authenticated using(auth.uid()=worker_id or exists(select 1 from public.problem_posts p where p.id=problem_id and p.author_id=auth.uid())) with check(auth.uid()=worker_id or exists(select 1 from public.problem_posts p where p.id=problem_id and p.author_id=auth.uid()));

drop policy if exists proof_posts_read on public.proof_posts;
create policy proof_posts_read on public.proof_posts for select to authenticated using(true);
drop policy if exists proof_posts_manage on public.proof_posts;
create policy proof_posts_manage on public.proof_posts for all to authenticated using(exists(select 1 from public.posts p where p.id=post_id and p.author_id=auth.uid())) with check(exists(select 1 from public.posts p where p.id=post_id and p.author_id=auth.uid()));

drop policy if exists worker_availability_read on public.worker_availability;
create policy worker_availability_read on public.worker_availability for select to authenticated using(true);
drop policy if exists worker_availability_manage on public.worker_availability;
create policy worker_availability_manage on public.worker_availability for all to authenticated using(auth.uid()=profile_id) with check(auth.uid()=profile_id);

drop policy if exists voice_job_requests_read on public.voice_job_requests;
create policy voice_job_requests_read on public.voice_job_requests for select to authenticated using(auth.uid()=requester_id or public.is_admin());
drop policy if exists voice_job_requests_insert on public.voice_job_requests;
create policy voice_job_requests_insert on public.voice_job_requests for insert to authenticated with check(auth.uid()=requester_id);

drop policy if exists skill_vouches_read on public.skill_vouches;
create policy skill_vouches_read on public.skill_vouches for select to authenticated using(true);
drop policy if exists skill_vouches_insert on public.skill_vouches;
create policy skill_vouches_insert on public.skill_vouches for insert to authenticated with check(auth.uid()=voucher_id and voucher_id<>vouched_id);
drop policy if exists skill_vouches_delete on public.skill_vouches;
create policy skill_vouches_delete on public.skill_vouches for delete to authenticated using(auth.uid()=voucher_id);

drop policy if exists apprentice_participants_read on public.apprentice_participants;
create policy apprentice_participants_read on public.apprentice_participants for select to authenticated using(auth.uid() in(apprentice_id,mentor_id) or public.is_admin());
drop policy if exists apprentice_participants_insert on public.apprentice_participants;
create policy apprentice_participants_insert on public.apprentice_participants for insert to authenticated with check(auth.uid()=mentor_id and exists(select 1 from public.work_deals d where d.id=deal_id and d.worker_id=auth.uid() and d.status in('accepted','in_progress')));
drop policy if exists apprentice_participants_update on public.apprentice_participants;
create policy apprentice_participants_update on public.apprentice_participants for update to authenticated using(auth.uid() in(apprentice_id,mentor_id)) with check(auth.uid() in(apprentice_id,mentor_id));

drop policy if exists work_teams_read on public.work_teams;
create policy work_teams_read on public.work_teams for select to authenticated using(owner_id=auth.uid() or exists(select 1 from public.work_team_members m where m.team_id=id and m.profile_id=auth.uid()));
drop policy if exists work_teams_insert on public.work_teams;
create policy work_teams_insert on public.work_teams for insert to authenticated with check(owner_id=auth.uid());
drop policy if exists work_teams_update on public.work_teams;
create policy work_teams_update on public.work_teams for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists work_team_members_read on public.work_team_members;
create policy work_team_members_read on public.work_team_members for select to authenticated using(profile_id=auth.uid() or exists(select 1 from public.work_teams t where t.id=team_id and t.owner_id=auth.uid()));
drop policy if exists work_team_members_manage on public.work_team_members;
create policy work_team_members_manage on public.work_team_members for all to authenticated using(exists(select 1 from public.work_teams t where t.id=team_id and t.owner_id=auth.uid()) or profile_id=auth.uid()) with check(exists(select 1 from public.work_teams t where t.id=team_id and t.owner_id=auth.uid()) or profile_id=auth.uid());

drop policy if exists work_warranties_read on public.work_warranties;
create policy work_warranties_read on public.work_warranties for select to authenticated using(exists(select 1 from public.work_deals d where d.id=deal_id and auth.uid() in(d.client_id,d.worker_id)));
drop policy if exists work_warranties_insert on public.work_warranties;
create policy work_warranties_insert on public.work_warranties for insert to authenticated with check(auth.uid()=worker_id and exists(select 1 from public.work_deals d where d.id=deal_id and d.worker_id=auth.uid() and d.status='done'));
drop policy if exists warranty_claims_read on public.warranty_claims;
create policy warranty_claims_read on public.warranty_claims for select to authenticated using(auth.uid()=client_id or exists(select 1 from public.work_warranties w where w.id=warranty_id and w.worker_id=auth.uid()) or public.is_admin());
drop policy if exists warranty_claims_insert on public.warranty_claims;
create policy warranty_claims_insert on public.warranty_claims for insert to authenticated with check(auth.uid()=client_id and exists(select 1 from public.work_warranties w where w.id=warranty_id and w.ends_at>=now()));

drop policy if exists public_job_links_read on public.public_job_links;
create policy public_job_links_read on public.public_job_links for select to authenticated using(auth.uid()=owner_id or public.is_admin());
drop policy if exists public_job_links_manage on public.public_job_links;
create policy public_job_links_manage on public.public_job_links for all to authenticated using(auth.uid()=owner_id) with check(auth.uid()=owner_id);

drop policy if exists conversation_presence_read on public.conversation_presence;
create policy conversation_presence_read on public.conversation_presence for select to authenticated using(exists(select 1 from public.conversations c where c.id=conversation_id and auth.uid() in(c.participant_one,c.participant_two) and c.status='accepted'));
drop policy if exists conversation_presence_manage on public.conversation_presence;
create policy conversation_presence_manage on public.conversation_presence for all to authenticated using(profile_id=auth.uid() and exists(select 1 from public.conversations c where c.id=conversation_id and auth.uid() in(c.participant_one,c.participant_two) and c.status='accepted')) with check(profile_id=auth.uid() and exists(select 1 from public.conversations c where c.id=conversation_id and auth.uid() in(c.participant_one,c.participant_two) and c.status='accepted'));

-- Server-side deal transitions.
create or replace function public.luso_accept_work_deal(p_deal_id uuid)
returns text language plpgsql security definer set search_path=public as $$
declare d public.work_deals%rowtype;
begin
 select * into d from public.work_deals where id=p_deal_id for update;
 if not found or auth.uid() not in(d.client_id,d.worker_id) then raise exception 'Deal unavailable' using errcode='42501'; end if;
 if d.status<>'proposed' then raise exception 'Deal is no longer awaiting acceptance'; end if;
 if auth.uid()=d.client_id then update public.work_deals set client_accepted_at=now(),updated_at=now() where id=p_deal_id;
 else update public.work_deals set worker_accepted_at=now(),updated_at=now() where id=p_deal_id; end if;
 update public.work_deals set status='accepted',updated_at=now() where id=p_deal_id and client_accepted_at is not null and worker_accepted_at is not null;
 return (select status from public.work_deals where id=p_deal_id);
end $$;

create or replace function public.luso_set_work_deal_status(p_deal_id uuid,p_status text)
returns boolean language plpgsql security definer set search_path=public as $$
declare d public.work_deals%rowtype;
begin
 select * into d from public.work_deals where id=p_deal_id for update;
 if not found or auth.uid() not in(d.client_id,d.worker_id) then raise exception 'Deal unavailable' using errcode='42501'; end if;
 if p_status='in_progress' and d.status='accepted' and auth.uid()=d.worker_id then update public.work_deals set status='in_progress',updated_at=now() where id=p_deal_id; return true; end if;
 if p_status='done' and d.status='in_progress' and auth.uid()=d.worker_id then update public.work_deals set status='done',completed_at=now(),updated_at=now() where id=p_deal_id; return true; end if;
 if p_status='cancelled' and d.status in('proposed','accepted') then update public.work_deals set status='cancelled',updated_at=now() where id=p_deal_id; return true; end if;
 raise exception 'Invalid deal transition' using errcode='42501';
end $$;

create or replace function public.luso_issue_job_code(p_deal_id uuid)
returns text language plpgsql security definer set search_path=public as $$
declare d public.work_deals%rowtype; v_code text;
begin
 select * into d from public.work_deals where id=p_deal_id for update;
 if not found or auth.uid()<>d.client_id or d.status<>'done' then raise exception 'Only the client can confirm a completed deal' using errcode='42501'; end if;
 if not exists(select 1 from auth.users where id=d.client_id and phone_confirmed_at is not null) or not exists(select 1 from auth.users where id=d.worker_id and phone_confirmed_at is not null) then raise exception 'Both parties must verify phone numbers first' using errcode='42501'; end if;
 if exists(select 1 from public.job_handshakes where deal_id=p_deal_id) then raise exception 'Job already confirmed'; end if;
 v_code:=lpad((floor(random()*1000000)::int)::text,6,'0');
 insert into public.job_confirmations(deal_id,issued_by,code_hash,expires_at) values(p_deal_id,auth.uid(),encode(digest(v_code,'sha256'),'hex'),now()+interval '15 minutes');
 return v_code;
end $$;

create or replace function public.luso_redeem_job_code(p_deal_id uuid,p_code text)
returns boolean language plpgsql security definer set search_path=public as $$
declare d public.work_deals%rowtype; c public.job_confirmations%rowtype;
begin
 select * into d from public.work_deals where id=p_deal_id for update;
 if not found or auth.uid()<>d.worker_id or d.status<>'done' then raise exception 'Only the worker can redeem this code' using errcode='42501'; end if;
 select * into c from public.job_confirmations where deal_id=p_deal_id and used_at is null and expires_at>now() order by created_at desc limit 1 for update;
 if not found or c.code_hash<>encode(digest(coalesce(p_code,''),'sha256'),'hex') then raise exception 'Invalid or expired code' using errcode='42501'; end if;
 if not exists(select 1 from auth.users where id=d.client_id and phone_confirmed_at is not null) or not exists(select 1 from auth.users where id=d.worker_id and phone_confirmed_at is not null) then raise exception 'Both parties must verify their phone numbers first' using errcode='42501'; end if;
 if (select count(*) from public.job_handshakes h where h.client_id=d.client_id and h.worker_id=d.worker_id and h.confirmed_at>now()-interval '30 days')>=5 then raise exception 'Confirmation limit reached for this pair' using errcode='42900'; end if;
 update public.job_confirmations set used_at=now() where id=c.id;
 insert into public.job_handshakes(deal_id,client_id,worker_id,method) values(d.id,d.client_id,d.worker_id,'one_time_code');
 return true;
end $$;
revoke all on function public.luso_accept_work_deal(uuid) from public;
revoke all on function public.luso_set_work_deal_status(uuid,text) from public;
revoke all on function public.luso_issue_job_code(uuid) from public;
revoke all on function public.luso_redeem_job_code(uuid,text) from public;
grant execute on function public.luso_accept_work_deal(uuid) to authenticated;
grant execute on function public.luso_set_work_deal_status(uuid,text) to authenticated;
grant execute on function public.luso_issue_job_code(uuid) to authenticated;
grant execute on function public.luso_redeem_job_code(uuid,text) to authenticated;

create or replace view public.skill_passport_summary with(security_invoker=true) as
select p.id profile_id,p.handle,p.full_name,p.headline,p.location,
 (select count(*) from public.job_handshakes h where h.worker_id=p.id) confirmed_jobs,
 (select count(*) from public.reviews r where r.reviewee_id=p.id) client_reviews,
 (select coalesce(round(avg(r.rating)::numeric,1),0) from public.reviews r where r.reviewee_id=p.id) average_rating,
 (select count(*) from public.skill_vouches v where v.vouched_id=p.id) skill_vouches
from public.profiles p;
comment on view public.skill_passport_summary is 'Evidence-based summary, not a popularity score.';


-- ==================== supabase\migrations\202701020004_messaging_storage_hardening.sql ====================
-- LusoLanga security corrections and private message attachment storage.
-- Re-runnable; apply after migrations 001-003.
drop policy if exists messages_read_conversation_parties on public.messages;
create policy messages_read_conversation_parties on public.messages
for select to authenticated using (
 auth.uid() in(sender_id,recipient_id)
 and conversation_id is not null
 and exists(select 1 from public.conversations c where c.id=messages.conversation_id
   and auth.uid() in(c.participant_one,c.participant_two)
   and c.status in ('accepted','pending'))
);

-- Deal state is changed only through the server-side transition RPCs.
drop policy if exists work_deals_party_update on public.work_deals;

create or replace function public.luso_mark_messages_delivered(p_conversation_id uuid)
returns integer language plpgsql security definer set search_path=public as $$
declare n integer;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='28000'; end if;
 update public.messages m set delivery_status='delivered', delivered_at=coalesce(delivered_at,now())
 where m.conversation_id=p_conversation_id and m.recipient_id=auth.uid() and m.delivery_status='sent'
 and exists(select 1 from public.conversations c where c.id=p_conversation_id and auth.uid() in(c.participant_one,c.participant_two) and c.status='accepted');
 get diagnostics n=row_count;
 return n;
end $$;
revoke all on function public.luso_mark_messages_delivered(uuid) from public;
grant execute on function public.luso_mark_messages_delivered(uuid) to authenticated;

-- Create a private bucket if the project permits SQL-managed storage buckets.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('message-attachments','message-attachments',false,20971520,
 array['image/jpeg','image/png','image/webp','image/gif','audio/webm','audio/ogg','audio/mp4','application/pdf'])
on conflict(id) do update set public=false,file_size_limit=20971520,
 allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists luso_message_upload_participant on storage.objects;
create policy luso_message_upload_participant on storage.objects for insert to authenticated
with check (
 bucket_id='message-attachments'
 and (storage.foldername(name))[2]=auth.uid()::text
 and exists(select 1 from public.conversations c
   where c.id=case when (storage.foldername(name))[1] ~* '^[0-9a-f-]{8}-[0-9a-f-]{4}-[0-9a-f-]{4}-[0-9a-f-]{4}-[0-9a-f-]{12}$' then (storage.foldername(name))[1]::uuid else null end
   and auth.uid() in(c.participant_one,c.participant_two)
   and (c.status='accepted' or (c.status='pending' and c.requested_by=auth.uid())))
);
drop policy if exists luso_message_read_participant on storage.objects;
create policy luso_message_read_participant on storage.objects for select to authenticated
using (
 bucket_id='message-attachments'
 and exists(select 1 from public.conversations c
   where c.id=case when (storage.foldername(name))[1] ~* '^[0-9a-f-]{8}-[0-9a-f-]{4}-[0-9a-f-]{4}-[0-9a-f-]{4}-[0-9a-f-]{12}$' then (storage.foldername(name))[1]::uuid else null end
   and auth.uid() in(c.participant_one,c.participant_two)
   and c.status in ('accepted','pending'))
);
drop policy if exists luso_message_delete_owner on storage.objects;
create policy luso_message_delete_owner on storage.objects for delete to authenticated
using(bucket_id='message-attachments' and (storage.foldername(name))[2]=auth.uid()::text);

comment on function public.luso_mark_messages_delivered(uuid) is 'Marks only messages addressed to the authenticated recipient as delivered.';


-- ==================== supabase\migrations\202701020005_auth_profile_security.sql ====================
-- LusoLanga Auth/profile identity bridge and privilege-escalation protection.
-- New Supabase Auth users receive a matching public.profiles row.
create or replace function public.luso_handle_new_auth_user()
returns trigger language plpgsql security definer set search_path=public as $$
declare
 v_name text;
 v_handle text;
begin
 v_name:=coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),split_part(coalesce(new.email,''),'@',1),'LusoLanga Member');
 v_handle:=coalesce(nullif(trim(new.raw_user_meta_data->>'handle'),''),'@member'||substr(replace(new.id::text,'-',''),1,8));
 insert into public.profiles(id,handle,full_name,role,category,headline,location,phone,preferred_lang)
 values(new.id,v_handle,v_name,
   case when new.raw_user_meta_data->>'role' in('talent','employer','both') then new.raw_user_meta_data->>'role' else 'talent' end,
   coalesce(nullif(new.raw_user_meta_data->>'category',''),'Other Local Skills'),
   coalesce(new.raw_user_meta_data->>'headline',''),
   coalesce(new.raw_user_meta_data->>'location','Malawi'),
   coalesce(new.phone,''),
   case when new.raw_user_meta_data->>'preferred_lang'='ny' then 'ny' else 'en' end)
 on conflict(id) do nothing;
 return new;
end $$;
drop trigger if exists luso_auth_user_profile on auth.users;
create trigger luso_auth_user_profile after insert on auth.users
for each row execute function public.luso_handle_new_auth_user();

-- Users may edit their own public profile but cannot self-assign admin,
-- verification, or suspension privileges.
create or replace function public.luso_protect_profile_privileges()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if auth.uid()=old.id and not public.is_admin() then
   if new.role is distinct from old.role
      or new.verification_tier is distinct from old.verification_tier
      or new.is_suspended is distinct from old.is_suspended then
     raise exception 'Role and verification status can only be changed by an administrator' using errcode='42501';
   end if;
 end if;
 return new;
end $$;
drop trigger if exists luso_profile_privilege_guard on public.profiles;
create trigger luso_profile_privilege_guard before update on public.profiles
for each row execute function public.luso_protect_profile_privileges();

-- Explicitly lock down helper function search path and execution surface.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path=public as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and not is_suspended)
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;


-- ==================== supabase\migrations\202701020006_complete_platform_hardening.sql ====================
-- ============================================================================
-- LusoLanga Migration 006: Complete Platform Hardening, Messaging UX,
-- Trust/Verification Workflows, Moderation, Storage & Explicit Grants
-- Re-runnable / idempotent. Apply after 202701020001 - 202701020005.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Extend messaging schema for archive/hide, reactions, retraction, metadata
-- ---------------------------------------------------------------------------
alter table public.conversations
  add column if not exists archived_by_one boolean not null default false,
  add column if not exists archived_by_two boolean not null default false,
  add column if not exists hidden_by_one_at timestamptz,
  add column if not exists hidden_by_two_at timestamptz,
  add column if not exists last_message_at timestamptz,
  add column if not exists last_message_preview text not null default '';

alter table public.messages
  add column if not exists reactions jsonb not null default '{}'::jsonb,
  add column if not exists is_deleted boolean not null default false,
  add column if not exists deleted_at timestamptz,
  add column if not exists attachment_name text not null default '',
  add column if not exists attachment_mime text not null default '',
  add column if not exists attachment_size bigint not null default 0;

-- Ensure attachment_type accepts pdf/document/audio alongside legacy values
do $$
declare
  v_con text;
begin
  select c.conname into v_con
  from pg_constraint c
  join pg_class t on t.oid = c.conrelid
  join pg_namespace n on n.oid = t.relnamespace
  where n.nspname = 'public' and t.relname = 'messages'
    and c.contype = 'c'
    and pg_get_constraintdef(c.oid) like '%attachment_type%';
  if v_con is not null then
    execute format('alter table public.messages drop constraint %I', v_con);
  end if;
  alter table public.messages
    add constraint messages_attachment_type_check
    check (attachment_type in ('text', 'image', 'file', 'document', 'pdf', 'audio', 'voice', 'booking_card', 'opp_card'));
end $$;

-- Track last message preview/timestamp automatically on insert
create or replace function public.luso_sync_conversation_last_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.conversation_id is not null then
    update public.conversations
    set
      last_message_at = new.created_at,
      last_message_preview = left(coalesce(nullif(trim(new.body), ''), case when new.attachment_type in ('voice','audio') then 'Voice message' when new.attachment_type = 'image' then 'Photo' when new.attachment_type in ('pdf','document','file') then 'Document' else 'Message' end), 140),
      updated_at = greatest(updated_at, new.created_at),
      -- Unhide for both parties when a fresh message arrives
      hidden_by_one_at = case when participant_one = new.recipient_id then null else hidden_by_one_at end,
      hidden_by_two_at = case when participant_two = new.recipient_id then null else hidden_by_two_at end
    where id = new.conversation_id;

    -- Real notification for recipient
    insert into public.notifications (user_id, actor_id, notif_type, message, target_id)
    values (
      new.recipient_id,
      new.sender_id,
      case
        when exists (select 1 from public.conversations c where c.id = new.conversation_id and c.status = 'pending')
          then 'message_request'
        else 'message'
      end,
      case
        when new.attachment_type in ('voice','audio') then 'sent you a voice message.'
        when new.attachment_type = 'image' then 'sent you a photo.'
        when new.attachment_type in ('pdf','document','file') then 'sent you a document.'
        else 'sent you a message: "' || left(coalesce(new.body, ''), 60) || '"'
      end,
      new.conversation_id::text
    );
  end if;
  return new;
end $$;

drop trigger if exists luso_messages_after_insert on public.messages;
create trigger luso_messages_after_insert
  after insert on public.messages
  for each row execute function public.luso_sync_conversation_last_message();

-- ---------------------------------------------------------------------------
-- 2. Saved items, verification requests & admin audit logs
-- ---------------------------------------------------------------------------
create table if not exists public.saved_posts (
  user_id uuid not null references public.profiles(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

create table if not exists public.saved_opportunities (
  user_id uuid not null references public.profiles(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  skill_name text not null default '',
  evidence_note text not null default '',
  evidence_path text not null default '',
  status text not null default 'pending' check (status in ('pending', 'reviewing', 'approved', 'declined')),
  reviewer_id uuid references public.profiles(id) on delete set null,
  reviewer_note text not null default '',
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Compatibility upgrade for existing public.verification_requests tables (e.g. reviewed_by -> reviewer_id)
alter table public.verification_requests
  add column if not exists skill_name text not null default '',
  add column if not exists evidence_note text not null default '',
  add column if not exists evidence_path text not null default '',
  add column if not exists reviewer_id uuid references public.profiles(id) on delete set null,
  add column if not exists reviewer_note text not null default '',
  add column if not exists reviewed_at timestamptz,
  add column if not exists created_at timestamptz not null default now();

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='verification_requests' and column_name='reviewed_by'
  ) then
    execute 'update public.verification_requests set reviewer_id = reviewed_by where reviewer_id is null and reviewed_by is not null';
  end if;
end $$;

create index if not exists verification_requests_status_idx on public.verification_requests(status, created_at desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null default '',
  target_id text not null default '',
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.audit_logs
  add column if not exists actor_id uuid references public.profiles(id) on delete set null,
  add column if not exists target_type text not null default '',
  add column if not exists target_id text not null default '',
  add column if not exists details jsonb not null default '{}'::jsonb,
  add column if not exists created_at timestamptz not null default now();
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);

alter table public.saved_posts enable row level security;
alter table public.saved_opportunities enable row level security;
alter table public.verification_requests enable row level security;
alter table public.audit_logs enable row level security;

drop policy if exists saved_posts_own on public.saved_posts;
create policy saved_posts_own on public.saved_posts for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists saved_opportunities_own on public.saved_opportunities;
create policy saved_opportunities_own on public.saved_opportunities for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists verification_requests_read on public.verification_requests;
create policy verification_requests_read on public.verification_requests for select to authenticated
  using (auth.uid() = user_id or public.is_admin());

drop policy if exists verification_requests_insert on public.verification_requests;
create policy verification_requests_insert on public.verification_requests for insert to authenticated
  with check (auth.uid() = user_id and status = 'pending' and reviewer_id is null);

drop policy if exists verification_requests_admin_update on public.verification_requests;
create policy verification_requests_admin_update on public.verification_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists audit_logs_admin_read on public.audit_logs;
create policy audit_logs_admin_read on public.audit_logs for select to authenticated
  using (public.is_admin());

-- Ensure notifications can also be read/marked read cleanly & never spoofed by non-admins
drop policy if exists notifications_insert_self_or_none on public.notifications;
create policy notifications_insert_self_or_none on public.notifications for insert to authenticated
  with check (public.is_admin() or auth.uid() = actor_id);

-- ---------------------------------------------------------------------------
-- 3. Secure RPCs for Messaging UX (reactions, retract, archive, hide, block)
-- ---------------------------------------------------------------------------
create or replace function public.luso_toggle_message_reaction(
  p_message_id uuid,
  p_emoji text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_msg public.messages%rowtype;
  v_reactions jsonb;
  v_list jsonb;
  v_emoji text := left(trim(coalesce(p_emoji, '')), 12);
begin
  if v_me is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if v_emoji = '' then raise exception 'Reaction required' using errcode = '22023'; end if;

  select * into v_msg from public.messages where id = p_message_id for update;
  if not found or v_me not in (v_msg.sender_id, v_msg.recipient_id) then
    raise exception 'Message not found' using errcode = 'P0002';
  end if;
  if v_msg.is_deleted then
    raise exception 'Cannot react to a deleted message' using errcode = '42501';
  end if;

  v_reactions := coalesce(v_msg.reactions, '{}'::jsonb);
  v_list := coalesce(v_reactions -> v_emoji, '[]'::jsonb);
  if v_list ? v_me::text then
    select coalesce(jsonb_agg(elem), '[]'::jsonb) into v_list
    from jsonb_array_elements_text(v_list) elem where elem <> v_me::text;
    if jsonb_array_length(v_list) = 0 then
      v_reactions := v_reactions - v_emoji;
    else
      v_reactions := jsonb_set(v_reactions, array[v_emoji], v_list, true);
    end if;
  else
    v_list := v_list || to_jsonb(v_me::text);
    v_reactions := jsonb_set(v_reactions, array[v_emoji], v_list, true);
  end if;

  update public.messages set reactions = v_reactions where id = p_message_id;
  return v_reactions;
end $$;

create or replace function public.luso_retract_message(p_message_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_msg public.messages%rowtype;
begin
  if v_me is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into v_msg from public.messages where id = p_message_id for update;
  if not found or v_msg.sender_id <> v_me then
    raise exception 'Only the sender can retract this message' using errcode = '42501';
  end if;
  update public.messages
  set is_deleted = true,
      deleted_at = now(),
      body = 'This message was deleted',
      attachment_url = '',
      attachment_path = '',
      reactions = '{}'::jsonb
  where id = p_message_id;
  return true;
end $$;

create or replace function public.luso_archive_conversation(
  p_conversation_id uuid,
  p_archived boolean
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_c public.conversations%rowtype;
begin
  if v_me is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into v_c from public.conversations where id = p_conversation_id for update;
  if not found or v_me not in (v_c.participant_one, v_c.participant_two) then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;
  if v_me = v_c.participant_one then
    update public.conversations set archived_by_one = coalesce(p_archived, true) where id = p_conversation_id;
  else
    update public.conversations set archived_by_two = coalesce(p_archived, true) where id = p_conversation_id;
  end if;
  return true;
end $$;

create or replace function public.luso_hide_conversation(p_conversation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_c public.conversations%rowtype;
begin
  if v_me is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into v_c from public.conversations where id = p_conversation_id for update;
  if not found or v_me not in (v_c.participant_one, v_c.participant_two) then
    raise exception 'Conversation not found' using errcode = 'P0002';
  end if;
  if v_me = v_c.participant_one then
    update public.conversations set hidden_by_one_at = now() where id = p_conversation_id;
  else
    update public.conversations set hidden_by_two_at = now() where id = p_conversation_id;
  end if;
  return true;
end $$;

create or replace function public.luso_block_user(p_other_user uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  if p_other_user is null or p_other_user = v_me then
    raise exception 'Invalid user' using errcode = '22023';
  end if;
  insert into public.message_blocks(blocker_id, blocked_id)
  values (v_me, p_other_user)
  on conflict (blocker_id, blocked_id) do nothing;

  update public.conversations
  set status = 'blocked', updated_at = now()
  where participant_one = least(v_me, p_other_user)
    and participant_two = greatest(v_me, p_other_user);
  return true;
end $$;

create or replace function public.luso_unblock_user(p_other_user uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
begin
  if v_me is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  delete from public.message_blocks where blocker_id = v_me and blocked_id = p_other_user;
  -- Re-open only if the other party does not also have a block active
  if not public.is_message_blocked(v_me, p_other_user) then
    update public.conversations
    set status = case when accepted_at is not null then 'accepted' else 'pending' end,
        updated_at = now()
    where participant_one = least(v_me, p_other_user)
      and participant_two = greatest(v_me, p_other_user)
      and status = 'blocked';
  end if;
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Server-side Verification, Moderation & Problem Board RPCs
-- ---------------------------------------------------------------------------
create or replace function public.luso_review_verification_request(
  p_request_id uuid,
  p_approve boolean,
  p_note text default ''
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_req public.verification_requests%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required' using errcode = '42501';
  end if;
  select * into v_req from public.verification_requests where id = p_request_id for update;
  if not found then raise exception 'Request not found' using errcode = 'P0002'; end if;

  update public.verification_requests
  set status = case when p_approve then 'approved' else 'declined' end,
      reviewer_id = v_me,
      reviewer_note = coalesce(p_note, ''),
      reviewed_at = now()
  where id = p_request_id;

  if p_approve then
    update public.profiles set verification_tier = 'verified', updated_at = now() where id = v_req.user_id;
  end if;

  insert into public.notifications (user_id, actor_id, notif_type, message, target_id)
  values (
    v_req.user_id,
    v_me,
    'verification',
    case when p_approve then 'Your profile verification request was approved.' else 'Your verification request needs more supporting evidence.' end,
    p_request_id::text
  );

  insert into public.audit_logs (actor_id, action, target_type, target_id, details)
  values (v_me, case when p_approve then 'verify_approve' else 'verify_decline' end, 'verification_request', p_request_id::text, jsonb_build_object('user_id', v_req.user_id, 'note', coalesce(p_note, '')));

  return true;
end $$;

create or replace function public.luso_resolve_report(
  p_report_id uuid,
  p_status text
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required' using errcode = '42501';
  end if;
  if p_status not in ('reviewing', 'resolved', 'dismissed') then
    raise exception 'Invalid report status' using errcode = '22023';
  end if;
  update public.reports set status = p_status where id = p_report_id;
  insert into public.audit_logs (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'report_' || p_status, 'report', p_report_id::text, '{}'::jsonb);
  return true;
end $$;

create or replace function public.luso_admin_set_suspended(
  p_target_user uuid,
  p_suspended boolean
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required' using errcode = '42501';
  end if;
  if p_target_user = auth.uid() then
    raise exception 'Cannot suspend your own admin account' using errcode = '42501';
  end if;
  update public.profiles set is_suspended = coalesce(p_suspended, false), updated_at = now() where id = p_target_user;
  insert into public.audit_logs (actor_id, action, target_type, target_id, details)
  values (auth.uid(), case when p_suspended then 'user_suspend' else 'user_unsuspend' end, 'profile', p_target_user::text, '{}'::jsonb);
  return true;
end $$;

create or replace function public.luso_choose_problem_proposal(
  p_problem_id uuid,
  p_proposal_id uuid
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_prob public.problem_posts%rowtype;
  v_prop public.problem_proposals%rowtype;
begin
  if v_me is null then raise exception 'Authentication required' using errcode = '28000'; end if;
  select * into v_prob from public.problem_posts where id = p_problem_id for update;
  if not found or v_prob.author_id <> v_me then
    raise exception 'Only the problem owner can choose a proposal' using errcode = '42501';
  end if;
  select * into v_prop from public.problem_proposals where id = p_proposal_id and problem_id = p_problem_id for update;
  if not found then raise exception 'Proposal not found' using errcode = 'P0002'; end if;

  update public.problem_proposals set status = 'declined' where problem_id = p_problem_id and id <> p_proposal_id and status in ('submitted', 'shortlisted');
  update public.problem_proposals set status = 'chosen' where id = p_proposal_id;
  update public.problem_posts set status = 'assigned', chosen_proposal_id = p_proposal_id, updated_at = now() where id = p_problem_id;

  insert into public.notifications (user_id, actor_id, notif_type, message, target_id)
  values (v_prop.worker_id, v_me, 'opportunity', 'selected your proposal for "' || left(v_prob.title, 60) || '".', p_problem_id::text);
  return true;
end $$;

create or replace function public.luso_admin_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'totalUsers', (select count(*) from public.profiles),
    'verifiedUsers', (select count(*) from public.profiles where verification_tier = 'verified'),
    'suspendedUsers', (select count(*) from public.profiles where is_suspended),
    'totalPosts', (select count(*) from public.posts),
    'totalOpportunities', (select count(*) from public.opportunities),
    'totalServices', (select count(*) from public.services),
    'totalBookings', (select count(*) from public.bookings),
    'totalMessages', (select count(*) from public.messages),
    'totalConversations', (select count(*) from public.conversations),
    'openReports', (select count(*) from public.reports where status = 'open'),
    'pendingVerifications', (select count(*) from public.verification_requests where status = 'pending'),
    'openProblems', (select count(*) from public.problem_posts where status = 'open'),
    'activeDeals', (select count(*) from public.work_deals where status in ('proposed','accepted','in_progress'))
  );
end $$;

-- ---------------------------------------------------------------------------
-- 5. Storage Buckets: public avatars/media & private verification evidence
-- ---------------------------------------------------------------------------
insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif']),
  ('public-media', 'public-media', true, 26214400, array['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm']),
  ('verification-evidence', 'verification-evidence', false, 15728640, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists luso_avatars_read on storage.objects;
create policy luso_avatars_read on storage.objects for select using (bucket_id = 'avatars');
drop policy if exists luso_avatars_upload on storage.objects;
create policy luso_avatars_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists luso_avatars_delete on storage.objects;
create policy luso_avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists luso_public_media_read on storage.objects;
create policy luso_public_media_read on storage.objects for select using (bucket_id = 'public-media');
drop policy if exists luso_public_media_upload on storage.objects;
create policy luso_public_media_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'public-media' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists luso_public_media_delete on storage.objects;
create policy luso_public_media_delete on storage.objects for delete to authenticated
  using (bucket_id = 'public-media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists luso_evidence_upload on storage.objects;
create policy luso_evidence_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'verification-evidence' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists luso_evidence_read on storage.objects;
create policy luso_evidence_read on storage.objects for select to authenticated
  using (bucket_id = 'verification-evidence' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

-- ---------------------------------------------------------------------------
-- 6. Realtime Publication for conversations, presence, notifications
-- ---------------------------------------------------------------------------
do $$
declare
  v_tbl text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach v_tbl in array array['messages', 'conversations', 'conversation_presence', 'notifications'] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_tbl
      ) then
        execute format('alter publication supabase_realtime add table public.%I', v_tbl);
      end if;
    end loop;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 7. Explicit Principle-of-Least-Privilege GRANTs
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated, anon;

-- Authenticated role can call tables (RLS enforces row-level isolation)
grant select, insert, update, delete on
  public.profiles, public.skills, public.endorsements, public.services,
  public.posts, public.media, public.reactions, public.comments,
  public.connections, public.opportunities, public.applications,
  public.bookings, public.lessons, public.lesson_modules, public.enrollments,
  public.messages, public.conversations, public.message_blocks,
  public.conversation_presence, public.notifications, public.reviews,
  public.reports, public.saved_posts, public.saved_opportunities,
  public.verification_requests, public.work_deals, public.problem_posts,
  public.problem_proposals, public.proof_posts, public.worker_availability,
  public.voice_job_requests, public.skill_vouches, public.apprentice_participants,
  public.work_teams, public.work_team_members, public.work_warranties,
  public.warranty_claims, public.public_job_links
to authenticated;

grant select on public.auth_events, public.audit_logs, public.job_confirmations, public.job_handshakes to authenticated;
grant insert on public.auth_events to authenticated;
grant select on public.skill_passport_summary to authenticated;

-- Explicitly revoke all private table privileges from anon
revoke all on
  public.conversations, public.messages, public.message_blocks,
  public.conversation_presence, public.notifications, public.reports,
  public.auth_events, public.audit_logs, public.applications, public.bookings,
  public.saved_posts, public.saved_opportunities, public.verification_requests,
  public.work_deals, public.job_confirmations, public.job_handshakes,
  public.voice_job_requests, public.work_warranties, public.warranty_claims,
  public.public_job_links, public.apprentice_participants
from anon;

-- Revoke & grant execute on new RPCs
revoke all on function public.luso_toggle_message_reaction(uuid, text) from public;
revoke all on function public.luso_retract_message(uuid) from public;
revoke all on function public.luso_archive_conversation(uuid, boolean) from public;
revoke all on function public.luso_hide_conversation(uuid) from public;
revoke all on function public.luso_block_user(uuid) from public;
revoke all on function public.luso_unblock_user(uuid) from public;
revoke all on function public.luso_review_verification_request(uuid, boolean, text) from public;
revoke all on function public.luso_resolve_report(uuid, text) from public;
revoke all on function public.luso_admin_set_suspended(uuid, boolean) from public;
revoke all on function public.luso_choose_problem_proposal(uuid, uuid) from public;
revoke all on function public.luso_admin_stats() from public;

grant execute on function public.luso_toggle_message_reaction(uuid, text) to authenticated;
grant execute on function public.luso_retract_message(uuid) to authenticated;
grant execute on function public.luso_archive_conversation(uuid, boolean) to authenticated;
grant execute on function public.luso_hide_conversation(uuid) to authenticated;
grant execute on function public.luso_block_user(uuid) to authenticated;
grant execute on function public.luso_unblock_user(uuid) to authenticated;
grant execute on function public.luso_review_verification_request(uuid, boolean, text) to authenticated;
grant execute on function public.luso_resolve_report(uuid, text) to authenticated;
grant execute on function public.luso_admin_set_suspended(uuid, boolean) to authenticated;
grant execute on function public.luso_choose_problem_proposal(uuid, uuid) to authenticated;
grant execute on function public.luso_admin_stats() to authenticated;

comment on table public.verification_requests is 'User-submitted evidence requests reviewed by administrators.';
comment on table public.audit_logs is 'Immutable administrative moderation audit log.';


-- ==================== supabase\migrations\202701020007_signature_features.sql ====================
-- ============================================================================
-- LusoLanga Migration 007: Signature Features
--   1. LusoLanga Workroom (deals, revisions, quotations, tasks, evidence, timeline)
--   2. LusoChallenges (challenges, categories, submissions, judges, assessments, awards, certificates)
--   3. Problem-to-Solution (requests, responses, privacy, status history, Workroom conversion)
-- Idempotent / re-runnable. Apply after 202701020001 - 202701020006.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. LUSOLANGA WORKROOM
-- ---------------------------------------------------------------------------
create table if not exists public.workroom_deals (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete set null,
  problem_id uuid,
  client_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 3 and 180),
  description text not null default '',
  category text not null default 'Other Local Skills',
  required_skills text[] not null default '{}',
  location text not null default '',
  work_type text not null default 'on_site' check (work_type in ('on_site', 'remote', 'hybrid')),
  start_date date,
  due_date date,
  budget_amount numeric(12,2),
  currency text not null default 'MWK',
  payment_terms text not null default 'Direct arrangement between client and provider (no in-app escrow).',
  materials_required text not null default '',
  conditions text not null default '',
  status text not null default 'proposal' check (status in (
    'proposal','awaiting_acceptance','agreed','scheduled','in_progress',
    'submitted_for_review','revision_requested','completed','cancelled','disputed','archived'
  )),
  version integer not null default 1,
  client_accepted_version integer,
  provider_accepted_version integer,
  client_accepted_at timestamptz,
  provider_accepted_at timestamptz,
  submitted_at timestamptz,
  completion_notes text not null default '',
  completed_at timestamptz,
  confirmed_by uuid references public.profiles(id) on delete set null,
  published_by_client boolean not null default false,
  published_by_provider boolean not null default false,
  archived_by_client boolean not null default false,
  archived_by_provider boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (client_id <> provider_id)
);
create index if not exists workroom_deals_client_idx on public.workroom_deals(client_id, updated_at desc);
create index if not exists workroom_deals_provider_idx on public.workroom_deals(provider_id, updated_at desc);

create table if not exists public.workroom_deal_revisions (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.workroom_deals(id) on delete cascade,
  version integer not null,
  author_id uuid not null references public.profiles(id) on delete cascade,
  snapshot jsonb not null default '{}'::jsonb,
  change_note text not null default '',
  created_at timestamptz not null default now(),
  unique (deal_id, version)
);

create table if not exists public.workroom_quotations (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.workroom_deals(id) on delete cascade,
  quote_number text unique not null,
  version integer not null default 1,
  provider_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  description text not null default '',
  labour_cost numeric(12,2) not null default 0,
  materials_cost numeric(12,2) not null default 0,
  additional_cost numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null default 0,
  currency text not null default 'MWK',
  estimated_duration text not null default '',
  valid_until date,
  terms text not null default '',
  status text not null default 'sent' check (status in ('draft','sent','accepted','rejected','changes_requested','superseded')),
  client_note text not null default '',
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists workroom_quotes_deal_idx on public.workroom_quotations(deal_id, created_at desc);

create table if not exists public.workroom_tasks (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.workroom_deals(id) on delete cascade,
  title text not null check (length(trim(title)) between 2 and 160),
  description text not null default '',
  assigned_to uuid references public.profiles(id) on delete set null,
  due_date date,
  status text not null default 'todo' check (status in ('todo','in_progress','done')),
  completion_notes text not null default '',
  created_by uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.workroom_evidence (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.workroom_deals(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete cascade,
  stage text not null default 'progress' check (stage in ('before','progress','after','document','completion')),
  note text not null default '',
  file_path text not null default '',
  file_name text not null default '',
  mime_type text not null default '',
  size_bytes bigint not null default 0,
  is_public_history boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.workroom_timeline (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null references public.workroom_deals(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  event_type text not null,
  summary text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. LUSOCHALLENGES
-- ---------------------------------------------------------------------------
create table if not exists public.challenge_categories (
  slug text primary key,
  name text not null unique,
  sort_order integer not null default 100
);

insert into public.challenge_categories (slug, name, sort_order) values
  ('graphic-design', 'Graphic Design', 1),
  ('photography', 'Photography', 2),
  ('tailoring', 'Tailoring', 3),
  ('carpentry', 'Carpentry', 4),
  ('programming', 'Programming', 5),
  ('web-development', 'Web Development', 6),
  ('electrical-work', 'Electrical Work', 7),
  ('plumbing', 'Plumbing', 8),
  ('hairdressing', 'Hairdressing', 9),
  ('agriculture', 'Agriculture', 10),
  ('writing', 'Writing', 11),
  ('digital-marketing', 'Digital Marketing', 12),
  ('video-editing', 'Video Editing', 13),
  ('business', 'Business and Entrepreneurship', 14),
  ('other-skills', 'Other Skills', 15)
on conflict (slug) do nothing;

create table if not exists public.challenges (
  id uuid primary key default gen_random_uuid(),
  organiser_id uuid references public.profiles(id) on delete set null,
  title text not null check (length(trim(title)) between 4 and 180),
  category text not null default 'Other Skills',
  difficulty text not null default 'Intermediate' check (difficulty in ('Beginner','Intermediate','Advanced')),
  cover_url text not null default '',
  description text not null default '',
  objective text not null default '',
  required_skills text[] not null default '{}',
  instructions text not null default '',
  requirements text not null default '',
  accepted_types text not null default 'Images, PDF, Documents, Video, Project link',
  rules text not null default '',
  judging_method text not null default 'professional' check (judging_method in ('public','community','professional','admin','sponsor')),
  criteria jsonb not null default '[{"name":"Creativity","weight":25},{"name":"Technical quality","weight":30},{"name":"Relevance","weight":25},{"name":"Presentation","weight":20}]'::jsonb,
  reward_summary text not null default '',
  sponsor_name text not null default '',
  sponsor_verified boolean not null default false,
  is_featured boolean not null default false,
  status text not null default 'active' check (status in ('draft','upcoming','active','closing_soon','completed','archived')),
  starts_at timestamptz not null default now(),
  deadline_at timestamptz,
  allow_late boolean not null default false,
  results_published boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.challenge_judges (
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  judge_id uuid not null references public.profiles(id) on delete cascade,
  assigned_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (challenge_id, judge_id)
);

create table if not exists public.challenge_submissions (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 3 and 180),
  description text not null default '',
  skills_used text[] not null default '{}',
  tools_used text not null default '',
  project_url text not null default '',
  file_path text not null default '',
  file_name text not null default '',
  mime_type text not null default '',
  status text not null default 'submitted' check (status in ('submitted','under_review','scored','awarded','withdrawn')),
  total_score numeric(5,2),
  added_to_portfolio boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (challenge_id, user_id)
);

create table if not exists public.challenge_assessments (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  submission_id uuid not null references public.challenge_submissions(id) on delete cascade,
  judge_id uuid not null references public.profiles(id) on delete cascade,
  scores jsonb not null default '{}'::jsonb,
  weighted_total numeric(5,2) not null default 0,
  feedback text not null default '',
  created_at timestamptz not null default now(),
  unique (submission_id, judge_id)
);

create table if not exists public.challenge_certificates (
  id uuid primary key default gen_random_uuid(),
  certificate_code text unique not null,
  challenge_id uuid not null references public.challenges(id) on delete cascade,
  submission_id uuid references public.challenge_submissions(id) on delete set null,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  recipient_name text not null,
  challenge_title text not null,
  achievement text not null default 'Challenge Finisher',
  awarded_by text not null default 'LusoLanga',
  issued_at timestamptz not null default now(),
  is_public_on_profile boolean not null default false
);

-- ---------------------------------------------------------------------------
-- 3. PROBLEM-TO-SOLUTION
-- ---------------------------------------------------------------------------
create table if not exists public.problem_requests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (length(trim(title)) between 4 and 180),
  description text not null,
  category text not null,
  required_skills text[] not null default '{}',
  location text not null default 'Malawi',
  exact_address text not null default '',
  show_contact_public boolean not null default false,
  preferred_contact text not null default 'LusoLanga Messages',
  work_mode text not null default 'on_site' check (work_mode in ('on_site','remote','hybrid')),
  budget_min numeric(12,2),
  budget_max numeric(12,2),
  currency text not null default 'MWK',
  preferred_date date,
  urgency text not null default 'normal' check (urgency in ('low','normal','urgent')),
  photo_path text not null default '',
  notes text not null default '',
  status text not null default 'open' check (status in (
    'draft','open','receiving_responses','reviewing_responses','provider_selected',
    'work_agreed','in_progress','completed','cancelled','closed'
  )),
  selected_response_id uuid,
  selected_provider_id uuid references public.profiles(id) on delete set null,
  workroom_deal_id uuid references public.workroom_deals(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists problem_requests_status_idx on public.problem_requests(status, created_at desc);

create table if not exists public.problem_responses (
  id uuid primary key default gen_random_uuid(),
  problem_id uuid not null references public.problem_requests(id) on delete cascade,
  provider_id uuid not null references public.profiles(id) on delete cascade,
  solution text not null,
  proposed_price numeric(12,2),
  currency text not null default 'MWK',
  estimated_duration text not null default '',
  availability text not null default '',
  requires_inspection boolean not null default false,
  portfolio_note text not null default '',
  status text not null default 'submitted' check (status in ('submitted','shortlisted','selected','declined','withdrawn')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (problem_id, provider_id)
);

-- ---------------------------------------------------------------------------
-- 4. RLS POLICIES (STRICT PARTICIPANT / OWNER / JUDGE / ADMIN ISOLATION)
-- ---------------------------------------------------------------------------
alter table public.workroom_deals enable row level security;
alter table public.workroom_deal_revisions enable row level security;
alter table public.workroom_quotations enable row level security;
alter table public.workroom_tasks enable row level security;
alter table public.workroom_evidence enable row level security;
alter table public.workroom_timeline enable row level security;
alter table public.challenge_categories enable row level security;
alter table public.challenges enable row level security;
alter table public.challenge_judges enable row level security;
alter table public.challenge_submissions enable row level security;
alter table public.challenge_assessments enable row level security;
alter table public.challenge_certificates enable row level security;
alter table public.problem_requests enable row level security;
alter table public.problem_responses enable row level security;

-- Workroom policies
drop policy if exists wr_deals_read on public.workroom_deals;
create policy wr_deals_read on public.workroom_deals for select to authenticated
  using (auth.uid() in (client_id, provider_id) or public.is_admin()
    or (status = 'completed' and (published_by_client or published_by_provider)));
drop policy if exists wr_deals_insert on public.workroom_deals;
create policy wr_deals_insert on public.workroom_deals for insert to authenticated
  with check (auth.uid() in (client_id, provider_id) and client_id <> provider_id);
drop policy if exists wr_deals_update on public.workroom_deals;
create policy wr_deals_update on public.workroom_deals for update to authenticated
  using (auth.uid() in (client_id, provider_id) or public.is_admin())
  with check (auth.uid() in (client_id, provider_id) or public.is_admin());

drop policy if exists wr_rev_party on public.workroom_deal_revisions;
create policy wr_rev_party on public.workroom_deal_revisions for all to authenticated
  using (exists (select 1 from public.workroom_deals d where d.id = deal_id and auth.uid() in (d.client_id, d.provider_id)))
  with check (auth.uid() = author_id and exists (select 1 from public.workroom_deals d where d.id = deal_id and auth.uid() in (d.client_id, d.provider_id)));

drop policy if exists wr_quotes_party on public.workroom_quotations;
create policy wr_quotes_party on public.workroom_quotations for all to authenticated
  using (auth.uid() in (client_id, provider_id) or public.is_admin())
  with check (auth.uid() in (client_id, provider_id) or public.is_admin());

drop policy if exists wr_tasks_party on public.workroom_tasks;
create policy wr_tasks_party on public.workroom_tasks for all to authenticated
  using (exists (select 1 from public.workroom_deals d where d.id = deal_id and auth.uid() in (d.client_id, d.provider_id)))
  with check (exists (select 1 from public.workroom_deals d where d.id = deal_id and auth.uid() in (d.client_id, d.provider_id)));

drop policy if exists wr_ev_read on public.workroom_evidence;
create policy wr_ev_read on public.workroom_evidence for select to authenticated
  using (is_public_history or exists (select 1 from public.workroom_deals d where d.id = deal_id and auth.uid() in (d.client_id, d.provider_id)) or public.is_admin());
drop policy if exists wr_ev_insert on public.workroom_evidence;
create policy wr_ev_insert on public.workroom_evidence for insert to authenticated
  with check (auth.uid() = uploaded_by and exists (select 1 from public.workroom_deals d where d.id = deal_id and auth.uid() in (d.client_id, d.provider_id)));

drop policy if exists wr_tl_read on public.workroom_timeline;
create policy wr_tl_read on public.workroom_timeline for select to authenticated
  using (exists (select 1 from public.workroom_deals d where d.id = deal_id and auth.uid() in (d.client_id, d.provider_id)) or public.is_admin());

-- Challenges policies
drop policy if exists ch_cat_read on public.challenge_categories;
create policy ch_cat_read on public.challenge_categories for select using (true);
drop policy if exists ch_cat_admin on public.challenge_categories;
create policy ch_cat_admin on public.challenge_categories for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists ch_read on public.challenges;
create policy ch_read on public.challenges for select using (status <> 'draft' or organiser_id = auth.uid() or public.is_admin());
drop policy if exists ch_manage on public.challenges;
create policy ch_manage on public.challenges for all to authenticated
  using (public.is_admin() or organiser_id = auth.uid())
  with check (public.is_admin() or organiser_id = auth.uid());

drop policy if exists ch_sub_read on public.challenge_submissions;
create policy ch_sub_read on public.challenge_submissions for select to authenticated
  using (
    user_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.challenges c where c.id = challenge_id and c.results_published)
    or exists (select 1 from public.challenge_judges j where j.challenge_id = challenge_submissions.challenge_id and j.judge_id = auth.uid())
  );
drop policy if exists ch_sub_insert on public.challenge_submissions;
create policy ch_sub_insert on public.challenge_submissions for insert to authenticated
  with check (auth.uid() = user_id);
drop policy if exists ch_sub_update on public.challenge_submissions;
create policy ch_sub_update on public.challenge_submissions for update to authenticated
  using (auth.uid() = user_id or public.is_admin()) with check (auth.uid() = user_id or public.is_admin());

drop policy if exists ch_assess_read on public.challenge_assessments;
create policy ch_assess_read on public.challenge_assessments for select to authenticated
  using (judge_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.challenge_submissions s where s.id = submission_id and s.user_id = auth.uid()));
drop policy if exists ch_assess_insert on public.challenge_assessments;
create policy ch_assess_insert on public.challenge_assessments for insert to authenticated
  with check (
    auth.uid() = judge_id
    and not exists (select 1 from public.challenge_submissions s where s.id = submission_id and s.user_id = auth.uid())
    and (public.is_admin() or exists (select 1 from public.challenge_judges j where j.challenge_id = challenge_assessments.challenge_id and j.judge_id = auth.uid()))
  );

drop policy if exists ch_cert_read on public.challenge_certificates;
create policy ch_cert_read on public.challenge_certificates for select using (true);
drop policy if exists ch_cert_admin on public.challenge_certificates;
create policy ch_cert_admin on public.challenge_certificates for insert to authenticated with check (public.is_admin());

-- Problem-to-Solution policies
drop policy if exists pr_read on public.problem_requests;
create policy pr_read on public.problem_requests for select using (status <> 'draft' or owner_id = auth.uid() or public.is_admin());
drop policy if exists pr_insert on public.problem_requests;
create policy pr_insert on public.problem_requests for insert to authenticated with check (auth.uid() = owner_id);
drop policy if exists pr_update on public.problem_requests;
create policy pr_update on public.problem_requests for update to authenticated
  using (auth.uid() = owner_id or public.is_admin()) with check (auth.uid() = owner_id or public.is_admin());

drop policy if exists pr_resp_read on public.problem_responses;
create policy pr_resp_read on public.problem_responses for select to authenticated
  using (provider_id = auth.uid() or public.is_admin()
    or exists (select 1 from public.problem_requests r where r.id = problem_id and r.owner_id = auth.uid()));
drop policy if exists pr_resp_insert on public.problem_responses;
create policy pr_resp_insert on public.problem_responses for insert to authenticated
  with check (auth.uid() = provider_id and exists (select 1 from public.problem_requests r where r.id = problem_id and r.owner_id <> auth.uid()));
drop policy if exists pr_resp_update on public.problem_responses;
create policy pr_resp_update on public.problem_responses for update to authenticated
  using (provider_id = auth.uid() or exists (select 1 from public.problem_requests r where r.id = problem_id and r.owner_id = auth.uid()));

-- ---------------------------------------------------------------------------
-- 5. STORAGE BUCKETS & REALTIME
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('workroom-evidence', 'workroom-evidence', false, 20971520, array['image/jpeg','image/png','image/webp','video/mp4','application/pdf']),
  ('challenge-submissions', 'challenge-submissions', false, 20971520, array['image/jpeg','image/png','image/webp','video/mp4','application/pdf']),
  ('problem-media', 'problem-media', false, 15728640, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

do $$
declare
  v_tbl text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach v_tbl in array array[
      'workroom_deals','workroom_quotations','workroom_tasks','workroom_evidence',
      'challenges','challenge_submissions','problem_requests','problem_responses'
    ] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_tbl
      ) then
        execute format('alter publication supabase_realtime add table public.%I', v_tbl);
      end if;
    end loop;
  end if;
end $$;

grant select, insert, update, delete on
  public.workroom_deals, public.workroom_deal_revisions, public.workroom_quotations,
  public.workroom_tasks, public.workroom_evidence, public.workroom_timeline,
  public.challenge_categories, public.challenges, public.challenge_judges,
  public.challenge_submissions, public.challenge_assessments, public.challenge_certificates,
  public.problem_requests, public.problem_responses
to authenticated;


