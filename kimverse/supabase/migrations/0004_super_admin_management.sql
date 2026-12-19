-- Profiles carry the email so the super admin can find and manage admins.
alter table profiles add column if not exists email text;
update profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, full_name, phone)
  values (new.id, new.email,
          new.raw_user_meta_data->>'full_name',
          new.raw_user_meta_data->>'phone');
  return new;
end $$;

-- Admin powers are shared by admin and super_admin; only super_admin manages admins.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select role in ('admin', 'super_admin') from profiles where id = auth.uid()), false) $$;

create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as
$$ select coalesce((select role = 'super_admin' from profiles where id = auth.uid()), false) $$;

create or replace function public.set_user_role(p_user_id uuid, p_role user_role)
returns void language plpgsql security definer set search_path = public as $$
declare v_target user_role;
begin
  if not is_super_admin() then raise exception 'Super admin only'; end if;
  if p_role = 'super_admin' then raise exception 'The super admin role cannot be granted here'; end if;
  if p_user_id = auth.uid() then raise exception 'You cannot change your own role'; end if;
  select role into v_target from profiles where id = p_user_id for update;
  if not found then raise exception 'User not found'; end if;
  if v_target = 'super_admin' then raise exception 'A super admin cannot be modified'; end if;
  update profiles set role = p_role where id = p_user_id;
  perform _audit('set_role', 'profile', p_user_id, jsonb_build_object('from', v_target, 'to', p_role));
end $$;

revoke execute on function public.is_super_admin(), public.set_user_role(uuid, user_role) from public, anon;
grant  execute on function public.is_super_admin(), public.set_user_role(uuid, user_role) to authenticated;
grant  execute on function public.is_admin() to anon, authenticated;

-- Users may only edit their own name and phone: never role or email.
revoke update on profiles from authenticated;
grant  update (full_name, phone) on profiles to authenticated;

-- The first super admin is created once, directly in the Supabase dashboard / SQL editor:
--   1) create the auth user (Authentication > Users > Add user, tick "Auto confirm")
--   2) update profiles set role = 'super_admin' where email = 'owner@example.com';
-- All other admins are created from the app by the super admin (Edge Function: create-admin).
