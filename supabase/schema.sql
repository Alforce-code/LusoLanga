-- Core schema. Run BEFORE the private messaging migration. Safe to re-run.
create extension if not exists pgcrypto;

create table if not exists public.profiles (id uuid primary key references auth.users(id) on delete cascade);
alter table public.profiles
  add column if not exists full_name text not null default 'Member',
  add column if not exists handle text,
  add column if not exists role text not null default 'talent',
  add column if not exists category text not null default 'General',
  add column if not exists headline text not null default '',
  add column if not exists bio text not null default '',
  add column if not exists location text not null default 'Malawi',
  add column if not exists phone text not null default '',
  add column if not exists whatsapp text not null default '',
  add column if not exists availability text not null default 'Open to Work',
  add column if not exists avatar_url text not null default '',
  add column if not exists skills text[] not null default '{}',
  add column if not exists services jsonb not null default '[]',
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.posts (id uuid primary key default gen_random_uuid());
alter table public.posts
  add column if not exists author_id uuid references auth.users(id) on delete cascade,
  add column if not exists post_type text not null default 'work',
  add column if not exists category text not null default 'General',
  add column if not exists title text not null default '',
  add column if not exists body text not null default '',
  add column if not exists tags text[] not null default '{}',
  add column if not exists location text not null default '',
  add column if not exists contact text not null default '',
  add column if not exists media_url text not null default '',
  add column if not exists media_kind text not null default '',
  add column if not exists poll jsonb,
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.comments (id uuid primary key default gen_random_uuid());
alter table public.comments
  add column if not exists post_id uuid references public.posts(id) on delete cascade,
  add column if not exists author_id uuid references auth.users(id) on delete cascade,
  add column if not exists parent_id uuid references public.comments(id) on delete cascade,
  add column if not exists body text not null default '',
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  reaction_type text not null,
  primary key (post_id, user_id));
create unique index if not exists reactions_post_user_idx on public.reactions(post_id, user_id);

create table if not exists public.comment_likes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  primary key (comment_id, user_id));

create table if not exists public.poll_votes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  option_index int not null check (option_index between 0 and 3),
  primary key (post_id, user_id));

create table if not exists public.messages (id uuid primary key default gen_random_uuid());
alter table public.messages add column if not exists created_at timestamptz not null default now();

-- Profile is created automatically at signup
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_name text := coalesce(nullif(btrim(m->>'name'), ''), split_part(coalesce(new.email, 'member'), '@', 1));
begin
  insert into public.profiles (id, full_name, handle, role, category, headline, location, phone, whatsapp, skills)
  values (new.id, v_name,
    lower(regexp_replace(v_name, '[^a-zA-Z0-9]', '', 'g')) || '_' || substr(new.id::text, 1, 6),
    coalesce(nullif(m->>'role', ''), 'talent'),
    coalesce(nullif(m->>'category', ''), 'General'),
    coalesce(m->>'headline', ''),
    coalesce(nullif(m->>'location', ''), 'Malawi'),
    coalesce(m->>'phone', ''),
    regexp_replace(coalesce(m->>'phone', ''), '[^+0-9]', '', 'g'),
    array[coalesce(nullif(m->>'category', ''), 'General')])
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill accounts that signed up before the trigger existed
insert into public.profiles (id, full_name, handle)
select u.id, coalesce(nullif(u.raw_user_meta_data->>'name', ''), split_part(coalesce(u.email, 'member'), '@', 1)),
       'member_' || substr(u.id::text, 1, 8)
from auth.users u on conflict (id) do nothing;

