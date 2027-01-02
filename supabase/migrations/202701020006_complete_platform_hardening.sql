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
