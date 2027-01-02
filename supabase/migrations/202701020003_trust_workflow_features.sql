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