-- Row level security: signed-in users read; you write only your own rows
do $$
declare t text; r record;
begin
  foreach t in array array['profiles','posts','comments','reactions','comment_likes','poll_votes'] loop
    execute format('alter table public.%I enable row level security', t);
    for r in select policyname from pg_policies where schemaname = 'public' and tablename = t loop
      execute format('drop policy %I on public.%I', r.policyname, t);
    end loop;
    execute format('create policy "read" on public.%I for select to authenticated using (true)', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  foreach t in array array['reactions','comment_likes','poll_votes'] loop
    execute format('create policy "own" on public.%I for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
  foreach t in array array['posts','comments'] loop
    execute format('create policy "own" on public.%I for all to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid())', t);
  end loop;
end $$;
create policy "update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
grant select on public.messages to authenticated;

-- Public bucket for post media and avatars: users write only inside their own folder
insert into storage.buckets (id, name, public) values ('media', 'media', true)
on conflict (id) do update set public = true;
drop policy if exists "media upload own" on storage.objects;
create policy "media upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- Realtime
do $$
declare t text;
begin
  foreach t in array array['posts','comments','reactions','comment_likes','poll_votes'] loop
    if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

create extension if not exists pgcrypto;

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_participants (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  primary key (conversation_id, user_id)
);

create index if not exists conversation_participants_user_idx
  on public.conversation_participants(user_id, conversation_id);

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;

do $$
declare r record;
begin
  for r in
    select policyname
    from pg_policies
    where schemaname = 'public' and tablename = 'messages'
  loop
    execute format('drop policy %I on public.messages', r.policyname);
  end loop;
end $$;

alter table public.messages
  add column if not exists conversation_id uuid references public.conversations(id) on delete cascade,
  add column if not exists sender_id uuid references auth.users(id) on delete cascade,
  add column if not exists recipient_id uuid references auth.users(id) on delete cascade,
  add column if not exists body text,
  add column if not exists attachment_type text not null default 'text',
  add column if not exists attachment_url text,
  add column if not exists delivered_at timestamptz,
  add column if not exists read_at timestamptz,
  add column if not exists idempotency_key text;

create unique index if not exists messages_idempotency_unique_idx
  on public.messages(idempotency_key)
  where idempotency_key is not null;
create index if not exists messages_conversation_created_idx
  on public.messages(conversation_id, created_at);
create index if not exists messages_unread_idx
  on public.messages(conversation_id, read_at, sender_id);

create or replace function public.enforce_private_conversation_participants()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (select count(*) from public.conversation_participants
      where conversation_id = new.conversation_id) > 2 then
    raise exception 'Private conversations must have exactly two participants';
  end if;
  return new;
end;
$$;

drop trigger if exists enforce_private_conversation_participants on public.conversation_participants;
create trigger enforce_private_conversation_participants
after insert on public.conversation_participants
for each row execute function public.enforce_private_conversation_participants();

do $$
declare
  r record;
  v_conversation_id uuid;
begin
  for r in
    select distinct sender_id, recipient_id
    from public.messages
    where sender_id is not null
      and recipient_id is not null
      and sender_id <> recipient_id
      and conversation_id is null
  loop
    select c.id into v_conversation_id
    from public.conversations c
    join public.conversation_participants a on a.conversation_id = c.id and a.user_id = r.sender_id
    join public.conversation_participants b on b.conversation_id = c.id and b.user_id = r.recipient_id
    limit 1;

    if v_conversation_id is null then
      insert into public.conversations default values returning id into v_conversation_id;
      insert into public.conversation_participants(conversation_id, user_id)
      values (v_conversation_id, r.sender_id), (v_conversation_id, r.recipient_id)
      on conflict do nothing;
    end if;

    update public.messages
    set conversation_id = v_conversation_id
    where conversation_id is null
      and ((sender_id = r.sender_id and recipient_id = r.recipient_id)
        or (sender_id = r.recipient_id and recipient_id = r.sender_id));
  end loop;
end $$;

create or replace function public.is_conversation_participant(p_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.conversation_participants cp
    where cp.conversation_id = p_conversation_id
      and cp.user_id = auth.uid()
  );
$$;

create or replace function public.get_or_create_private_conversation(p_recipient_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_me uuid := auth.uid();
  v_conversation_id uuid;
begin
  if v_me is null then
    raise exception 'Authentication required';
  end if;
  if p_recipient_id is null or p_recipient_id = v_me then
    raise exception 'Invalid recipient';
  end if;
  if not exists (select 1 from auth.users u where u.id = p_recipient_id) then
    raise exception 'Recipient not found';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(least(v_me, p_recipient_id)::text || greatest(v_me, p_recipient_id)::text, 0));

  select cp1.conversation_id into v_conversation_id
  from public.conversation_participants cp1
  join public.conversation_participants cp2
    on cp1.conversation_id = cp2.conversation_id
   and cp2.user_id = p_recipient_id
  join public.conversations c on c.id = cp1.conversation_id
  where cp1.user_id = v_me
  limit 1;

  if v_conversation_id is null then
    insert into public.conversations default values
    returning id into v_conversation_id;

    insert into public.conversation_participants(conversation_id, user_id)
    values (v_conversation_id, v_me), (v_conversation_id, p_recipient_id);
  end if;

  return v_conversation_id;
end;
$$;

create or replace function public.send_private_message(
  p_conversation_id uuid,
  p_body text,
  p_attachment_type text default 'text',
  p_attachment_url text default null,
  p_idempotency_key text default null
)
returns public.messages
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_me uuid := auth.uid();
  v_message public.messages;
begin
  if v_me is null then
    raise exception 'Authentication required';
  end if;
  if p_body is null or btrim(p_body) = '' then
    raise exception 'Message cannot be empty';
  end if;
  if char_length(p_body) > 5000 then
    raise exception 'Message is too long';
  end if;
  if not public.is_conversation_participant(p_conversation_id) then
    raise exception 'Conversation access denied';
  end if;
  if p_attachment_url is not null
     and p_attachment_url not like p_conversation_id::text || '/' || v_me::text || '/%' then
    raise exception 'Invalid attachment';
  end if;
  if p_idempotency_key is not null then
    select m.* into v_message
    from public.messages m
    where m.idempotency_key = p_idempotency_key
      and m.sender_id = v_me and m.conversation_id = p_conversation_id;
    if found then
      return v_message;
    end if;
  end if;

  insert into public.messages(
    conversation_id, sender_id, recipient_id, body,
    attachment_type, attachment_url, idempotency_key, delivered_at
  )
  select
    p_conversation_id, v_me,
    other.user_id, btrim(p_body),
    coalesce(nullif(p_attachment_type, ''), 'text'),
    p_attachment_url, p_idempotency_key, now()
  from public.conversation_participants other
  where other.conversation_id = p_conversation_id
    and other.user_id <> v_me
  limit 1
  returning * into v_message;

  if v_message.id is null then
    raise exception 'Recipient not found';
  end if;

  update public.conversations
  set updated_at = now()
  where id = p_conversation_id;

  return v_message;
end;
$$;

create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_me uuid := auth.uid();
  v_count integer;
begin
  if v_me is null or not public.is_conversation_participant(p_conversation_id) then
    raise exception 'Conversation access denied';
  end if;

  update public.messages
  set read_at = coalesce(read_at, now())
  where conversation_id = p_conversation_id
    and sender_id <> v_me
    and read_at is null;

  get diagnostics v_count = row_count;

  update public.conversation_participants
  set last_read_at = now()
  where conversation_id = p_conversation_id
    and user_id = v_me;

  return v_count;
end;
$$;

create or replace function public.get_my_conversations()
returns table(
  conversation_id uuid,
  participant_id uuid,
  last_message_at timestamptz,
  unread_count bigint
)
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    c.id,
    other.user_id,
    max(m.created_at),
    count(m.id) filter (
      where m.sender_id <> auth.uid() and m.read_at is null
    )
  from public.conversations c
  join public.conversation_participants mine
    on mine.conversation_id = c.id and mine.user_id = auth.uid()
  join public.conversation_participants other
    on other.conversation_id = c.id and other.user_id <> auth.uid()
  left join public.messages m on m.conversation_id = c.id
  group by c.id, other.user_id
  order by max(m.created_at) desc nulls last;
$$;

drop policy if exists "participants read conversations" on public.conversations;
create policy "participants read conversations"
on public.conversations for select
to authenticated
using (public.is_conversation_participant(id));

drop policy if exists "participants read participants" on public.conversation_participants;
create policy "participants read participants"
on public.conversation_participants for select
to authenticated
using (public.is_conversation_participant(conversation_id));

drop policy if exists "participants read messages" on public.messages;
create policy "participants read messages"
on public.messages for select
to authenticated
using (public.is_conversation_participant(conversation_id));

-- No direct writes: sending and read receipts go through the functions above
drop policy if exists "participants insert messages" on public.messages;
drop policy if exists "participants update message receipts" on public.messages;

-- Private bucket for voice notes, path: <conversation id>/<sender id>/<file>
insert into storage.buckets (id, name, public) values ('voice', 'voice', false)
on conflict (id) do update set public = false;
drop policy if exists "voice read participants" on storage.objects;
create policy "voice read participants" on storage.objects for select to authenticated
  using (bucket_id = 'voice' and public.is_conversation_participant(((storage.foldername(name))[1])::uuid));
drop policy if exists "voice upload participants" on storage.objects;
create policy "voice upload participants" on storage.objects for insert to authenticated
  with check (bucket_id = 'voice' and (storage.foldername(name))[2] = auth.uid()::text
    and public.is_conversation_participant(((storage.foldername(name))[1])::uuid));

revoke all on function public.get_or_create_private_conversation(uuid) from public, anon;
revoke all on function public.send_private_message(uuid, text, text, text, text) from public, anon;
revoke all on function public.mark_conversation_read(uuid) from public, anon;
revoke all on function public.get_my_conversations() from public, anon;
grant execute on function public.get_or_create_private_conversation(uuid) to authenticated;
grant execute on function public.send_private_message(uuid, text, text, text, text) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.get_my_conversations() to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'conversation_participants'
  ) then
    alter publication supabase_realtime add table public.conversation_participants;
  end if;
end $$;

-- ==========================================================================
-- LusoLanga - Full Platform Migration (Phases 1-4)
-- Re-runnable / idempotent. Preserves existing data.
-- Run AFTER 20270101103000_core.sql and 20270101103100_private_messaging.sql
-- (or paste supabase/RUN_IN_SQL_EDITOR.sql which includes everything).
-- ==========================================================================

create extension if not exists pgcrypto;

-- --------------------------------------------------------------------------
-- 1. PROFILES: admin flag, verification, presence privacy, notification prefs
-- --------------------------------------------------------------------------
alter table public.profiles
  add column if not exists is_admin boolean not null default false,
  add column if not exists verified boolean not null default false,
  add column if not exists show_online_status boolean not null default true,
  add column if not exists last_seen_at timestamptz,
  add column if not exists notif_prefs jsonb not null default '{"messages":true,"jobs":true,"social":true,"bookings":true,"browser":false}'::jsonb,
  add column if not exists updated_at timestamptz not null default now();

create unique index if not exists profiles_handle_unique_idx
  on public.profiles (lower(handle))
  where handle is not null and btrim(handle) <> '';

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.is_admin = true
  );
