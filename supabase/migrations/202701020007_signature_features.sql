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
