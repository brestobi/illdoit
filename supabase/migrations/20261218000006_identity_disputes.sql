begin;
update storage.buckets set public=false where id='verification-docs';

-- Only the submission function or a reviewer may replace an identity packet.
create function wallet_private.guard_identity() returns trigger
language plpgsql set search_path='' as $$
begin
  if current_user in ('authenticated','anon') and not (public.is_admin() or public.is_admin(auth.uid()))
    and (new.verification_metadata is distinct from old.verification_metadata
      or new.verification_status is distinct from old.verification_status
      or new.id_number is distinct from old.id_number or new.real_name is distinct from old.real_name
      or new.verification_rejection_reason is distinct from old.verification_rejection_reason)
    then raise exception 'Use identity submission'; end if;
  return new;
end;
$$;
create trigger guard_identity before update on public.users for each row execute function wallet_private.guard_identity();

create function public.submit_identity(p_name text,p_number text,p_kind text,p_front text,p_back text,p_selfie text)
returns void language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  paths text[]:=array_remove(array[p_front,p_back,p_selfie],null);
begin
  if uid is null or coalesce(length(trim(p_name)),0) not between 2 and 150
    or coalesce(length(trim(p_number)),0) not between 4 and 50
    or not exists(select 1 from public.id_types where name=p_kind and is_active)
    or p_front is null or p_selfie is null or (p_kind ~* 'card|licen[cs]e' and p_back is null)
    or (select count(*) from storage.objects where bucket_id='verification-docs' and name=any(paths)
      and split_part(name,'/',1)=uid::text and owner_id=uid::text
      and metadata->>'mimetype' in ('image/jpeg','image/png')
      and (metadata->>'size')::bigint between 1 and 5242880) <> cardinality(paths)
  then raise exception 'Invalid identity documents'; end if;
  update public.users set real_name=trim(p_name),id_number=trim(p_number),
    verification_rejection_reason=null,verification_status='pending',updated_at=now(),
    verification_metadata=jsonb_build_object('id_type',p_kind,'id_front_url',p_front,
      'id_back_url',p_back,'selfie_url',p_selfie,'submitted_at',now())
    where id=uid and account_status='active' and coalesce(verification_status,'unverified') in ('unverified','rejected');
  if not found then raise exception 'Submission unavailable'; end if;
end;
$$;

-- Serialize new reports with wallet_release, which locks the same order first.
create function wallet_private.open_case() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform 1 from public.orders where id=new.order_id and auth.uid() in (buyer_id,seller_id)
    and status in ('in_progress','disputed') for update;
  if not found or auth.uid() is distinct from new.raised_by
    or length(trim(new.reason)) not between 3 and 100 or length(trim(new.description)) not between 10 and 2000
    or not exists(select 1 from public.transactions where order_id=new.order_id and type='escrow' and status='pending')
    or exists(select 1 from public.disputes where order_id=new.order_id and status in ('open','under_review'))
    then raise exception 'Dispute unavailable'; end if;
  new.status:='open';
  new.resolution_summary:=null;
  new.resolved_at:=null;
  new.created_at:=now();
  return new;
end;
$$;
create trigger open_escrow_case before insert on public.disputes for each row execute function wallet_private.open_case();

create function wallet_private.decide_case(case_id uuid,actor uuid,decision text,pay_worker boolean)
returns void language plpgsql security definer set search_path='' as $$
declare
  ord public.orders%rowtype;
  held public.transactions%rowtype;
