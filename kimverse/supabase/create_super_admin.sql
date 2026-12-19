-- =====================================================================
-- Create (or repair) the KIMVERSE super admin.  Run ONCE in the Supabase SQL Editor.
--
-- Before you run it:
--   1) Migrations 0001 to 0006 must already be applied (0003 adds the super_admin role).
--   2) Authentication > Users > Add user > "Create new user":
--        email + password, and tick "Auto Confirm User".
--   3) Put that same email below, then press Run.
--
-- This never stores a password. Only you know it, and you can change it any time
-- from Authentication > Users.
-- =====================================================================
do $$
declare
  v_email text := 'owner@example.com';      -- <<< CHANGE THIS to the email you created in step 2
  v_id    uuid;
begin
  select id into v_id from auth.users where lower(email) = lower(v_email);
  if v_id is null then
    raise exception 'No auth user with email "%". Create it first in Authentication > Users (step 2).', v_email;
  end if;

  -- Normally the sign-up trigger already created the profile; this covers users made before the trigger existed.
  insert into public.profiles (id, email, full_name)
  select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', 'Super Admin')
  from auth.users u where u.id = v_id
  on conflict (id) do nothing;

  update public.profiles set role = 'super_admin', email = v_email where id = v_id;
end $$;

-- Check: you should see exactly your email with role super_admin.
select id, email, role from public.profiles where role = 'super_admin';
