begin;

create unique index wallet_checkout_id on public.payments(external_id) where external_id is not null;
alter table public.transactions add column withdrawal_id uuid unique references public.withdrawal_requests(id);
create index wallet_sender_history on public.transactions(sender_id, created_at desc);
create index wallet_receiver_history on public.transactions(receiver_id, created_at desc);

-- At wallet cutover every reservation must present a live, session-bound ticket.
revoke execute on function public.hire_job_applicant(uuid,numeric), public.accept_job_escrow(uuid)
  from public,anon,authenticated;
create function public.wallet_hire(p_ticket uuid, p_application_id uuid, p_expected_amount numeric)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform wallet_private.require_access(p_ticket);
  perform public.hire_job_applicant(p_application_id,p_expected_amount);
end;
$$;
revoke all on function public.wallet_hire(uuid,uuid,numeric) from public,anon;
grant execute on function public.wallet_hire(uuid,uuid,numeric) to authenticated;

-- Participants must not be able to edit job fees, parties or status outside escrow.
alter policy "Users can update their own orders" on public.orders
  using (job_id is null and auth.uid() in (buyer_id, seller_id))
  with check (job_id is null and auth.uid() in (buyer_id, seller_id));

-- Settlement alone changes a hold. Direct inserts cannot reserve arbitrary amounts.
drop policy if exists "Users can create withdrawal requests" on public.withdrawal_requests;
drop trigger if exists check_can_post_before_insert_withdrawals on public.withdrawal_requests;
drop trigger if exists check_can_post_before_update_withdrawals on public.withdrawal_requests;

