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