$$;

-- Prevent regular users from self-promoting is_admin or self-verifying
create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.is_admin := old.is_admin;
    new.verified := old.verified;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists protect_profile_privileged_fields on public.profiles;
create trigger protect_profile_privileged_fields
before update on public.profiles
for each row execute function public.protect_profile_privileged_fields();

-- Helper: safe UUID check for storage policies
create or replace function public.try_uuid(p_text text)
returns uuid
language plpgsql
immutable
as $$
begin
  if p_text is null or p_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return p_text::uuid;
end;
$$;

-- --------------------------------------------------------------------------
-- 2. POSTS & COMMENTS: before/after, reshare, edit timestamp, idempotency
-- --------------------------------------------------------------------------
alter table public.posts
  add column if not exists media_url_after text not null default '',
  add column if not exists shared_post_id uuid references public.posts(id) on delete set null,
  add column if not exists idempotency_key text,
  add column if not exists updated_at timestamptz;

create unique index if not exists posts_idempotency_unique_idx
  on public.posts(author_id, idempotency_key)
  where idempotency_key is not null;
create index if not exists posts_created_at_idx on public.posts(created_at desc);
create index if not exists posts_author_idx on public.posts(author_id, created_at desc);
create index if not exists posts_category_idx on public.posts(category, created_at desc);

alter table public.comments
  add column if not exists updated_at timestamptz;
create index if not exists comments_post_created_idx on public.comments(post_id, created_at);

-- Allow admins to delete reported posts/comments as well
drop policy if exists "admin delete posts" on public.posts;
create policy "admin delete posts" on public.posts for delete to authenticated
  using (public.is_admin());

drop policy if exists "admin delete comments" on public.comments;
create policy "admin delete comments" on public.comments for delete to authenticated
  using (public.is_admin());

-- Tighten profile update & read policies explicitly
alter table public.profiles enable row level security;
drop policy if exists "read" on public.profiles;
create policy "read" on public.profiles for select to authenticated using (true);
drop policy if exists "insert own" on public.profiles;
create policy "insert own" on public.profiles for insert to authenticated with check (id = auth.uid() and is_admin = false and verified = false);
drop policy if exists "update own" on public.profiles;
create policy "update own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- --------------------------------------------------------------------------
-- 3. SOCIAL GRAPH: FOLLOWS & CONNECTIONS
-- --------------------------------------------------------------------------
create table if not exists public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  following_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists follows_following_idx on public.follows(following_id);

alter table public.follows enable row level security;
drop policy if exists "follows read" on public.follows;
create policy "follows read" on public.follows for select to authenticated using (true);
drop policy if exists "follows insert own" on public.follows;
create policy "follows insert own" on public.follows for insert to authenticated with check (follower_id = auth.uid());
drop policy if exists "follows delete own" on public.follows;
create policy "follows delete own" on public.follows for delete to authenticated using (follower_id = auth.uid());
grant select, insert, delete on public.follows to authenticated;

create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references auth.users(id) on delete cascade,
  user_b uuid not null references auth.users(id) on delete cascade,
  requester_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (user_a <> user_b),
  check (requester_id = user_a or requester_id = user_b)
);

create unique index if not exists connections_pair_unique_idx
  on public.connections (least(user_a, user_b), greatest(user_a, user_b));
create index if not exists connections_user_a_idx on public.connections(user_a, status);
create index if not exists connections_user_b_idx on public.connections(user_b, status);

alter table public.connections enable row level security;
drop policy if exists "connections read" on public.connections;
create policy "connections read" on public.connections for select to authenticated
  using (status = 'accepted' or user_a = auth.uid() or user_b = auth.uid());
drop policy if exists "connections insert" on public.connections;
create policy "connections insert" on public.connections for insert to authenticated
  with check (requester_id = auth.uid() and (user_a = auth.uid() or user_b = auth.uid()) and status = 'pending');
drop policy if exists "connections update" on public.connections;
create policy "connections update" on public.connections for update to authenticated
  using ((user_a = auth.uid() or user_b = auth.uid()) and requester_id <> auth.uid())
  with check (status in ('accepted', 'declined'));
drop policy if exists "connections delete" on public.connections;
create policy "connections delete" on public.connections for delete to authenticated
  using (user_a = auth.uid() or user_b = auth.uid());
grant select, insert, update, delete on public.connections to authenticated;