create function public.wallet_withdraw(p_ticket uuid, p_id uuid, p_amount numeric, p_bank text,
  p_holder text, p_number text, p_branch text, p_kind text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := wallet_private.require_access(p_ticket);
  available numeric;
  minimum numeric := coalesce((select value::numeric from public.platform_config where key='min_withdrawal_amount'),50);
begin
  select balance into available from public.users where id = uid and verification_status = 'verified'
    and account_status = 'active' for update;
  if not found then raise exception 'Verification required'; end if;
  if exists(select 1 from public.withdrawal_requests where id = p_id and user_id = uid
    and amount = p_amount and bank_name = p_bank and account_holder = trim(p_holder)
    and account_number = p_number and branch_code = p_branch and account_type = p_kind)
    then return p_id; end if;
  if p_amount is null or p_amount <= 0 or p_amount < minimum or p_amount > coalesce(available,0)
    or p_amount <> round(p_amount,2) then raise exception 'Check your amount and available funds'; end if;
  if not exists(select 1 from public.supported_banks where name = p_bank and is_active)
    or coalesce(length(trim(p_holder)),0) not between 2 and 255
    or coalesce(p_number,'') !~ '^[0-9]{5,20}$' or coalesce(p_branch,'') !~ '^[0-9]{6}$'
    or coalesce(p_kind,'') not in ('Savings','Current') then raise exception 'Check bank details'; end if;
  insert into public.withdrawal_requests(id,user_id,amount,bank_name,account_holder,account_number,branch_code,account_type,status)
    values(p_id,uid,p_amount,p_bank,trim(p_holder),p_number,p_branch,p_kind,'pending');
  insert into public.transactions(sender_id,receiver_id,amount,type,status,reference,withdrawal_id)
    values(uid,uid,p_amount,'withdrawal','pending','WD-' || p_id,p_id);
  return p_id;
end;
$$;

create function wallet_private.settle_withdrawal() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status is not distinct from new.status then return new; end if;
  if old.status is distinct from 'pending' or new.status is null or new.status not in ('processed','rejected')
    or not (public.is_admin() or public.is_admin(auth.uid())) then raise exception 'Invalid withdrawal decision'; end if;
  update public.transactions set status = case when new.status = 'processed' then 'completed' else 'cancelled' end,
    updated_at = now()
    where withdrawal_id = new.id and type = 'withdrawal' and status = 'pending'
      and amount = new.amount and sender_id = new.user_id;
  if not found then raise exception 'Reconcile the original pending hold before deciding this withdrawal'; end if;
  insert into public.notifications(user_id,type,title,body,data)
    values(new.user_id,'withdrawal','Withdrawal ' || new.status,
      case when new.status = 'processed' then 'Your bank payout was marked as processed.'
        else 'Your reserved funds are available again.' end,jsonb_build_object('withdrawal_id',new.id));
  return new;
end;
$$;
create trigger settle_wallet_withdrawal before update of status on public.withdrawal_requests
for each row execute function wallet_private.settle_withdrawal();

create or replace function public.approve_withdrawal_v1(p_withdrawal_id uuid, p_admin_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not (public.is_admin() or public.is_admin(auth.uid())) or p_admin_id is distinct from auth.uid() then raise exception 'Admin required'; end if;
  update public.withdrawal_requests set status='processed',updated_at=now()
    where id=p_withdrawal_id and status='pending';
  if not found then raise exception 'Withdrawal is not pending'; end if;
  insert into public.admin_audit_logs(admin_id,action,target_table,target_id)
    values(auth.uid(),'withdrawal.approved','withdrawal_requests',p_withdrawal_id);
end;
$$;

-- Use the existing order fee and the balance trigger. Only the client can
-- finish an active job, and an open dispute prevents release.
create function public.wallet_release(p_ticket uuid, p_order uuid, p_expected numeric)
returns void language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := wallet_private.require_access(p_ticket);
  ord public.orders%rowtype;
  hold public.transactions%rowtype;
begin
  select * into strict ord from public.orders where id = p_order and buyer_id = uid
    and job_id is not null and status = 'in_progress' for update;
  select * into strict hold from public.transactions where order_id = ord.id
    and type = 'escrow' and status = 'pending' and sender_id = uid and receiver_id = ord.seller_id for update;
  if hold.amount is distinct from p_expected or ord.amount <> hold.amount or hold.amount <= 0
    or coalesce(ord.fee,0) not between 0 and hold.amount or exists (
      select 1 from public.disputes where order_id = ord.id and status in ('open','under_review')
    ) then raise exception 'Release unavailable'; end if;
  perform id from public.users where id in (uid,ord.seller_id) order by id for update;
  if (select count(*) from public.users where id in (uid,ord.seller_id) and escrow_balance >= hold.amount) <> 2 then
    raise exception 'Check reserved balances'; end if;
  update public.jobs set status = 'completed', updated_at = now() where id = ord.job_id
    and client_id = uid and worker_id = ord.seller_id and status = 'in_progress';
  if not found then raise exception 'Job no longer active'; end if;
  update public.transactions set type='escrow_release',status='completed',fee=coalesce(ord.fee,0),updated_at=now()
    where id=hold.id;
  update public.orders set status='completed',updated_at=now() where id=ord.id;
  insert into public.notifications(user_id,type,title,body,data)
    values(ord.seller_id,'payment','Job payment released','Your earnings are available in your wallet.',
      jsonb_build_object('job_id',ord.job_id,'order_id',ord.id));
end;
$$;

-- Completed job logging runs under a caller with an empty search path.
create or replace function public.log_completed_job() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'completed' and old.status is distinct from 'completed' then
    insert into public.completed_jobs(job_id,title,category,budget,client_id,worker_id)
    values(new.id,new.title,new.category,new.budget,new.client_id,new.worker_id);
  end if;
  return new;
end;
$$;

-- An unavailable email hook must not roll back a financial decision.
create function wallet_private.wallet_email() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  secret text;
  endpoint text;
  base_url text;
begin
  if new.status is not distinct from old.status then return new; end if;
  if tg_table_name = 'orders' and new.status = 'completed' then endpoint := 'send_completion_email';
  elsif tg_table_name = 'withdrawal_requests' and new.status in ('processed','rejected') then endpoint := 'send_withdrawal_email';
  else return new; end if;
  select value into secret from public.app_secrets where key='webhook_secret';
  select value into base_url from public.app_secrets where key='supabase_url';
  if secret is not null and base_url is not null then
    perform net.http_post(url := rtrim(base_url,'/') || '/functions/v1/' || endpoint,
      headers := jsonb_build_object('Content-Type','application/json','x-webhook-secret',secret),
      body := jsonb_build_object('record',to_jsonb(new) - 'account_number' - 'branch_code'));
  end if;
  return new;
exception when others then
  raise warning 'Could not enqueue wallet email';
  return new;
end;
$$;
drop trigger if exists on_order_completed on public.orders;
drop trigger if exists on_withdrawal_status_change on public.withdrawal_requests;
create trigger on_order_completed after update of status on public.orders
  for each row execute function wallet_private.wallet_email();
create trigger on_withdrawal_status_change after update of status on public.withdrawal_requests
  for each row execute function wallet_private.wallet_email();

revoke all on function public.wallet_withdraw(uuid,uuid,numeric,text,text,text,text,text),
  public.wallet_release(uuid,uuid,numeric),public.approve_withdrawal_v1(uuid,uuid) from public,anon;
grant execute on function public.wallet_withdraw(uuid,uuid,numeric,text,text,text,text,text),
  public.wallet_release(uuid,uuid,numeric),public.approve_withdrawal_v1(uuid,uuid) to authenticated;
commit;
