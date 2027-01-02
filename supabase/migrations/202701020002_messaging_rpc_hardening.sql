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
