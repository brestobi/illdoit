begin;

create extension if not exists pgcrypto with schema extensions;
create schema if not exists wallet_private;
revoke all on schema wallet_private from public, anon, authenticated;

create table wallet_private.credentials (
  user_id uuid primary key references auth.users on delete cascade,
  pin text, legacy text, attempts int not null default 0, locked_until timestamptz,
  reset_session uuid
);
-- Move legacy verifiers out of the client-readable profile at cutover.
lock table public.users in share row exclusive mode;
insert into wallet_private.credentials(user_id, legacy)
select id, pin_hash from public.users where nullif(pin_hash, '') is not null;
update public.users set pin_hash = null where pin_hash is not null;

create table wallet_private.sessions (
  id uuid primary key references auth.sessions on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  proof bytea, ticket uuid, expires timestamptz
);

-- Keep balances, privileges and final verification decisions server managed.
create function wallet_private.guard_profile() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if current_user in ('anon', 'authenticated') and not (public.is_admin() or public.is_admin(auth.uid())) then
    if new.user_type = 'admin' or new.is_admin is true or new.pin_hash is not null or
      (tg_op = 'UPDATE' and (
        new.balance is distinct from old.balance or new.escrow_balance is distinct from old.escrow_balance
        or new.account_status is distinct from old.account_status
        or new.is_verified is distinct from old.is_verified
        or (new.verification_status = 'verified' and old.verification_status is distinct from 'verified')
      )) or (tg_op = 'INSERT' and (coalesce(new.balance,0) <> 0 or coalesce(new.escrow_balance,0) <> 0
        or new.is_verified is true or new.verification_status = 'verified')) then
      raise exception 'Protected profile fields';
    end if;
  end if;
  return new;
end;
$$;
create trigger guard_wallet_profile before insert or update on public.users
for each row execute function wallet_private.guard_profile();

-- Do not accept privileged user types from signup metadata.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, email, phone, display_name, user_type, is_onboarding_completed)
  values (new.id, new.email, new.phone,
    left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'display_name', new.email, new.phone, 'User'),255),
    case when new.raw_user_meta_data->>'user_type' in ('job_seeker','employer')
      then new.raw_user_meta_data->>'user_type' else 'viewer' end, false)
  on conflict (id) do nothing;
  return new;
end;
$$;

create function public.wallet_access(p_action text, p_secret text default null, p_enroll text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid := (auth.jwt()->>'session_id')::uuid;
  c wallet_private.credentials%rowtype;
  valid boolean := false;
  ticket_id uuid := gen_random_uuid();
begin
  if not exists (select 1 from auth.sessions where id = sid and user_id = uid)
    or not exists (select 1 from public.users where id = uid and account_status = 'active') then
    raise exception 'Sign in to an active account';
  end if;
  insert into wallet_private.credentials(user_id) values(uid) on conflict do nothing;
  select * into strict c from wallet_private.credentials where user_id = uid for update;
  if p_action = 'status' then
    return jsonb_build_object('setup', c.pin is null and c.legacy is null, 'until', c.locked_until,
      'bio', exists(select 1 from wallet_private.sessions where id = sid and proof is not null));
  elsif p_action = 'lock' then
    update wallet_private.sessions set ticket = null, expires = null where id = sid and ticket::text = p_secret;
    return '{}'::jsonb;
  elsif p_action = 'disable' then
    update wallet_private.sessions set proof = null where id = sid;
    return '{}'::jsonb;
  end if;

  if p_action = 'reset' then
    if c.reset_session = sid or not exists (
      select 1 from jsonb_array_elements(auth.jwt()->'amr') entry
      where entry->>'method' = 'password' and to_timestamp((entry->>'timestamp')::double precision) > now() - interval '90 seconds'
    ) then raise exception 'Fresh password required'; end if;
    if p_secret is null or p_secret !~ '^[0-9]{4}$' then raise exception 'Invalid PIN'; end if;
    delete from wallet_private.sessions where user_id = uid;
    update wallet_private.credentials set reset_session = sid where user_id = uid;
    valid := true;
  elsif c.locked_until > now() then
    return jsonb_build_object('until', c.locked_until);
  elsif p_action = 'biometric' then
    select exists(select 1 from wallet_private.sessions where id = sid and user_id = uid
      and proof = extensions.digest(p_secret,'sha256')) into valid;
    if not valid then return jsonb_build_object('expired',true); end if;
  elsif p_secret ~ '^[0-9]{4}$' then
    if p_action = 'setup' then
      valid := c.pin is null and c.legacy is null;
    elsif p_action = 'unlock' then
      valid := case when c.pin is not null then extensions.crypt(p_secret,c.pin) = c.pin
        else encode(extensions.digest(p_secret || ':' || uid::text,'sha256'),'hex') = c.legacy end;
    end if;
  end if;

  -- Return a failed attempt normally so the counter commits.
  if valid is not true then
    update wallet_private.credentials set
      locked_until = case when attempts >= 4 then now() + interval '15 minutes' end,
      attempts = (attempts + 1) % 5 where user_id = uid returning * into c;
    if c.locked_until is not null then
      update wallet_private.sessions set ticket = null, expires = null where user_id = uid;
    end if;
    return jsonb_build_object('remaining', 5 - c.attempts, 'until', c.locked_until);
  end if;
  if p_enroll is not null and (p_action = 'biometric' or length(p_enroll) < 32) then
    raise exception 'Invalid enrollment';
  end if;
  update wallet_private.credentials set attempts = 0, locked_until = null, legacy = null,
    pin = case when pin is null or p_action = 'reset' then extensions.crypt(p_secret, extensions.gen_salt('bf', 11)) else pin end
    where user_id = uid;
  insert into wallet_private.sessions as s (id,user_id,ticket,expires,proof)
    values (sid,uid,ticket_id,now() + interval '5 minutes',extensions.digest(p_enroll,'sha256'))
    on conflict (id) do update set ticket = excluded.ticket, expires = excluded.expires,
      proof = coalesce(excluded.proof, s.proof);
  return jsonb_build_object('ticket',ticket_id);
end;
$$;

create function wallet_private.require_access(p_ticket uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from wallet_private.sessions s join public.users u on u.id = s.user_id
    where s.id = (auth.jwt()->>'session_id')::uuid and s.user_id = auth.uid()
      and s.ticket = p_ticket and s.expires > clock_timestamp() and u.account_status = 'active'
  ) then raise exception 'Wallet locked'; end if;
  return auth.uid();
end;
$$;
revoke all on function public.wallet_access(text,text,text) from public, anon;
grant execute on function public.wallet_access(text,text,text) to authenticated;
commit;