begin
  if actor is distinct from auth.uid() or not (public.is_admin() or public.is_admin(auth.uid()))
    or nullif(trim(decision),'') is null then raise exception 'Admin decision required'; end if;
  select * into strict ord from public.orders where id=(select order_id from public.disputes where id=case_id)
    and status in ('in_progress','disputed') for update;
  perform 1 from public.disputes where id=case_id and order_id=ord.id and status in ('open','under_review') for update;
  if not found or exists(select 1 from public.disputes where order_id=ord.id and id<>case_id
    and status in ('open','under_review')) then raise exception 'Check active disputes'; end if;
  select * into strict held from public.transactions where order_id=ord.id and type='escrow' and status='pending'
    and sender_id=ord.buyer_id and receiver_id=ord.seller_id and amount=ord.amount for update;
  perform id from public.users where id in (ord.buyer_id,ord.seller_id) order by id for update;
  if held.amount<=0 or coalesce(ord.fee,0) not between 0 and held.amount or
    (select count(*) from public.users where id in (ord.buyer_id,ord.seller_id) and escrow_balance>=held.amount)<>2
    then raise exception 'Reconcile escrow'; end if;
  update public.transactions set type=case when pay_worker then 'escrow_release' else 'escrow' end,
    status=case when pay_worker then 'completed' else 'cancelled' end,
    fee=case when pay_worker then coalesce(ord.fee,0) else 0 end,updated_at=now() where id=held.id;
  update public.orders set status=case when pay_worker then 'completed' else 'cancelled' end,updated_at=now() where id=ord.id;
  update public.jobs set status=case when pay_worker then 'completed' else 'cancelled' end,updated_at=now()
    where id=ord.job_id and client_id=ord.buyer_id and worker_id=ord.seller_id and status in ('in_progress','disputed');
  if ord.job_id is not null and not found then raise exception 'Check job participants'; end if;
  update public.disputes set status='resolved',resolution_summary=decision,resolved_at=now(),updated_at=now() where id=case_id;
  insert into public.admin_audit_logs(admin_id,action,target_table,target_id)
    values(actor,case when pay_worker then 'dispute.release' else 'dispute.refund' end,'disputes',case_id);
end;
$$;

create or replace function public.resolve_dispute_release_v1(p_dispute_id uuid,p_admin_id uuid,p_resolution text)
returns void language sql security definer set search_path='' as $$
  select wallet_private.decide_case(p_dispute_id,p_admin_id,p_resolution,true);
$$;
create or replace function public.resolve_dispute_refund_v1(p_dispute_id uuid,p_admin_id uuid,p_resolution text)
returns void language sql security definer set search_path='' as $$
  select wallet_private.decide_case(p_dispute_id,p_admin_id,p_resolution,false);
$$;
revoke all on function public.submit_identity(text,text,text,text,text,text),
  public.resolve_dispute_release_v1(uuid,uuid,text),public.resolve_dispute_refund_v1(uuid,uuid,text) from public,anon;
grant execute on function public.submit_identity(text,text,text,text,text,text),
  public.resolve_dispute_release_v1(uuid,uuid,text),public.resolve_dispute_refund_v1(uuid,uuid,text) to authenticated;

-- Send minimal review notifications, even if optional email delivery is unavailable.
create function wallet_private.review_notice() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  endpoint text;
  payload jsonb;
  secret text;
  base_url text;
begin
  if tg_table_name='users' then
    if new.verification_status is not distinct from old.verification_status
      or new.verification_status not in ('verified','rejected','unverified') then return new; end if;
    insert into public.notifications(user_id,type,title,body,data)
      values(new.id,'verification','Identity review updated','Open your profile to see the result.','{}');
    if new.verification_status='unverified' then return new; end if;
    endpoint:='send_verification_email';
    payload:=jsonb_build_object('id',new.id,'verification_status',new.verification_status);
  else
    if tg_op='UPDATE' and new.status is not distinct from old.status then return new; end if;
    insert into public.notifications(user_id,type,title,body,data)
      select unnest(array[buyer_id,seller_id]),'dispute','Dispute '||replace(new.status,'_',' '),
        'Open wallet disputes for details.',jsonb_build_object('order_id',new.order_id)
        from public.orders where id=new.order_id;
    -- A case closed without a financial decision must not send a payout email.
    if new.status<>'resolved' or exists(select 1 from public.transactions where order_id=new.order_id
      and type='escrow' and status='pending') then return new; end if;
    endpoint:='send_dispute_email';
    payload:=to_jsonb(new)-'description';
  end if;
  begin
    select value into secret from public.app_secrets where key='webhook_secret';
    select value into base_url from public.app_secrets where key='supabase_url';
    if secret is not null and base_url is not null then
      perform net.http_post(url:=rtrim(base_url,'/')||'/functions/v1/'||endpoint,
        headers:=jsonb_build_object('Content-Type','application/json','x-webhook-secret',secret),
        body:=jsonb_build_object('record',payload));
    end if;
  exception when others then raise warning 'Could not queue review email';
  end;
  return new;
end;
$$;
drop trigger if exists on_verification_status_change on public.users;
create trigger on_verification_status_change after update of verification_status on public.users
  for each row execute function wallet_private.review_notice();
drop trigger if exists on_dispute_resolved on public.disputes;
create trigger on_dispute_resolved after insert or update of status on public.disputes
  for each row execute function wallet_private.review_notice();
commit;
