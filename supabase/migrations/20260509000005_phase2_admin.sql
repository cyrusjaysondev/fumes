-- =====================================================================
-- Phase 2: User administration
--   - is_active enforcement in role helpers
--   - audit trigger on profiles
--   - admin RPCs: admin_create_user, admin_set_user_active
-- =====================================================================

-- ---------------------------------------------------------------------
-- Inactive users have no effective role: blocks all RLS-protected writes
-- ---------------------------------------------------------------------
create or replace function public.current_user_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles
  where id = auth.uid() and is_active = true;
$$;

-- ---------------------------------------------------------------------
-- Audit trigger on profiles
-- ---------------------------------------------------------------------
create or replace function public.audit_profile_changes()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_changes jsonb := '{}'::jsonb;
begin
  if (tg_op = 'INSERT') then
    insert into public.activity_logs (user_id, action, entity_type, entity_id, changes)
    values (
      auth.uid(),
      'profile_created',
      'profile',
      new.id,
      jsonb_build_object('email', new.email, 'role', new.role, 'full_name', new.full_name)
    );
    return new;

  elsif (tg_op = 'UPDATE') then
    if old.role        is distinct from new.role        then v_changes := v_changes || jsonb_build_object('role',        jsonb_build_array(old.role, new.role)); end if;
    if old.is_active   is distinct from new.is_active   then v_changes := v_changes || jsonb_build_object('is_active',   jsonb_build_array(old.is_active, new.is_active)); end if;
    if old.full_name   is distinct from new.full_name   then v_changes := v_changes || jsonb_build_object('full_name',   jsonb_build_array(old.full_name, new.full_name)); end if;
    if old.phone       is distinct from new.phone       then v_changes := v_changes || jsonb_build_object('phone',       jsonb_build_array(old.phone, new.phone)); end if;
    if old.avatar_url  is distinct from new.avatar_url  then v_changes := v_changes || jsonb_build_object('avatar_url',  jsonb_build_array(old.avatar_url, new.avatar_url)); end if;

    if v_changes <> '{}'::jsonb then
      insert into public.activity_logs (user_id, action, entity_type, entity_id, changes)
      values (auth.uid(), 'profile_updated', 'profile', new.id, v_changes);
    end if;
    return new;

  elsif (tg_op = 'DELETE') then
    insert into public.activity_logs (user_id, action, entity_type, entity_id, changes)
    values (
      auth.uid(),
      'profile_deleted',
      'profile',
      old.id,
      jsonb_build_object('email', old.email, 'role', old.role)
    );
    return old;
  end if;

  return null;
end;
$$;

create trigger profiles_audit
  after insert or update or delete on public.profiles
  for each row execute function public.audit_profile_changes();

-- The audit insert from a SECURITY DEFINER trigger bypasses RLS, but our
-- WITH CHECK on activity_logs requires user_id = auth.uid(). Add a policy
-- that allows the trigger function to write audit rows.
create policy activity_logs_insert_admin
  on public.activity_logs for insert
  to authenticated
  with check (public.is_school_head());

-- ---------------------------------------------------------------------
-- admin_create_user(email, full_name, role)
--   - school_head only
--   - generates a temp password and returns it once
--   - the handle_new_user trigger auto-creates the profiles row
-- ---------------------------------------------------------------------
create or replace function public.admin_create_user(
  p_email text,
  p_full_name text,
  p_role public.user_role
)
returns table (user_id uuid, temp_password text)
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_user_id uuid := gen_random_uuid();
  v_temp_password text;
begin
  if not public.is_school_head() then
    raise exception 'Only school heads can create users' using errcode = '42501';
  end if;

  if exists (select 1 from auth.users where email = lower(p_email)) then
    raise exception 'Email already registered' using errcode = '23505';
  end if;

  -- 12-char URL-safe random password
  v_temp_password := replace(replace(replace(encode(gen_random_bytes(9), 'base64'), '+', 'a'), '/', 'b'), '=', '');

  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, is_sso_user, is_anonymous,
    confirmation_token, recovery_token, email_change_token_new, email_change
  ) values (
    '00000000-0000-0000-0000-000000000000',
    v_user_id,
    'authenticated', 'authenticated',
    lower(p_email), crypt(v_temp_password, gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object('full_name', p_full_name, 'role', p_role::text),
    now(), now(), false, false,
    '', '', '', ''
  );

  insert into auth.identities (
    id, provider_id, user_id, identity_data,
    provider, created_at, updated_at, last_sign_in_at
  ) values (
    gen_random_uuid(), v_user_id::text, v_user_id,
    jsonb_build_object('sub', v_user_id::text, 'email', lower(p_email), 'email_verified', true),
    'email', now(), now(), now()
  );

  return query select v_user_id, v_temp_password;
end;
$$;

revoke all on function public.admin_create_user(text, text, public.user_role) from public;
grant execute on function public.admin_create_user(text, text, public.user_role) to authenticated;

-- ---------------------------------------------------------------------
-- admin_set_user_active(user_id, is_active)
--   - school_head only
--   - flips is_active and revokes all sessions when deactivating
-- ---------------------------------------------------------------------
create or replace function public.admin_set_user_active(
  p_user_id uuid,
  p_is_active boolean
)
returns public.profiles
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_profile public.profiles;
begin
  if not public.is_school_head() then
    raise exception 'Only school heads can change user active status' using errcode = '42501';
  end if;

  update public.profiles
  set is_active = p_is_active
  where id = p_user_id
  returning * into v_profile;

  if v_profile is null then
    raise exception 'User not found' using errcode = 'P0002';
  end if;

  if not p_is_active then
    delete from auth.sessions where user_id = p_user_id;
    delete from auth.refresh_tokens where user_id = p_user_id::text;
  end if;

  return v_profile;
end;
$$;

revoke all on function public.admin_set_user_active(uuid, boolean) from public;
grant execute on function public.admin_set_user_active(uuid, boolean) to authenticated;