-- --------------------------------------------------------------------------
-- 4. SAVED POSTS, SAVED OPPORTUNITIES & ENDORSEMENTS
-- --------------------------------------------------------------------------
create table if not exists public.saved_posts (
  user_id uuid not null references auth.users(id) on delete cascade,
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

alter table public.saved_posts enable row level security;
drop policy if exists "saved posts own" on public.saved_posts;
create policy "saved posts own" on public.saved_posts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.saved_posts to authenticated;

create table if not exists public.endorsements (
  id uuid primary key default gen_random_uuid(),
  target_user_id uuid not null references auth.users(id) on delete cascade,
  endorser_id uuid not null references auth.users(id) on delete cascade,
  skill text not null,
  created_at timestamptz not null default now(),
  check (target_user_id <> endorser_id),
  unique (target_user_id, endorser_id, skill)
);

create index if not exists endorsements_target_idx on public.endorsements(target_user_id);

alter table public.endorsements enable row level security;
drop policy if exists "endorsements read" on public.endorsements;
create policy "endorsements read" on public.endorsements for select to authenticated using (true);
drop policy if exists "endorsements insert own" on public.endorsements;
create policy "endorsements insert own" on public.endorsements for insert to authenticated
  with check (endorser_id = auth.uid() and target_user_id <> auth.uid());
drop policy if exists "endorsements delete own" on public.endorsements;
create policy "endorsements delete own" on public.endorsements for delete to authenticated
  using (endorser_id = auth.uid());
grant select, insert, delete on public.endorsements to authenticated;

-- --------------------------------------------------------------------------
-- 5. OPPORTUNITIES & APPLICATIONS
-- --------------------------------------------------------------------------
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  poster_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  opp_type text not null default 'Paid Gig',
  category text not null default 'General',
  budget text not null default 'Negotiable',
  location text not null default 'Remote',
  deadline text not null default 'Open',
  skills text[] not null default '{}',
  description text not null default '',
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists opportunities_created_idx on public.opportunities(created_at desc);

alter table public.opportunities enable row level security;
drop policy if exists "opportunities read" on public.opportunities;
create policy "opportunities read" on public.opportunities for select to authenticated using (true);
drop policy if exists "opportunities own insert" on public.opportunities;
create policy "opportunities own insert" on public.opportunities for insert to authenticated with check (poster_id = auth.uid());
drop policy if exists "opportunities own update" on public.opportunities;
create policy "opportunities own update" on public.opportunities for update to authenticated using (poster_id = auth.uid()) with check (poster_id = auth.uid());
drop policy if exists "opportunities own delete" on public.opportunities;
create policy "opportunities own delete" on public.opportunities for delete to authenticated using (poster_id = auth.uid() or public.is_admin());
grant select, insert, update, delete on public.opportunities to authenticated;

create table if not exists public.saved_opportunities (
  user_id uuid not null references auth.users(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

alter table public.saved_opportunities enable row level security;
drop policy if exists "saved opps own" on public.saved_opportunities;
create policy "saved opps own" on public.saved_opportunities for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, delete on public.saved_opportunities to authenticated;

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  applicant_id uuid not null references auth.users(id) on delete cascade,
  note text not null default '',
  status text not null default 'Applied' check (status in ('Applied', 'Shortlisted', 'Interview', 'Hired', 'Declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (opportunity_id, applicant_id)
);

create index if not exists applications_opp_idx on public.applications(opportunity_id);
create index if not exists applications_applicant_idx on public.applications(applicant_id);

create or replace function public.is_opportunity_poster(p_opp_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from public.opportunities o
    where o.id = p_opp_id and o.poster_id = auth.uid()
  );
$$;

alter table public.applications enable row level security;
drop policy if exists "applications read" on public.applications;
create policy "applications read" on public.applications for select to authenticated
  using (applicant_id = auth.uid() or public.is_opportunity_poster(opportunity_id) or public.is_admin());
drop policy if exists "applications insert" on public.applications;
create policy "applications insert" on public.applications for insert to authenticated
  with check (applicant_id = auth.uid() and not public.is_opportunity_poster(opportunity_id) and status = 'Applied');
drop policy if exists "applications update" on public.applications;
create policy "applications update" on public.applications for update to authenticated
  using (public.is_opportunity_poster(opportunity_id) or (applicant_id = auth.uid() and status = 'Applied'))
  with check (public.is_opportunity_poster(opportunity_id) or (applicant_id = auth.uid() and status = 'Applied'));
drop policy if exists "applications delete" on public.applications;
create policy "applications delete" on public.applications for delete to authenticated
  using (applicant_id = auth.uid());
grant select, insert, update, delete on public.applications to authenticated;

-- Public applicant count without leaking private applicant rows
create or replace function public.get_opportunity_applicant_counts()
returns table(opportunity_id uuid, applicant_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  select a.opportunity_id, count(*)
  from public.applications a
  group by a.opportunity_id;
$$;
revoke all on function public.get_opportunity_applicant_counts() from public, anon;
grant execute on function public.get_opportunity_applicant_counts() to authenticated;

-- --------------------------------------------------------------------------
-- 6. BOOKINGS & REVIEWS (reviews gated to completed bookings)
-- --------------------------------------------------------------------------
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references auth.users(id) on delete cascade,
  client_id uuid not null references auth.users(id) on delete cascade,
  service_title text not null,
  amount_label text not null default 'Request Quote',
  preferred_date text not null default '',
  scope_note text not null default '',
  status text not null default 'Requested' check (status in ('Requested', 'Accepted', 'In Progress', 'Completed', 'Declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (provider_id <> client_id)
);

create index if not exists bookings_client_idx on public.bookings(client_id, created_at desc);
create index if not exists bookings_provider_idx on public.bookings(provider_id, created_at desc);

alter table public.bookings enable row level security;
drop policy if exists "bookings read" on public.bookings;
create policy "bookings read" on public.bookings for select to authenticated
  using (client_id = auth.uid() or provider_id = auth.uid() or public.is_admin());
drop policy if exists "bookings insert" on public.bookings;
create policy "bookings insert" on public.bookings for insert to authenticated
  with check (client_id = auth.uid() and provider_id <> auth.uid() and status = 'Requested');
drop policy if exists "bookings update" on public.bookings;
create policy "bookings update" on public.bookings for update to authenticated
  using (client_id = auth.uid() or provider_id = auth.uid())
  with check (client_id = auth.uid() or provider_id = auth.uid());
grant select, insert, update on public.bookings to authenticated;

create or replace function public.enforce_booking_transitions()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if new.client_id <> old.client_id or new.provider_id <> old.provider_id then
    raise exception 'Cannot change booking participants';
  end if;
  if new.status <> old.status then
    if old.status = 'Requested' and new.status in ('Accepted', 'Declined') and auth.uid() = old.provider_id then
      null;
    elsif old.status = 'Accepted' and new.status = 'In Progress' and auth.uid() = old.provider_id then
      null;
    elsif old.status = 'In Progress' and new.status = 'Completed' and (auth.uid() = old.provider_id or auth.uid() = old.client_id) then
      null;
    elsif old.status = 'Requested' and new.status = 'Declined' and auth.uid() = old.client_id then
      null;
    else
      raise exception 'Invalid booking status transition from % to %', old.status, new.status;
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists enforce_booking_transitions on public.bookings;
create trigger enforce_booking_transitions
before update on public.bookings
for each row execute function public.enforce_booking_transitions();

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  reviewee_id uuid not null references auth.users(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  rating int not null check (rating between 1 and 5),
  comment text not null default '',
  created_at timestamptz not null default now(),
  check (reviewee_id <> reviewer_id)
);

create unique index if not exists reviews_booking_reviewer_idx
  on public.reviews(booking_id, reviewer_id)
  where booking_id is not null;
create index if not exists reviews_reviewee_idx on public.reviews(reviewee_id, created_at desc);

alter table public.reviews enable row level security;
drop policy if exists "reviews read" on public.reviews;
create policy "reviews read" on public.reviews for select to authenticated using (true);
drop policy if exists "reviews insert completed" on public.reviews;
create policy "reviews insert completed" on public.reviews for insert to authenticated
  with check (
    reviewer_id = auth.uid()
    and reviewee_id <> auth.uid()
    and booking_id is not null
    and exists (
      select 1 from public.bookings b
      where b.id = booking_id
        and b.status = 'Completed'
        and b.client_id = auth.uid()
        and b.provider_id = reviewee_id
    )
  );
drop policy if exists "reviews update own" on public.reviews;
create policy "reviews update own" on public.reviews for update to authenticated
  using (reviewer_id = auth.uid()) with check (reviewer_id = auth.uid());
drop policy if exists "reviews delete own" on public.reviews;
create policy "reviews delete own" on public.reviews for delete to authenticated
  using (reviewer_id = auth.uid() or public.is_admin());
grant select, insert, update, delete on public.reviews to authenticated;

-- --------------------------------------------------------------------------
-- 7. LESSONS, ENROLLMENTS & Q&A
-- --------------------------------------------------------------------------
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  category text not null default 'General',
  level text not null default 'All Levels',
  price text not null default 'Free',
  is_free boolean not null default true,
  format text not null default 'Online',
  duration text not null default '',
  summary text not null default '',
  cover_url text not null default '',
  whatsapp text not null default '',
  contact_note text not null default '',
  modules jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lessons_created_idx on public.lessons(created_at desc);

alter table public.lessons enable row level security;
drop policy if exists "lessons read" on public.lessons;
create policy "lessons read" on public.lessons for select to authenticated using (true);
drop policy if exists "lessons insert own" on public.lessons;
create policy "lessons insert own" on public.lessons for insert to authenticated with check (instructor_id = auth.uid());
drop policy if exists "lessons update own" on public.lessons;
create policy "lessons update own" on public.lessons for update to authenticated using (instructor_id = auth.uid()) with check (instructor_id = auth.uid());
drop policy if exists "lessons delete own" on public.lessons;
create policy "lessons delete own" on public.lessons for delete to authenticated using (instructor_id = auth.uid() or public.is_admin());
grant select, insert, update, delete on public.lessons to authenticated;

create table if not exists public.lesson_enrollments (
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  completed_modules int[] not null default '{}',
  enrolled_at timestamptz not null default now(),
  primary key (lesson_id, user_id)
);

create or replace function public.is_lesson_instructor(p_lesson_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from public.lessons l
    where l.id = p_lesson_id and l.instructor_id = auth.uid()
  );
$$;

alter table public.lesson_enrollments enable row level security;
drop policy if exists "enrollments read" on public.lesson_enrollments;
create policy "enrollments read" on public.lesson_enrollments for select to authenticated
  using (user_id = auth.uid() or public.is_lesson_instructor(lesson_id) or public.is_admin());
drop policy if exists "enrollments own" on public.lesson_enrollments;
create policy "enrollments own" on public.lesson_enrollments for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.lesson_enrollments to authenticated;

create or replace function public.get_lesson_enrollment_counts()
returns table(lesson_id uuid, enrolled_count bigint)
language sql
stable
security definer
set search_path = public
as $$
  select e.lesson_id, count(*)
  from public.lesson_enrollments e
  group by e.lesson_id;
$$;
revoke all on function public.get_lesson_enrollment_counts() from public, anon;
grant execute on function public.get_lesson_enrollment_counts() to authenticated;

create table if not exists public.lesson_qa (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.lesson_qa enable row level security;
drop policy if exists "lesson_qa read" on public.lesson_qa;
create policy "lesson_qa read" on public.lesson_qa for select to authenticated using (true);
drop policy if exists "lesson_qa insert own" on public.lesson_qa;
create policy "lesson_qa insert own" on public.lesson_qa for insert to authenticated with check (author_id = auth.uid());
drop policy if exists "lesson_qa delete" on public.lesson_qa;
create policy "lesson_qa delete" on public.lesson_qa for delete to authenticated
  using (author_id = auth.uid() or public.is_lesson_instructor(lesson_id) or public.is_admin());
grant select, insert, delete on public.lesson_qa to authenticated;

-- --------------------------------------------------------------------------
-- 8. 24-HOUR WORK STORIES
-- --------------------------------------------------------------------------
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  media_url text not null,
  media_kind text not null default 'image' check (media_kind in ('image', 'video')),
  caption text not null default '',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists stories_expires_idx on public.stories(expires_at desc);

alter table public.stories enable row level security;
drop policy if exists "stories read active" on public.stories;
create policy "stories read active" on public.stories for select to authenticated
  using (expires_at > now() or author_id = auth.uid() or public.is_admin());
drop policy if exists "stories insert own" on public.stories;
create policy "stories insert own" on public.stories for insert to authenticated
  with check (author_id = auth.uid());
drop policy if exists "stories delete own" on public.stories;
create policy "stories delete own" on public.stories for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());
grant select, insert, delete on public.stories to authenticated;

-- --------------------------------------------------------------------------
-- 9. NOTIFICATIONS, REPORTS, VERIFICATION, BLOCKS & PUSH SUBSCRIPTIONS
-- --------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  notif_type text not null,
  title text not null default '',
  body text not null,
  target_id text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_created_idx on public.notifications(user_id, created_at desc);

alter table public.notifications enable row level security;
drop policy if exists "notifications own select" on public.notifications;
create policy "notifications own select" on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists "notifications own update" on public.notifications;
create policy "notifications own update" on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "notifications own delete" on public.notifications;
create policy "notifications own delete" on public.notifications for delete to authenticated using (user_id = auth.uid());
-- Direct inserts blocked; notifications are created by server triggers or safe RPC below
drop policy if exists "notifications insert" on public.notifications;
grant select, update, delete on public.notifications to authenticated;

create or replace function public.notify_user(
  p_user_id uuid,
  p_type text,
  p_title text,
  p_body text,
  p_target_id text default '',
  p_pref_key text default 'social'
)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_prefs jsonb;
begin
  if p_user_id is null or p_user_id = auth.uid() then
    return;
  end if;
  select p.notif_prefs into v_prefs from public.profiles p where p.id = p_user_id;
  if v_prefs is not null and p_pref_key is not null and coalesce((v_prefs->>p_pref_key)::boolean, true) = false then
    return;
  end if;
  insert into public.notifications(user_id, actor_id, notif_type, title, body, target_id)
  values (p_user_id, auth.uid(), p_type, coalesce(p_title, ''), p_body, coalesce(p_target_id, ''));
end;
$$;
revoke all on function public.notify_user(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.notify_user(uuid, text, text, text, text, text) to authenticated;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment', 'user', 'message', 'opportunity', 'lesson')),
  target_id text not null,
  reason text not null,
  details text not null default '',
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null
);

alter table public.reports enable row level security;
drop policy if exists "reports read" on public.reports;
create policy "reports read" on public.reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin());
drop policy if exists "reports insert own" on public.reports;
create policy "reports insert own" on public.reports for insert to authenticated
  with check (reporter_id = auth.uid() and status = 'open');
drop policy if exists "reports admin update" on public.reports;
create policy "reports admin update" on public.reports for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update on public.reports to authenticated;

create table if not exists public.verification_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  note text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'declined')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);

alter table public.verification_requests enable row level security;
drop policy if exists "vr read" on public.verification_requests;
create policy "vr read" on public.verification_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "vr insert own" on public.verification_requests;
create policy "vr insert own" on public.verification_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');
drop policy if exists "vr admin update" on public.verification_requests;
create policy "vr admin update" on public.verification_requests for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
grant select, insert, update on public.verification_requests to authenticated;

create table if not exists public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocks enable row level security;
drop policy if exists "blocks own" on public.blocks;
create policy "blocks own" on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());
grant select, insert, delete on public.blocks to authenticated;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null default '',
  auth text not null default '',
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;
drop policy if exists "push own" on public.push_subscriptions;
create policy "push own" on public.push_subscriptions for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.push_subscriptions to authenticated;

-- --------------------------------------------------------------------------
-- 10. MESSAGING ENHANCEMENTS (Phase 3)
-- --------------------------------------------------------------------------
alter table public.messages
  add column if not exists reply_to_id uuid references public.messages(id) on delete set null,
  add column if not exists attachment_name text,
  add column if not exists attachment_size bigint,
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz;

create index if not exists messages_conversation_created_desc_idx
  on public.messages(conversation_id, created_at desc);

create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

create or replace function public.can_access_message(p_message_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from public.messages m
    join public.conversation_participants cp
      on cp.conversation_id = m.conversation_id and cp.user_id = auth.uid()
    where m.id = p_message_id
  );
$$;

alter table public.message_reactions enable row level security;
drop policy if exists "msg_react read" on public.message_reactions;
create policy "msg_react read" on public.message_reactions for select to authenticated
  using (public.can_access_message(message_id));
drop policy if exists "msg_react own" on public.message_reactions;
create policy "msg_react own" on public.message_reactions for all to authenticated
  using (user_id = auth.uid() and public.can_access_message(message_id))
  with check (user_id = auth.uid() and public.can_access_message(message_id));
grant select, insert, update, delete on public.message_reactions to authenticated;

create or replace function public.is_blocked_pair(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.blocks
    where (blocker_id = p_a and blocked_id = p_b)
       or (blocker_id = p_b and blocked_id = p_a)
  );
$$;

-- Drop old 5-arg signature cleanly if upgrading, then create enhanced version
drop function if exists public.send_private_message(uuid, text, text, text, text);
create or replace function public.send_private_message(
  p_conversation_id uuid,
  p_body text,
  p_attachment_type text default 'text',
  p_attachment_url text default null,
  p_idempotency_key text default null,
  p_reply_to_id uuid default null,
  p_attachment_name text default null,
  p_attachment_size bigint default null
)
returns public.messages
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_me uuid := auth.uid();
  v_other uuid;
  v_type text := coalesce(nullif(btrim(p_attachment_type), ''), 'text');
  v_body text := btrim(coalesce(p_body, ''));
  v_message public.messages;
begin
  if v_me is null then
    raise exception 'Authentication required';
  end if;
  if v_type not in ('text', 'voice', 'image', 'file') then
    raise exception 'Unsupported attachment type';
  end if;
  if v_type = 'text' and v_body = '' then
    raise exception 'Message cannot be empty';
  end if;
  if char_length(v_body) > 5000 then
    raise exception 'Message is too long';
  end if;
  if not public.is_conversation_participant(p_conversation_id) then
    raise exception 'Conversation access denied';
  end if;
  select other.user_id into v_other
  from public.conversation_participants other
  where other.conversation_id = p_conversation_id
    and other.user_id <> v_me
  limit 1;
  if v_other is null then
    raise exception 'Recipient not found';
  end if;
  if public.is_blocked_pair(v_me, v_other) then
    raise exception 'Cannot message this user because one of you has blocked the other';
  end if;
  if p_attachment_url is not null
     and p_attachment_url not like p_conversation_id::text || '/' || v_me::text || '/%' then
    raise exception 'Invalid attachment path';
  end if;
  if p_reply_to_id is not null and not exists (
    select 1 from public.messages rm where rm.id = p_reply_to_id and rm.conversation_id = p_conversation_id
  ) then
    raise exception 'Invalid reply target';
  end if;
  if p_idempotency_key is not null then
    select m.* into v_message
    from public.messages m
    where m.idempotency_key = p_idempotency_key
      and m.sender_id = v_me and m.conversation_id = p_conversation_id;
    if found then
      return v_message;
    end if;
  end if;

  insert into public.messages(
    conversation_id, sender_id, recipient_id, body,
    attachment_type, attachment_url, attachment_name, attachment_size,
    reply_to_id, idempotency_key, delivered_at
  ) values (
    p_conversation_id, v_me, v_other, v_body,
    v_type, p_attachment_url, p_attachment_name, p_attachment_size,
    p_reply_to_id, p_idempotency_key, null
  )
  returning * into v_message;

  update public.conversations set updated_at = now() where id = p_conversation_id;

  -- Notification for recipient (respects preferences)
  perform public.notify_user(
    v_other, 'message', 'New Message',
    case v_type when 'voice' then 'sent you a voice note.'
              when 'image' then 'sent you a photo.'
              when 'file' then 'sent you a file.'
              else left(v_body, 120) end,
    p_conversation_id::text, 'messages'
  );

  return v_message;
end;
$$;

create or replace function public.mark_messages_delivered()
returns integer
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_me uuid := auth.uid();
  v_count integer;
begin
  if v_me is null then return 0; end if;
  update public.messages
  set delivered_at = now()
  where recipient_id = v_me
    and delivered_at is null;
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.edit_private_message(p_message_id uuid, p_body text)
returns public.messages
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_me uuid := auth.uid();
  v_msg public.messages;
begin
  if v_me is null then raise exception 'Authentication required'; end if;
  if btrim(coalesce(p_body, '')) = '' then raise exception 'Message cannot be empty'; end if;
  if char_length(p_body) > 5000 then raise exception 'Message is too long'; end if;
  update public.messages
  set body = btrim(p_body), edited_at = now()
  where id = p_message_id and sender_id = v_me and deleted_at is null
  returning * into v_msg;
  if v_msg.id is null then raise exception 'Message not found or not allowed'; end if;
  return v_msg;
end;
$$;

create or replace function public.delete_private_message(p_message_id uuid)
returns public.messages
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_me uuid := auth.uid();
  v_msg public.messages;
begin
  if v_me is null then raise exception 'Authentication required'; end if;
  update public.messages
  set body = '', attachment_url = null, attachment_name = null, deleted_at = now()
  where id = p_message_id and sender_id = v_me
  returning * into v_msg;
  if v_msg.id is null then raise exception 'Message not found or not allowed'; end if;
  return v_msg;
end;
$$;

create or replace function public.toggle_message_reaction(p_message_id uuid, p_emoji text)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_me uuid := auth.uid();
  v_cur text;
begin
  if v_me is null or not public.can_access_message(p_message_id) then
    raise exception 'Access denied';
  end if;
  select emoji into v_cur from public.message_reactions where message_id = p_message_id and user_id = v_me;
  if v_cur = p_emoji then
    delete from public.message_reactions where message_id = p_message_id and user_id = v_me;
    return false;
  else
    insert into public.message_reactions(message_id, user_id, emoji)
    values (p_message_id, v_me, left(coalesce(p_emoji, ''), 12))
    on conflict (message_id, user_id) do update set emoji = excluded.emoji, created_at = now();
    return true;
  end if;
end;
$$;

create or replace function public.get_conversation_messages(
  p_conversation_id uuid,
  p_before timestamptz default null,
  p_limit int default 40
)
returns setof public.messages
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if auth.uid() is null or not public.is_conversation_participant(p_conversation_id) then
    raise exception 'Conversation access denied';
  end if;
  return query
    select * from public.messages m
    where m.conversation_id = p_conversation_id
      and (p_before is null or m.created_at < p_before)
    order by m.created_at desc
    limit greatest(1, least(coalesce(p_limit, 40), 100));
end;
$$;

create or replace function public.search_my_messages(p_query text, p_limit int default 30)
returns setof public.messages
language sql
stable
security definer
set search_path = public, auth
as $$
  select m.*
  from public.messages m
  join public.conversation_participants cp
    on cp.conversation_id = m.conversation_id and cp.user_id = auth.uid()
  where m.deleted_at is null
    and m.body ilike '%' || coalesce(btrim(p_query), '') || '%'
  order by m.created_at desc
  limit greatest(1, least(coalesce(p_limit, 30), 60));
$$;

create or replace function public.touch_presence()
returns void
language sql
security definer
set search_path = public, auth
as $$
  update public.profiles set last_seen_at = now() where id = auth.uid();
$$;

drop function if exists public.get_my_conversations();
create or replace function public.get_my_conversations()
returns table(
  conversation_id uuid,
  participant_id uuid,
  last_message_at timestamptz,
  unread_count bigint,
  last_message_body text,
  last_message_type text,
  last_message_sender_id uuid,
  last_message_deleted boolean
)
language sql
stable
security definer
set search_path = public, auth
as $$
  select
    c.id,
    other.user_id,
    lm.created_at,
    coalesce(unr.cnt, 0),
    lm.body,
    lm.attachment_type,
    lm.sender_id,
    (lm.deleted_at is not null)
  from public.conversations c
  join public.conversation_participants mine
    on mine.conversation_id = c.id and mine.user_id = auth.uid()
  join public.conversation_participants other
    on other.conversation_id = c.id and other.user_id <> auth.uid()
  left join lateral (
    select m.created_at, m.body, m.attachment_type, m.sender_id, m.deleted_at
    from public.messages m
    where m.conversation_id = c.id
    order by m.created_at desc
    limit 1
  ) lm on true
  left join lateral (
    select count(*) as cnt
    from public.messages m
    where m.conversation_id = c.id
      and m.sender_id <> auth.uid()
      and m.read_at is null
  ) unr on true
  order by coalesce(lm.created_at, c.created_at) desc;
$$;

-- --------------------------------------------------------------------------
-- 11. SERVER-SIDE ADMIN RPCs
-- --------------------------------------------------------------------------
create or replace function public.admin_get_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Forbidden: admin access required';
  end if;
  select jsonb_build_object(
    'stats', jsonb_build_object(
      'totalUsers', (select count(*) from public.profiles),
      'totalPosts', (select count(*) from public.posts),
      'totalOpps', (select count(*) from public.opportunities),
      'totalLessons', (select count(*) from public.lessons),
      'totalBookings', (select count(*) from public.bookings),
      'openReports', (select count(*) from public.reports where status = 'open'),
      'pendingVerifications', (select count(*) from public.verification_requests where status = 'pending'),
      'activeToday', (select count(*) from public.profiles where last_seen_at > now() - interval '24 hours')
    ),
    'users', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.full_name, 'handle', '@' || p.handle,
        'role', p.role, 'category', p.category, 'location', p.location,
        'verified', p.verified, 'isAdmin', p.is_admin,
        'createdAt', p.created_at, 'lastSeenAt', p.last_seen_at
      ) order by coalesce(p.last_seen_at, p.created_at) desc)
      from (select * from public.profiles order by coalesce(last_seen_at, created_at) desc limit 200) p
    ), '[]'::jsonb),
    'reports', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id, 'reporterId', r.reporter_id, 'targetType', r.target_type,
        'targetId', r.target_id, 'reason', r.reason, 'details', r.details,
        'status', r.status, 'createdAt', r.created_at
      ) order by r.created_at desc)
      from (select * from public.reports order by created_at desc limit 100) r
    ), '[]'::jsonb),
    'verifications', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'userId', v.user_id, 'note', v.note,
        'status', v.status, 'createdAt', v.created_at
      ) order by v.created_at desc)
      from (select * from public.verification_requests order by created_at desc limit 100) v
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.admin_review_verification(p_request_id uuid, p_approve boolean)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_req public.verification_requests;
begin
  if not public.is_admin() then raise exception 'Forbidden: admin access required'; end if;
  update public.verification_requests
  set status = case when p_approve then 'approved' else 'declined' end,
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where id = p_request_id
  returning * into v_req;
  if v_req.id is null then return false; end if;
  if p_approve then
    update public.profiles set verified = true where id = v_req.user_id;
  end if;
  perform public.notify_user(
    v_req.user_id, 'verify', 'Verification Update',
    case when p_approve then 'Your profile verification badge is now active!'
         else 'Your verification request needs more details.' end,
    '', 'social'
  );
  return true;
