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
