begin;

-- A durable outbox. Neither the worker's ID nor the order ID leaves this project.
create table wallet_private.mytryp_rewards (
  reward_id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  worker_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  code text unique,
  rate numeric(5,2) check(rate > 0 and rate <= 100),
  issued_at timestamptz,
  next_attempt timestamptz not null default now(),
  attempts integer not null default 0,
  unique(job_id,worker_id)
);
alter table wallet_private.mytryp_rewards enable row level security;
revoke all on wallet_private.mytryp_rewards from public,anon,authenticated,service_role;
create index mytryp_pending on wallet_private.mytryp_rewards(next_attempt) where code is null;

create function wallet_private.enqueue_hire_reward() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into wallet_private.mytryp_rewards(order_id,worker_id,job_id)
  select o.id,new.worker_id,new.id from public.orders o
    where o.job_id=new.id and o.seller_id=new.worker_id and o.buyer_id=new.client_id
      and o.status='in_progress'
      and exists(select 1 from public.transactions t where t.order_id=o.id
        and t.type='escrow' and t.status='pending' and t.sender_id=o.buyer_id
        and t.receiver_id=o.seller_id and t.amount=o.amount)
  on conflict do nothing;
  return new;
end;
$$;
create trigger mytryp_physical_hire after update of worker_id,status on public.jobs
for each row when (new.job_type='physical' and new.status='in_progress'
  and old.status='open' and new.worker_id is not null)
execute function wallet_private.enqueue_hire_reward();

-- Runs after commit via cron. Retry the same reference until the authenticated
-- callback arrives. Sign only this request, never forward a database key.
create function wallet_private.send_mytryp_rewards() returns void
language plpgsql security definer set search_path='' as $$
declare url text; secret text; item record; sent text;
begin
  if not exists(select 1 from wallet_private.mytryp_rewards where code is null and next_attempt<=now()) then return; end if;
  select decrypted_secret into url from vault.decrypted_secrets where name='mytryp_issue_url';
  select decrypted_secret into secret from vault.decrypted_secrets where name='mytryp_issue_secret';
  if url is null or url !~ '^https://[a-z0-9.-]+/functions/v1/illdoit-reward$'
      or coalesce(length(secret),0)<32 then raise warning 'MyTryp issuance is not configured'; return; end if;
  for item in select reward_id from wallet_private.mytryp_rewards
    where code is null and next_attempt<=now() order by next_attempt limit 50 for update skip locked
  loop
    sent:=floor(extract(epoch from clock_timestamp()))::text;
    perform net.http_post(url:=url,timeout_milliseconds:=12000,
      headers:=jsonb_build_object('Content-Type','application/json','x-issue-signature',
        encode(extensions.hmac('issue:'||item.reward_id||':'||sent,secret,'sha256'),'hex')),
      body:=jsonb_build_object('reward',item.reward_id,'sent',sent));
    update wallet_private.mytryp_rewards set attempts=attempts+1,
      next_attempt=now()+make_interval(mins=>least(60,1<<least(attempts,6)))
      where reward_id=item.reward_id;
  end loop;
end;
$$;
revoke all on function wallet_private.send_mytryp_rewards() from public,anon,authenticated;
create extension if not exists pg_cron;
select cron.schedule('issue-mytryp-hire-rewards','* * * * *','select wallet_private.send_mytryp_rewards()');

create function public.mytryp_reward(p_job uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object('code',r.code,'rate',r.rate) from wallet_private.mytryp_rewards r
    join public.users u on u.id=r.worker_id and u.account_status='active'
    where r.job_id=p_job and r.worker_id=auth.uid();
$$;
revoke all on function public.mytryp_reward(uuid) from public,anon;
grant execute on function public.mytryp_reward(uuid) to authenticated;

create function public.deliver_mytryp_reward(p_reward uuid,p_code text,p_rate numeric) returns boolean
language plpgsql security definer set search_path='' as $$
declare item wallet_private.mytryp_rewards;
begin
  if p_code is null or p_code !~ '^IDI-[A-F0-9]{20}$' or p_rate is null or p_rate<=0
     or p_rate>100 or p_rate<>round(p_rate,2) then return false; end if;
  update wallet_private.mytryp_rewards set code=p_code,rate=p_rate,issued_at=now()
    where reward_id=p_reward and code is null returning * into item;
  if not found then
    return exists(select 1 from wallet_private.mytryp_rewards
      where reward_id=p_reward and code=p_code and rate=p_rate);
  end if;
  begin
    insert into public.notifications(user_id,type,title,body,data)
    values(item.worker_id,'job_application','Your MyTryp discount is ready',
      'Open your job to copy your personal promo code.',jsonb_build_object('job_id',item.job_id));
  exception when others then
    raise warning 'MyTryp notification unavailable';
  end;
  return true;
end;
$$;

-- Only trusted server code can fetch current confirmed contacts. A profile phone
-- is editable and is not evidence that the worker controls that number.
create function public.mytryp_reward_contacts(p_reward uuid) returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'email',case when a.email_confirmed_at is not null then nullif(lower(trim(a.email)),'') end,
    'phone',case when a.phone_confirmed_at is not null and trim(a.phone) ~ '^[+]?[1-9][0-9]{7,14}$'
      then ltrim(trim(a.phone),'+') end)
  from wallet_private.mytryp_rewards r join auth.users a on a.id=r.worker_id
    join public.users u on u.id=r.worker_id and u.account_status='active'
  where r.reward_id=p_reward and r.code is not null and a.deleted_at is null;
$$;
revoke all on function public.deliver_mytryp_reward(uuid,text,numeric),public.mytryp_reward_contacts(uuid)
  from public,anon,authenticated;
grant execute on function public.deliver_mytryp_reward(uuid,text,numeric),public.mytryp_reward_contacts(uuid)
  to service_role;
commit;