end;
$$;

create or replace function public.admin_resolve_report(p_report_id uuid, p_status text)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then raise exception 'Forbidden: admin access required'; end if;
  if p_status not in ('resolved', 'dismissed') then raise exception 'Invalid status'; end if;
  update public.reports
  set status = p_status, resolved_at = now(), resolved_by = auth.uid()
  where id = p_report_id;
  return found;
end;
$$;

-- --------------------------------------------------------------------------
-- 12. SERVER-SIDE NOTIFICATION TRIGGERS (Real events only — zero spam)
-- --------------------------------------------------------------------------
create or replace function public.trg_notify_comment()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_author uuid;
  v_title text;
  v_mention record;
begin
  select author_id, title into v_author, v_title from public.posts where id = new.post_id;
  if v_author is not null and v_author <> new.author_id then
    insert into public.notifications(user_id, actor_id, notif_type, title, body, target_id)
    select v_author, new.author_id, 'comment', 'New Comment',
      'commented on "' || coalesce(nullif(v_title, ''), 'your post') || '".', new.post_id::text
    from public.profiles p
    where p.id = v_author and coalesce((p.notif_prefs->>'social')::boolean, true) = true;
  end if;
  -- Notify @mentioned users
  for v_mention in
    select distinct p.id
    from public.profiles p
    where p.id <> new.author_id
      and p.handle is not null
      and new.body ilike '%@' || p.handle || '%'
    limit 5
  loop
    insert into public.notifications(user_id, actor_id, notif_type, title, body, target_id)
    select v_mention.id, new.author_id, 'mention', 'Mentioned You',
      'mentioned you in a comment.', new.post_id::text
    from public.profiles p
    where p.id = v_mention.id and coalesce((p.notif_prefs->>'social')::boolean, true) = true;
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_notify_comment on public.comments;
create trigger trg_notify_comment
after insert on public.comments
for each row execute function public.trg_notify_comment();

