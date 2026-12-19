begin;

-- A device opts in for its current login. Supabase deletes the session on sign-out.
create table public.expo_job_devices (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  token text unique not null
);
alter table public.expo_job_devices enable row level security;
revoke all on public.expo_job_devices from public, anon, authenticated;
create index expo_job_devices_user on public.expo_job_devices(user_id);

create function public.job_push_enabled()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.expo_job_devices
    where session_id = (auth.jwt()->>'session_id')::uuid and user_id = auth.uid()
  );
$$;

create function public.set_job_push(p_token text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  sid uuid := (auth.jwt()->>'session_id')::uuid;
begin
  if not exists (select 1 from auth.sessions where id = sid and user_id = auth.uid()) then
    raise exception 'Sign in again';
  end if;
  delete from public.expo_job_devices where session_id = sid;
  if p_token is not null then
    if p_token !~ '^(ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]{8,256}\]$' then
      raise exception 'Invalid device token';
    end if;
    insert into public.expo_job_devices(session_id, user_id, token) values (sid, auth.uid(), p_token)
      on conflict (token) do update set session_id = excluded.session_id, user_id = excluded.user_id;
  end if;
end;
$$;
revoke all on function public.job_push_enabled(), public.set_job_push(text) from public, anon;
grant execute on function public.job_push_enabled(), public.set_job_push(text) to authenticated;

-- Keep chat content and coordinates out of lock-screen previews. The app
-- resolves the opaque notification ID under the current user's RLS policies.
create function public.push_expo_job_alert()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  device record;
begin
  for device in select token from public.expo_job_devices where user_id = new.user_id loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type":"application/json"}'::jsonb,
      body := jsonb_build_object(
        'to', device.token, 'title', 'I''ll Do It',
        'body', case when new.type = 'chat' then 'You have a new job message.'
          else 'You have a new notification.' end,
        'sound', 'default', 'channelId', 'jobs',
        'data', jsonb_build_object('notice_id', new.id)
      )
    );
  end loop;
  return new;
exception when others then
  -- A delivery outage must not roll back a message, application or payment.
  raise warning 'Could not queue Expo alert for notification %', new.id;
  return new;
end;
$$;
create trigger push_expo_job_alert after insert on public.notifications
for each row execute function public.push_expo_job_alert();
commit;
