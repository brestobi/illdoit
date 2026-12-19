begin;
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon,authenticated,public;

create function public.wallet_summary(p_ticket uuid,p_offset integer default 0)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := wallet_private.require_access(p_ticket);
begin
  return jsonb_build_object(
    'available',(select coalesce(balance,0) from public.users where id=uid),
    'held',(select coalesce(escrow_balance,0) from public.users where id=uid),
    'minDeposit',coalesce((select value::numeric from public.platform_config where key='min_deposit_amount'),10),
    'minWithdrawal',coalesce((select value::numeric from public.platform_config where key='min_withdrawal_amount'),50),
    'banks',coalesce((select jsonb_agg(name order by name) from public.supported_banks where is_active),'[]'),
    'activity',coalesce((select jsonb_agg(t) from (
      select id,amount,fee,type,status,reference,created_at,updated_at, sender_id=uid as outgoing
      from public.transactions where sender_id=uid or receiver_id=uid
      order by updated_at desc,id desc limit 21 offset greatest(0,p_offset)
    ) t),'[]'),
    'escrows',coalesce((select jsonb_agg(e) from (
      select t.id,t.amount,t.sender_id=uid as outgoing,o.id as order_id,o.fee,
        j.id as job_id,coalesce(j.title,s.title,'Order') as title,
        exists(select 1 from public.disputes d where d.order_id=o.id and d.status in ('open','under_review')) as disputed,
        (o.status='in_progress' and j.status='in_progress' and j.worker_id=o.seller_id
          and o.buyer_id=uid and not exists(select 1 from public.disputes d
            where d.order_id=o.id and d.status in ('open','under_review'))) as releasable
      from public.transactions t join public.orders o on o.id=t.order_id
        left join public.jobs j on j.id=o.job_id left join public.services s on s.id=o.service_id
      where (t.sender_id=uid or t.receiver_id=uid) and t.type='escrow' and t.status='pending'
      order by t.created_at desc
    ) e),'[]'),
    'withdrawals',coalesce((select jsonb_agg(w) from (
      select id,amount,bank_name,right(account_number,4) as ending,status,rejection_reason,created_at
      from public.withdrawal_requests where user_id=uid order by created_at desc limit 30
    ) w),'[]'),
    'payments',coalesce((select jsonb_agg(p) from (
      select id,amount,status,created_at from public.payments
      where user_id=uid order by created_at desc limit 15
    ) p),'[]')
  );
end;
$$;
revoke all on function public.wallet_summary(uuid,integer) from public,anon;
grant execute on function public.wallet_summary(uuid,integer) to authenticated;

-- Deposits credit the account through the existing balance trigger exactly once.
create unique index wallet_payment_credit on public.transactions(payment_id)
  where type = 'deposit' and payment_id is not null;
create or replace function public.handle_payment_success() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status='successful' and old.status is distinct from 'successful' then
    if new.amount <= 0 or new.currency is distinct from 'ZAR' then raise exception 'Invalid deposit'; end if;
    insert into public.transactions(sender_id,receiver_id,amount,type,status,reference,payment_id)
      select new.user_id,new.user_id,new.amount,'deposit','completed','Payment Ref: ' || new.reference,new.id
      where not exists (select 1 from public.transactions where reference='Payment Ref: ' || new.reference)
      on conflict (payment_id) where type='deposit' and payment_id is not null do nothing;
  end if;
  return new;
end;
$$;
commit;