create or replace function public.trg_notify_opportunity_match()
returns trigger
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_u record;
  v_loc text := lower(coalesce(new.location, ''));
begin
  for v_u in
    select p.id
    from public.profiles p
    where p.id <> new.poster_id
      and coalesce((p.notif_prefs->>'jobs')::boolean, true) = true
      and (
        lower(p.category) = lower(new.category)
        or (array_length(new.skills, 1) > 0 and exists (
          select 1 from unnest(p.skills) ps join unnest(new.skills) ns
            on lower(ps) = lower(ns)
        ))
      )
      and (
        v_loc like '%remote%'
        or exists (
          select 1 from unnest(string_to_array(lower(coalesce(p.location, '')), ',')) tok
          where btrim(tok) not in ('', 'mw', 'malawi')
            and v_loc like '%' || btrim(tok) || '%'
        )
      )
    limit 100
  loop
    insert into public.notifications(user_id, actor_id, notif_type, title, body, target_id)
    values (
      v_u.id, new.poster_id, 'opportunity', 'Job Match Alert',
      'posted "' || left(new.title, 80) || '" (' || new.opp_type || ') matching your skills.',
      new.id::text
    );
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_notify_opportunity_match on public.opportunities;
create trigger trg_notify_opportunity_match
after insert on public.opportunities
for each row execute function public.trg_notify_opportunity_match();

