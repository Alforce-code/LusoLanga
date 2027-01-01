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
