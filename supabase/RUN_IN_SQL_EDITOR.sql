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