-- --------------------------------------------------------------------------
-- 13. STORAGE POLICIES (hardened media + private voice & chat-files buckets)
-- --------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('media', 'media', true)
on conflict (id) do update set public = true;

drop policy if exists "media upload own" on storage.objects;
drop policy if exists "media update own" on storage.objects;
drop policy if exists "media delete own" on storage.objects;
create policy "media upload own" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media update own" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

insert into storage.buckets (id, name, public) values ('voice', 'voice', false)
on conflict (id) do update set public = false;
insert into storage.buckets (id, name, public) values ('chat-files', 'chat-files', false)
on conflict (id) do update set public = false;

drop policy if exists "voice read participants" on storage.objects;
drop policy if exists "voice upload participants" on storage.objects;
create policy "voice read participants" on storage.objects for select to authenticated
  using (
    bucket_id in ('voice', 'chat-files')
    and public.try_uuid((storage.foldername(name))[1]) is not null
    and public.is_conversation_participant(public.try_uuid((storage.foldername(name))[1]))
  );
create policy "voice upload participants" on storage.objects for insert to authenticated
  with check (
    bucket_id in ('voice', 'chat-files')
    and (storage.foldername(name))[2] = auth.uid()::text
    and public.try_uuid((storage.foldername(name))[1]) is not null
    and public.is_conversation_participant(public.try_uuid((storage.foldername(name))[1]))
  );

