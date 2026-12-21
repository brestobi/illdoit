begin;

-- A job's published budget is reserved before the listing becomes visible.
create table public.job_reservations (
  job_id uuid primary key references public.jobs(id) on delete restrict,
  client_id uuid not null references public.users(id) on delete restrict,
  original_amount numeric(10,2) not null check (original_amount > 0),
  status text not null default 'held' check (status in ('held','converted','refunded')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.jobs add column if not exists funding_status text not null default 'legacy';
alter table public.jobs drop constraint if exists jobs_funding_status_check;
alter table public.jobs add constraint jobs_funding_status_check
  check (funding_status in ('legacy','reserved','converted','refunded'));
alter table public.job_reservations enable row level security;
revoke all on public.job_reservations from anon, authenticated;
create policy "Owners can read their job reservation" on public.job_reservations
  for select to authenticated using (client_id = (select auth.uid()));

-- The application may not spend more than the amount reserved when the job was posted.
create or replace function public.validate_job_application()
returns trigger language plpgsql security definer set search_path = '' as $$
declare listing public.jobs%rowtype;
begin
  select * into listing from public.jobs where id = new.job_id for share;
  if not found or listing.status is distinct from 'open' or listing.funding_status is distinct from 'reserved'
     or not exists(select 1 from public.job_reservations r where r.job_id=listing.id and r.status='held')
     or listing.deadline <= clock_timestamp()
     or listing.client_id = new.applicant_id then
    raise exception 'Job is not accepting applications';
  end if;
  if new.status is distinct from 'pending' or coalesce(new.bid_amount, listing.budget) <= 0
     or coalesce(new.bid_amount, listing.budget) > listing.budget
     or coalesce(new.bid_amount, listing.budget) = 'NaN'::numeric then
    raise exception 'Bid must be positive and within the reserved job budget';
  end if;
  if not exists (select 1 from public.users where id = new.applicant_id
      and account_status = 'active' and user_type = 'job_seeker'
      and (listing.job_type is distinct from 'physical' or is_verified is true)) then
    raise exception 'Active verified job seeker required';
  end if;
  return new;
end;
$$;

-- Only an employer or organisation may create a funded job. The job and its
-- reserve are inserted in one transaction so an unfunded listing cannot leak.
drop trigger if exists check_job_poster on public.jobs;
create or replace function public.check_job_poster()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.users where id = new.client_id
      and account_status = 'active' and verification_status = 'verified'
      and user_type in ('employer','organisation')) then
    raise exception 'Active verified employer or organisation required';
  end if;
  return new;
end;
$$;
create trigger check_job_poster before insert on public.jobs
for each row execute function public.check_job_poster();

create or replace function public.wallet_publish_job(p_ticket uuid, p_job jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := wallet_private.require_access(p_ticket);
  job_id uuid := (p_job->>'id')::uuid;
  budget numeric(10,2) := (p_job->>'budget')::numeric;
  job_type text := p_job->>'job_type';
  deadline_at timestamptz := (p_job->>'deadline')::timestamptz;
  lat double precision := nullif(p_job->>'latitude','')::double precision;
  lon double precision := nullif(p_job->>'longitude','')::double precision;
  existing public.jobs%rowtype;
begin
  select * into existing from public.jobs where id=job_id and client_id=uid;
  if found then
    if existing.status='open' and existing.title=trim(p_job->>'title')
        and existing.description=trim(p_job->>'description') and existing.category=p_job->>'category'
        and existing.budget=budget and existing.deadline=deadline_at
        and existing.job_type=job_type
        and existing.location is not distinct from nullif(trim(p_job->>'location'),'')
        and existing.latitude is not distinct from lat and existing.longitude is not distinct from lon
        and coalesce(existing.images,'{}'::text[])=array(
          select jsonb_array_elements_text(coalesce(p_job->'images','[]'::jsonb)))
        and exists(select 1 from public.job_reservations
        where job_reservations.job_id=existing.id and client_id=uid and status='held'
          and original_amount=existing.budget) then return existing.id; end if;
    raise exception 'This job draft was already used';
  end if;
  if job_id is null or coalesce(length(trim(p_job->>'title')),0) not between 5 and 255
      or coalesce(length(trim(p_job->>'description')),0) not between 20 and 12000
      or job_type not in ('digital','physical') or budget is null or budget <= 0
      or budget <> round(budget,2) or deadline_at <= now() or deadline_at > now()+interval '999 days'
      or (job_type='physical' and (coalesce(length(trim(p_job->>'location')),0)=0
          or lat is null or lon is null or abs(lat)>90 or abs(lon)>180))
      or (job_type='digital' and (p_job->>'location' is not null or p_job->>'latitude' is not null
          or p_job->>'longitude' is not null))
      or not exists(select 1 from public.categories c where c.name=p_job->>'category'
          and c.is_active and c.type in (job_type,'both')) then
    raise exception 'Invalid job details';
  end if;
  perform 1 from public.users where id=uid and account_status='active'
      and verification_status='verified' and user_type in ('employer','organisation')
      and balance >= budget for update;
  if not found then raise exception 'Insufficient funds or employer account unavailable'; end if;

  insert into public.jobs(id,client_id,title,description,category,budget,deadline,status,images,
      job_type,location,latitude,longitude,funding_status)
    values(job_id,uid,trim(p_job->>'title'),trim(p_job->>'description'),p_job->>'category',budget,
      deadline_at,'open',array(select jsonb_array_elements_text(coalesce(p_job->'images','[]'::jsonb))),
      job_type,nullif(trim(p_job->>'location'),''),lat,lon,'reserved');
  update public.users set balance=balance-budget,escrow_balance=coalesce(escrow_balance,0)+budget
    where id=uid;
  insert into public.job_reservations(job_id,client_id,original_amount)
    values(job_id,uid,budget);
  return job_id;
end;
$$;

-- Close/refund an unassigned job. The helper is also used by expiry cleanup.
create function wallet_private.refund_open_job(p_job uuid,p_actor uuid,p_admin boolean default false)
returns numeric language plpgsql security definer set search_path = '' as $$
declare j public.jobs%rowtype; r public.job_reservations%rowtype;
begin
  select * into strict j from public.jobs where id=p_job for update;
  if p_admin then
    if not public.is_admin(p_actor) then raise exception 'Admin required'; end if;
  elsif j.client_id is distinct from p_actor then raise exception 'Job owner required'; end if;
  if j.status <> 'open' or j.worker_id is not null then raise exception 'Only an unassigned open job can be cancelled'; end if;
  select * into r from public.job_reservations where job_id=j.id and status='held' for update;
  if found then
    perform 1 from public.users where id=r.client_id for update;
    update public.users set balance=balance+r.original_amount,
      escrow_balance=escrow_balance-r.original_amount where id=r.client_id
      and escrow_balance>=r.original_amount;
    if not found then raise exception 'Reserved balance needs reconciliation'; end if;
    update public.job_reservations set status='refunded',updated_at=now() where job_id=j.id;
    insert into public.transactions(sender_id,receiver_id,amount,type,status,reference)
      values(r.client_id,r.client_id,r.original_amount,'job_reservation_refund','completed','JOB-REFUND-'||j.id);
  end if;
  update public.jobs set status='cancelled',
    funding_status=case when found then 'refunded' else funding_status end,
    updated_at=now() where id=j.id;
  update public.job_applications set status='rejected',updated_at=now()
    where job_id=j.id and status='pending';
  return coalesce(r.original_amount,0);
end;
$$;

create function public.wallet_cancel_job(p_ticket uuid,p_job uuid)
returns numeric language plpgsql security definer set search_path = '' as $$
declare uid uuid:=wallet_private.require_access(p_ticket);
begin return wallet_private.refund_open_job(p_job,uid,false); end;
$$;

-- Legacy open jobs remain visible, but their owners must fund them before new
-- applications or hires can proceed.
create function public.wallet_fund_existing_job(p_ticket uuid,p_job uuid)
returns numeric language plpgsql security definer set search_path = '' as $$
declare
  uid uuid:=wallet_private.require_access(p_ticket);
  j public.jobs%rowtype;
begin
  select * into strict j from public.jobs where id=p_job and client_id=uid for update;
  if j.status<>'open' or j.deadline<=now() or j.worker_id is not null then raise exception 'Job is no longer open'; end if;
  if j.funding_status='reserved' and exists(select 1 from public.job_reservations where job_id=j.id and status='held') then
    return j.budget;
  end if;
  if j.funding_status<>'legacy' then raise exception 'Job cannot be funded'; end if;
  perform 1 from public.users where id=uid and account_status='active' and verification_status='verified'
    and user_type in ('employer','organisation') and balance>=j.budget for update;
  if not found then raise exception 'Insufficient funds or employer account unavailable'; end if;
  update public.users set balance=balance-j.budget,escrow_balance=coalesce(escrow_balance,0)+j.budget where id=uid;
  insert into public.job_reservations(job_id,client_id,original_amount) values(j.id,uid,j.budget);
  update public.jobs set funding_status='reserved',updated_at=now() where id=j.id;
  return j.budget;
end;
$$;

-- Hiring converts the full reserve into the selected bid's escrow and returns
-- the unspent portion to the employer in the same transaction.
create or replace function public.wallet_hire(p_ticket uuid,p_application_id uuid,p_expected_amount numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid:=wallet_private.require_access(p_ticket);
  listing public.jobs%rowtype;
  bid public.job_applications%rowtype;
  reserve public.job_reservations%rowtype;
  agreed numeric;
  fee_percent numeric;
  platform_fee numeric;
  order_id uuid:=gen_random_uuid();
begin
  select j.* into listing from public.jobs j join public.job_applications a on a.job_id=j.id
    where a.id=p_application_id and j.client_id=uid for update of j;
  if not found or listing.status<>'open' or listing.funding_status<>'reserved'
      or listing.deadline<=clock_timestamp() or listing.worker_id is not null then
    raise exception 'Job is unavailable';
  end if;
  select * into strict bid from public.job_applications where id=p_application_id
    and job_id=listing.id and status='pending' for update;
  agreed:=coalesce(bid.bid_amount,listing.budget);
  if bid.applicant_id=uid or agreed is distinct from p_expected_amount or agreed<=0
      or agreed>listing.budget or agreed='NaN'::numeric then raise exception 'Bid is outside the reserved budget'; end if;
  select * into strict reserve from public.job_reservations
    where job_id=listing.id and client_id=uid and status='held' for update;
  if reserve.original_amount<agreed then raise exception 'Job reserve is too small'; end if;
  if not exists(select 1 from public.users where id=uid and account_status='active'
      and verification_status='verified' and user_type in ('employer','organisation')) then
    raise exception 'Employer account unavailable';
  end if;
  if not exists(select 1 from public.users where id=bid.applicant_id and account_status='active'
      and user_type='job_seeker' and (listing.job_type<>'physical' or is_verified is true)) then
    raise exception 'Applicant is not eligible';
  end if;
  select coalesce(value::numeric,0) into fee_percent from public.platform_config where key='platform_fee_percent';
  fee_percent:=coalesce(fee_percent,0);
  if fee_percent<0 or fee_percent>100 then raise exception 'Platform fee configuration is invalid'; end if;
  platform_fee:=round(agreed*fee_percent/100,2);

  -- Release the full posting hold, then create the actual worker escrow.
  update public.users set balance=balance+reserve.original_amount,
    escrow_balance=escrow_balance-reserve.original_amount where id=uid
      and escrow_balance>=reserve.original_amount;
  if not found then raise exception 'Reserved balance needs reconciliation'; end if;
  update public.job_reservations set status='converted',updated_at=now() where job_id=listing.id;
  insert into public.orders(id,buyer_id,seller_id,job_id,amount,fee,status)
    values(order_id,uid,bid.applicant_id,listing.id,agreed,platform_fee,'in_progress');
  insert into public.transactions(sender_id,receiver_id,amount,type,status,order_id,reference)
    values(uid,bid.applicant_id,agreed,'escrow','pending',order_id,'JOB-'||listing.id);
  update public.jobs set worker_id=bid.applicant_id,status='in_progress',funding_status='converted',updated_at=now() where id=listing.id;
  update public.job_applications set status='accepted',updated_at=now() where id=bid.id;
  update public.job_applications set status='rejected',updated_at=now()
    where job_id=listing.id and status='pending' and id<>bid.id;
end;
$$;

-- Unassigned jobs are expired/refunded by the existing scheduled cleanup function.
create function public.wallet_expire_open_jobs()
returns integer language plpgsql security definer set search_path = '' as $$
declare r record; count_expired integer:=0;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'Service role required'; end if;
  for r in select id,client_id from public.jobs where status='open' and worker_id is null
      and deadline<=now() order by deadline for update skip locked loop
    perform wallet_private.refund_open_job(r.id,r.client_id,false);
    count_expired:=count_expired+1;
  end loop;
  return count_expired;
end;
$$;

-- Atomic, idempotent service booking with a stable key from the client.
alter table public.orders add column if not exists booking_key uuid;
create unique index if not exists orders_booking_key on public.orders(buyer_id,booking_key)
  where booking_key is not null;
drop function if exists public.wallet_book_service(uuid,uuid,text);
create function public.wallet_book_service(p_ticket uuid,p_service uuid,p_details text,p_request uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  buyer uuid:=wallet_private.require_access(p_ticket);
  listing public.services%rowtype;
  prior public.orders%rowtype;
  order_id uuid:=gen_random_uuid();
  fee_percent numeric;
  platform_fee numeric;
begin
  if p_request is null or coalesce(length(trim(p_details)),0) not between 10 and 1200 then
    raise exception 'Describe your request';
  end if;
  select * into prior from public.orders where buyer_id=buyer and booking_key=p_request;
  if found then
    if prior.service_id=p_service and prior.buyer_requirements=trim(p_details) then return prior.id; end if;
    raise exception 'Booking request key already used';
  end if;
  select * into strict listing from public.services where id=p_service and is_active and user_id<>buyer for update;
  if not exists(select 1 from public.users where id=buyer and account_status='active' and verification_status='verified')
      or not exists(select 1 from public.users where id=listing.user_id and account_status='active'
        and verification_status='verified' and user_type='job_seeker') then raise exception 'Verified active accounts required'; end if;
  perform id from public.users where id in (buyer,listing.user_id) order by id for update;
  select * into prior from public.orders where buyer_id=buyer and service_id=listing.id
    and buyer_requirements=trim(p_details) and status in ('in_progress','awaiting_approval')
    order by created_at desc limit 1;
  if found then return prior.id; end if;
  if not exists(select 1 from public.users where id=buyer and balance>=listing.price) then raise exception 'Insufficient funds'; end if;
  select coalesce(value::numeric,0) into fee_percent from public.platform_config where key='platform_fee_percent';
  fee_percent:=coalesce(fee_percent,0);
  if fee_percent<0 or fee_percent>100 then raise exception 'Platform fee configuration is invalid'; end if;
  platform_fee:=round(listing.price*fee_percent/100,2);
  insert into public.orders(id,buyer_id,seller_id,service_id,amount,fee,status,buyer_requirements,booking_key)
    values(order_id,buyer,listing.user_id,listing.id,listing.price,platform_fee,'pending',trim(p_details),p_request);
  insert into public.transactions(sender_id,receiver_id,amount,type,status,order_id,reference)
    values(buyer,listing.user_id,listing.price,'escrow','pending',order_id,'SERVICE-'||order_id);
  return order_id;
end;
$$;

-- Work must be submitted before the buyer can release escrow.
create function public.wallet_submit_work(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare ord public.orders%rowtype;
begin
  select * into strict ord from public.orders where id=p_order and seller_id=auth.uid()
    and (job_id is not null or service_id is not null) for update;
  if ord.status='awaiting_approval' then return; end if;
  if ord.status<>'in_progress' or not exists(select 1 from public.transactions
      where order_id=ord.id and type='escrow' and status='pending') then raise exception 'Work cannot be submitted'; end if;
  update public.orders set status='awaiting_approval',updated_at=now() where id=ord.id;
end;
$$;

create function public.wallet_cancel_service(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare ord public.orders%rowtype;
begin
  select * into strict ord from public.orders where id=p_order and service_id is not null
    and auth.uid() in (buyer_id,seller_id) for update;
  if ord.status='cancelled' then return; end if;
  if ord.status<>'pending' or exists(select 1 from public.disputes where order_id=ord.id
      and status in ('open','under_review')) then raise exception 'Service order cannot be cancelled now'; end if;
  update public.transactions set status='cancelled',updated_at=now()
    where order_id=ord.id and type='escrow' and status='pending';
  if not found then raise exception 'Escrow hold not found'; end if;
  update public.orders set status='cancelled',updated_at=now() where id=ord.id;
end;
$$;

create function public.wallet_accept_service(p_order uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare ord public.orders%rowtype;
begin
  select * into strict ord from public.orders where id=p_order and seller_id=auth.uid()
      and service_id is not null for update;
  if ord.status='in_progress' then return; end if;
  if ord.status<>'pending' or not exists(select 1 from public.users where id=ord.seller_id
      and account_status='active' and verification_status='verified' and user_type='job_seeker')
      or not exists(select 1 from public.transactions where order_id=ord.id and type='escrow' and status='pending') then
    raise exception 'Service booking cannot be accepted';
  end if;
  update public.orders set status='in_progress',updated_at=now() where id=ord.id;
  update public.services set total_orders=coalesce(total_orders,0)+1,updated_at=now() where id=ord.service_id;
end;
$$;

-- The buyer may release either kind of order after work submission. The RPC is
-- idempotent so a lost response cannot lead to a second settlement.
create or replace function public.wallet_release(p_ticket uuid,p_order uuid,p_expected numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid:=wallet_private.require_access(p_ticket);
  ord public.orders%rowtype;
  hold public.transactions%rowtype;
begin
  select * into strict ord from public.orders where id=p_order and buyer_id=uid
      and (job_id is not null or service_id is not null) for update;
  if ord.status='completed' then
    if exists(select 1 from public.transactions where order_id=ord.id and type='escrow_release' and status='completed') then return; end if;
    raise exception 'Completed order has no release ledger entry';
  end if;
  if ord.status<>'awaiting_approval' or ord.amount is distinct from p_expected
      or coalesce(ord.fee,0)<0 or coalesce(ord.fee,0)>ord.amount
      or (ord.job_id is not null and not exists(select 1 from public.jobs where id=ord.job_id
        and status='in_progress' and worker_id=ord.seller_id and client_id=uid))
      or exists(select 1 from public.disputes where order_id=ord.id and status in ('open','under_review')) then
    raise exception 'Release unavailable';
  end if;
  select * into strict hold from public.transactions where order_id=ord.id and type='escrow'
      and status='pending' and sender_id=uid and receiver_id=ord.seller_id and amount=ord.amount for update;
  perform id from public.users where id in (uid,ord.seller_id) order by id for update;
  if (select count(*) from public.users where id in (uid,ord.seller_id) and escrow_balance>=hold.amount)<>2 then
    raise exception 'Check reserved balances';
  end if;
  if ord.job_id is not null then
    update public.jobs set status='completed',updated_at=now() where id=ord.job_id
      and client_id=uid and worker_id=ord.seller_id and status='in_progress';
    if not found then raise exception 'Job no longer active'; end if;
  end if;
  update public.transactions set type='escrow_release',status='completed',fee=coalesce(ord.fee,0),updated_at=now()
    where id=hold.id;
  update public.orders set status='completed',updated_at=now() where id=ord.id;
  insert into public.notifications(user_id,type,title,body,data)
    values(ord.seller_id,'payment','Payment released','Your earnings are available in your wallet.',
      jsonb_build_object('order_id',ord.id,'job_id',ord.job_id,'service_id',ord.service_id));
end;
$$;

-- A dispute remains available after a provider submits work for review.
create or replace function wallet_private.open_case() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.orders where id=new.order_id and auth.uid() in (buyer_id,seller_id)
    and status in ('in_progress','awaiting_approval','disputed') for update;
  if not found or auth.uid() is distinct from new.raised_by
      or length(trim(new.reason)) not between 3 and 100 or length(trim(new.description)) not between 10 and 2000
      or not exists(select 1 from public.transactions where order_id=new.order_id and type='escrow' and status='pending')
      or exists(select 1 from public.disputes where order_id=new.order_id and status in ('open','under_review')) then
    raise exception 'Dispute unavailable';
  end if;
  new.status:='open'; new.resolution_summary:=null; new.resolved_at:=null; new.created_at:=now();
  return new;
end;
$$;

create or replace function public.wallet_summary(p_ticket uuid,p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid:=wallet_private.require_access(p_ticket);
begin
  return jsonb_build_object(
    'available',(select coalesce(balance,0) from public.users where id=uid),
    'held',(select coalesce(escrow_balance,0) from public.users where id=uid),
    'minDeposit',coalesce((select value::numeric from public.platform_config where key='min_deposit_amount'),10),
    'minWithdrawal',coalesce((select value::numeric from public.platform_config where key='min_withdrawal_amount'),50),
    'banks',coalesce((select jsonb_agg(name order by name) from public.supported_banks where is_active),'[]'),
    'activity',coalesce((select jsonb_agg(t) from (
      select id,amount,fee,type,status,reference,created_at,updated_at,sender_id=uid as outgoing
        from public.transactions where sender_id=uid or receiver_id=uid
        order by updated_at desc,id desc limit 21 offset greatest(0,p_offset)
    ) t),'[]'),
    'escrows',coalesce((select jsonb_agg(e) from (
      select t.id,t.amount,t.sender_id=uid as outgoing,o.id as order_id,o.fee,
        j.id as job_id,coalesce(j.title,s.title,'Order') as title,
        exists(select 1 from public.disputes d where d.order_id=o.id and d.status in ('open','under_review')) as disputed,
        (o.status='awaiting_approval' and o.buyer_id=uid
          and ((o.job_id is not null and j.status='in_progress' and j.worker_id=o.seller_id) or o.service_id is not null)
          and not exists(select 1 from public.disputes d where d.order_id=o.id and d.status in ('open','under_review'))) as releasable,
        false as reservation
      from public.transactions t join public.orders o on o.id=t.order_id
        left join public.jobs j on j.id=o.job_id left join public.services s on s.id=o.service_id
      where (t.sender_id=uid or t.receiver_id=uid) and t.type='escrow' and t.status='pending'
      union all
      select r.job_id as id,r.original_amount as amount,true as outgoing,null::uuid as order_id,
        0::numeric as fee,j.id as job_id,j.title,false as disputed,false as releasable,true as reservation
      from public.job_reservations r join public.jobs j on j.id=r.job_id
      where r.client_id=uid and r.status='held'
      order by id desc
    ) e),'[]'),
    'withdrawals',coalesce((select jsonb_agg(w) from (
      select id,amount,bank_name,right(account_number,4) as ending,status,rejection_reason,created_at
        from public.withdrawal_requests where user_id=uid order by created_at desc limit 30
    ) w),'[]'),
    'payments',coalesce((select jsonb_agg(p) from (
      select id,amount,status,created_at from public.payments where user_id=uid order by created_at desc limit 15
    ) p),'[]')
  );
end;
$$;

-- Prevent direct table writes from bypassing the settlement RPCs.
drop policy if exists "Users can insert their own jobs" on public.jobs;
drop policy if exists "Users can update their own jobs" on public.jobs;
drop policy if exists "Users can delete their own jobs" on public.jobs;
revoke insert,update,delete on public.jobs from anon,authenticated;
grant select on public.jobs to anon,authenticated;
drop policy if exists "Buyers can create orders" on public.orders;
drop policy if exists "Users can update their own orders" on public.orders;
drop policy if exists "Users can delete their own orders" on public.orders;
revoke insert,update,delete on public.orders from anon,authenticated;
grant select on public.orders to authenticated;
-- Retire the legacy Flutter RPCs that could hire without a wallet ticket or a
-- posting reserve. The current client uses wallet_hire instead.
revoke all on function public.accept_job_escrow(uuid),public.hire_job_applicant(uuid,numeric)
  from public,anon,authenticated;

create function public.wallet_admin_job_action(p_job uuid,p_action text)
returns void language plpgsql security definer set search_path = '' as $$
declare j public.jobs%rowtype;
begin
  if not (public.is_admin() or public.is_admin(auth.uid())) then raise exception 'Admin required'; end if;
  if p_action='hide' then
    perform wallet_private.refund_open_job(p_job,auth.uid(),true);
    return;
  elsif p_action='delete' then
    select * into strict j from public.jobs where id=p_job for update;
    if j.status not in ('cancelled') or exists(select 1 from public.job_reservations
        where job_id=j.id and status='held') or exists(select 1 from public.orders where job_id=j.id) then
      raise exception 'Only an unreserved cancelled job with no orders can be deleted';
    end if;
    delete from public.jobs where id=j.id;
    return;
  end if;
  raise exception 'Unknown job action';
end;
$$;

-- A parent job cannot be deleted while any financial order or held reserve exists.
create function wallet_private.guard_job_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists(select 1 from public.job_reservations where job_id=old.id and status='held')
      or exists(select 1 from public.orders where job_id=old.id) then
    raise exception 'Resolve the job reserve and payment history before deletion';
  end if;
  return old;
end;
$$;
create trigger guard_job_delete before delete on public.jobs
for each row execute function wallet_private.guard_job_delete();

create or replace function wallet_private.guard_service_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.users where id=new.user_id and user_type='job_seeker'
      and account_status='active' and verification_status='verified') then
    raise exception 'Only active verified job seekers can offer services';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_service_owner on public.services;
create trigger guard_service_owner before insert or update of user_id on public.services
for each row execute function wallet_private.guard_service_owner();

-- A user may choose a role during onboarding but cannot self-promote between
-- employer, organisation and job seeker after completing that choice.
create function wallet_private.guard_marketplace_role() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.user_type is distinct from old.user_type and current_user in ('anon','authenticated')
      and not (public.is_admin() or public.is_admin(auth.uid()))
      and not (old.user_type='viewer' and not coalesce(old.is_onboarding_completed,false)
        and new.user_type in ('job_seeker','employer','organisation')) then
    raise exception 'Use an approved role change flow';
  end if;
  return new;
end;
$$;
drop trigger if exists guard_marketplace_role on public.users;
create trigger guard_marketplace_role before update of user_type on public.users
for each row execute function wallet_private.guard_marketplace_role();

revoke all on function public.wallet_publish_job(uuid,jsonb),public.wallet_cancel_job(uuid,uuid),
  public.wallet_fund_existing_job(uuid,uuid),
  public.wallet_expire_open_jobs(),public.wallet_hire(uuid,uuid,numeric),
  public.wallet_book_service(uuid,uuid,text,uuid),public.wallet_submit_work(uuid),
  public.wallet_cancel_service(uuid),public.wallet_accept_service(uuid),public.wallet_release(uuid,uuid,numeric),
  public.wallet_admin_job_action(uuid,text) from public,anon;
grant execute on function public.wallet_publish_job(uuid,jsonb),public.wallet_cancel_job(uuid,uuid),
  public.wallet_fund_existing_job(uuid,uuid),
  public.wallet_hire(uuid,uuid,numeric),public.wallet_book_service(uuid,uuid,text,uuid),
  public.wallet_submit_work(uuid),public.wallet_cancel_service(uuid),public.wallet_accept_service(uuid),
  public.wallet_release(uuid,uuid,numeric),public.wallet_admin_job_action(uuid,text) to authenticated;
grant execute on function public.wallet_expire_open_jobs() to service_role;

commit;
