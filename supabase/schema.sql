-- ============================================================================
-- LusoLanga - Production PostgreSQL Schema & Row Level Security (Supabase)
-- "Show your craft. Find your chance."
-- Run this in Supabase SQL Editor. Never trust client-side roles.
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  handle text unique not null,
  full_name text not null,
  role text not null default 'talent' check (role in ('talent', 'employer', 'both', 'admin')),
  category text not null default 'Data & Tech',
  headline text default '',
  bio text default '',
  location text default 'Malawi',
  availability text default 'Open to Work',
  avatar_url text default '',
  portfolio_url text default '',
  phone text default '',
  whatsapp text default '',
  show_whatsapp_public boolean not null default true,
  verification_tier text not null default 'none' check (verification_tier in ('none', 'email', 'portfolio', 'verified')),
  preferred_lang text not null default 'en' check (preferred_lang in ('en', 'ny')),
  is_suspended boolean not null default false,
  last_login_at timestamptz,
  login_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 1b. AUTH & REGISTRATION AUDIT LOG (admin-only visibility)
create table if not exists public.auth_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  user_name text default '',
  email text not null,
  event_type text not null check (event_type in ('register', 'login', 'google_login', 'logout', 'demo_login')),
  provider text default 'email',
  ip_address text default '',
  user_agent text default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_auth_events_created on public.auth_events(created_at desc);

-- 2. SKILLS & PEER ENDORSEMENTS
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  unique (profile_id, name)
);
create index if not exists idx_skills_profile on public.skills(profile_id);
create index if not exists idx_skills_name on public.skills(lower(name));

create table if not exists public.endorsements (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  endorser_id uuid not null references public.profiles(id) on delete cascade,
  skill_name text not null,
  created_at timestamptz not null default now(),
  check (profile_id <> endorser_id),
  unique (profile_id, endorser_id, skill_name)
);