-- --------------------------------------------------------------------------
-- 14. GRANTS & REALTIME
-- --------------------------------------------------------------------------
revoke all on function public.send_private_message(uuid, text, text, text, text, uuid, text, bigint) from public, anon;
revoke all on function public.mark_messages_delivered() from public, anon;
revoke all on function public.edit_private_message(uuid, text) from public, anon;
revoke all on function public.delete_private_message(uuid) from public, anon;
revoke all on function public.toggle_message_reaction(uuid, text) from public, anon;
revoke all on function public.get_conversation_messages(uuid, timestamptz, int) from public, anon;
revoke all on function public.search_my_messages(text, int) from public, anon;
revoke all on function public.touch_presence() from public, anon;
revoke all on function public.get_my_conversations() from public, anon;
revoke all on function public.admin_get_overview() from public, anon;
revoke all on function public.admin_review_verification(uuid, boolean) from public, anon;
revoke all on function public.admin_resolve_report(uuid, text) from public, anon;

grant execute on function public.send_private_message(uuid, text, text, text, text, uuid, text, bigint) to authenticated;
grant execute on function public.mark_messages_delivered() to authenticated;
grant execute on function public.edit_private_message(uuid, text) to authenticated;
grant execute on function public.delete_private_message(uuid) to authenticated;
grant execute on function public.toggle_message_reaction(uuid, text) to authenticated;
grant execute on function public.get_conversation_messages(uuid, timestamptz, int) to authenticated;
grant execute on function public.search_my_messages(text, int) to authenticated;
grant execute on function public.touch_presence() to authenticated;
grant execute on function public.get_my_conversations() to authenticated;
grant execute on function public.admin_get_overview() to authenticated;
grant execute on function public.admin_review_verification(uuid, boolean) to authenticated;
grant execute on function public.admin_resolve_report(uuid, text) to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'posts','comments','reactions','comment_likes','poll_votes',
    'messages','conversation_participants','message_reactions',
    'connections','follows','notifications','bookings','opportunities','stories','profiles'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- To grant yourself admin rights in Supabase SQL Editor, run:
-- update public.profiles set is_admin = true where id = (select id from auth.users where email = 'YOUR_EMAIL_HERE');