-- 3. BOOKABLE SERVICES / RATE CARDS
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text default '',
  price_label text not null default 'Request Quote',
  price_amount numeric(12,2),
  currency text not null default 'MWK',
  turnaround text default 'Flexible',
  delivery_mode text not null default 'both' check (delivery_mode in ('online', 'in_person', 'both')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_services_profile on public.services(profile_id);

-- 4. POSTS, MEDIA, REACTIONS, COMMENTS
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  post_type text not null default 'showcase' check (post_type in ('showcase', 'tutorial', 'hiring', 'before_after')),
  category text not null,
  title text default '',
  body text not null,
  location text default '',
  contact text default '',
  poll jsonb,
  tags text[] not null default '{}',
  is_featured boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_posts_created on public.posts(created_at desc);
create index if not exists idx_posts_category on public.posts(category);

create table if not exists public.media (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.posts(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  media_type text not null check (media_type in ('image', 'video', 'video_link', 'audio', 'document')),
  url text not null,
  thumbnail_url text default '',
  mime_type text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.reactions (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction_type text not null check (reaction_type in ('like', 'celebrate', 'insightful', 'hire')),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.comments(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_comments_post on public.comments(post_id, created_at);

-- 5. CONNECTIONS
create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'blocked')),
  created_at timestamptz not null default now(),
  check (requester_id <> recipient_id),
  unique (requester_id, recipient_id)
);

-- 6. OPPORTUNITIES & APPLICATIONS PIPELINE
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  poster_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  opp_type text not null check (opp_type in ('Paid Gig', 'Full-Time', 'Part-Time', 'Collaboration', 'Apprenticeship')),
  category text not null,
  budget_label text not null default 'Negotiable',
  location text not null default 'Remote',
  deadline text not null default 'Open',
  required_skills text[] not null default '{}',
  description text not null,
  status text not null default 'open' check (status in ('open', 'paused', 'filled', 'closed')),
  created_at timestamptz not null default now()
);
create index if not exists idx_opps_status_created on public.opportunities(status, created_at desc);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  pitch text not null,
  match_score int not null default 0,
  status text not null default 'Applied' check (status in ('Applied', 'Shortlisted', 'Interview', 'Hired', 'Declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (opportunity_id, applicant_id)
);

-- 7. BOOKINGS
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  service_id uuid references public.services(id) on delete set null,
  provider_id uuid not null references public.profiles(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  service_title text not null,
  preferred_date date,
  scope_note text default '',
  amount_label text default 'Request Quote',
  status text not null default 'Requested' check (status in ('Requested', 'Accepted', 'In Progress', 'Completed', 'Declined', 'Cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. LESSONS, MODULES, ENROLLMENTS & Q&A
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  instructor_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null,
  level text not null default 'All Levels',
  price_label text not null default 'Free',
  is_free boolean not null default true,
  price_amount numeric(12,2) not null default 0,
  currency text not null default 'MWK',
  format text not null default 'Online',
  duration text default '',
  summary text not null,
  cover_url text default '',
  whatsapp text default '',
  contact_note text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.lesson_modules (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  position int not null default 0,
  title text not null,
  content text not null,
  video_url text default '',
  resource_url text default ''
);

create table if not exists public.enrollments (
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  learner_id uuid not null references public.profiles(id) on delete cascade,
  completed_module_ids uuid[] not null default '{}',
  completed_at timestamptz,
  enrolled_at timestamptz not null default now(),
  primary key (lesson_id, learner_id)
);

-- 9. MESSAGES, NOTIFICATIONS, REVIEWS, REPORTS
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  attachment_type text default 'text' check (attachment_type in ('text', 'image', 'file', 'voice', 'booking_card', 'opp_card')),
  attachment_url text default '',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_pair on public.messages(sender_id, recipient_id, created_at);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  notif_type text not null,
  message text not null,
  target_id text default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifs_user on public.notifications(user_id, created_at desc);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  reviewee_id uuid not null references public.profiles(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  booking_id uuid references public.bookings(id) on delete set null,
  rating int not null check (rating between 1 and 5),
  comment text not null,
  created_at timestamptz not null default now(),
  check (reviewee_id <> reviewer_id)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('user', 'post', 'opportunity', 'lesson', 'message')),
  target_id text not null,
  reason text not null,
  details text default '',
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.skills enable row level security;
alter table public.endorsements enable row level security;
alter table public.services enable row level security;
alter table public.posts enable row level security;
alter table public.media enable row level security;
alter table public.reactions enable row level security;
alter table public.comments enable row level security;
alter table public.connections enable row level security;
alter table public.opportunities enable row level security;
alter table public.applications enable row level security;
alter table public.bookings enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_modules enable row level security;
alter table public.enrollments enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;
alter table public.auth_events enable row level security;

-- Helper: check if current auth user is an admin
create or replace function public.is_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- Public readable catalogs (respecting suspension)
create policy "profiles_read" on public.profiles for select using (not is_suspended or auth.uid() = id or public.is_admin());
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id or public.is_admin());
create policy "profiles_insert_own" on public.profiles for insert with check (auth.uid() = id);

create policy "auth_events_admin_read" on public.auth_events for select using (public.is_admin());
create policy "auth_events_insert_self" on public.auth_events for insert with check (auth.uid() = user_id or user_id is null);

create policy "skills_read" on public.skills for select using (true);
create policy "skills_manage_own" on public.skills for all using (auth.uid() = profile_id);

create policy "endorsements_read" on public.endorsements for select using (true);
create policy "endorsements_insert" on public.endorsements for insert with check (auth.uid() = endorser_id);
create policy "endorsements_delete_own" on public.endorsements for delete using (auth.uid() = endorser_id);

create policy "services_read" on public.services for select using (is_active or auth.uid() = profile_id);
create policy "services_manage_own" on public.services for all using (auth.uid() = profile_id);

create policy "posts_read" on public.posts for select using (true);
create policy "posts_insert_own" on public.posts for insert with check (auth.uid() = author_id);
create policy "posts_modify_own" on public.posts for update using (auth.uid() = author_id or public.is_admin());
create policy "posts_delete_own" on public.posts for delete using (auth.uid() = author_id or public.is_admin());

create policy "reactions_read" on public.reactions for select using (true);
create policy "reactions_manage_own" on public.reactions for all using (auth.uid() = user_id);

create policy "comments_read" on public.comments for select using (true);
create policy "comments_insert_own" on public.comments for insert with check (auth.uid() = author_id);
create policy "comments_delete_own" on public.comments for delete using (auth.uid() = author_id or public.is_admin());

create policy "connections_read_own" on public.connections for select using (auth.uid() = requester_id or auth.uid() = recipient_id);
create policy "connections_insert_own" on public.connections for insert with check (auth.uid() = requester_id);
create policy "connections_update_party" on public.connections for update using (auth.uid() = requester_id or auth.uid() = recipient_id);

create policy "opps_read" on public.opportunities for select using (true);
create policy "opps_manage_own" on public.opportunities for all using (auth.uid() = poster_id or public.is_admin());

create policy "apps_read_parties" on public.applications for select using (
  auth.uid() = applicant_id or
  exists (select 1 from public.opportunities o where o.id = opportunity_id and o.poster_id = auth.uid()) or
  public.is_admin()
);
create policy "apps_insert_self" on public.applications for insert with check (auth.uid() = applicant_id);
create policy "apps_update_poster" on public.applications for update using (
  exists (select 1 from public.opportunities o where o.id = opportunity_id and o.poster_id = auth.uid())
);

create policy "bookings_read_parties" on public.bookings for select using (auth.uid() = client_id or auth.uid() = provider_id or public.is_admin());
create policy "bookings_insert_client" on public.bookings for insert with check (auth.uid() = client_id);
create policy "bookings_update_parties" on public.bookings for update using (auth.uid() = client_id or auth.uid() = provider_id);

create policy "lessons_read" on public.lessons for select using (true);
create policy "lessons_manage_own" on public.lessons for all using (auth.uid() = instructor_id or public.is_admin());

create policy "modules_read" on public.lesson_modules for select using (true);
create policy "modules_manage_inst" on public.lesson_modules for all using (
  exists (select 1 from public.lessons l where l.id = lesson_id and l.instructor_id = auth.uid())
);

create policy "enrollments_read_own_or_inst" on public.enrollments for select using (
  auth.uid() = learner_id or
  exists (select 1 from public.lessons l where l.id = lesson_id and l.instructor_id = auth.uid())
);
create policy "enrollments_manage_own" on public.enrollments for all using (auth.uid() = learner_id);

create policy "messages_read_parties" on public.messages for select using (auth.uid() = sender_id or auth.uid() = recipient_id);
create policy "messages_send_self" on public.messages for insert with check (auth.uid() = sender_id);

create policy "notifs_read_own" on public.notifications for select using (auth.uid() = user_id);
create policy "notifs_update_own" on public.notifications for update using (auth.uid() = user_id);

create policy "reviews_read" on public.reviews for select using (true);
create policy "reviews_insert_own" on public.reviews for insert with check (auth.uid() = reviewer_id);

create policy "reports_insert_own" on public.reports for insert with check (auth.uid() = reporter_id);
create policy "reports_admin_all" on public.reports for all using (public.is_admin());
