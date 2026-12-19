begin;
alter table public.orders add column if not exists buyer_requirements text;

create function public.wallet_book_service(p_ticket uuid,p_service uuid,p_details text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  buyer uuid:=wallet_private.require_access(p_ticket);
  listing public.services%rowtype;
  order_id uuid:=gen_random_uuid();
begin
  if coalesce(length(trim(p_details)),0) not between 10 and 1200 then raise exception 'Describe your request'; end if;
  select * into strict listing from public.services where id=p_service and is_active and user_id<>buyer for update;
  if not exists(select 1 from public.users where id=buyer and account_status='active' and verification_status='verified')
    or not exists(select 1 from public.users where id=listing.user_id and account_status='active') then raise exception 'Verified active account required'; end if;
  perform id from public.users where id in (buyer,listing.user_id) order by id for update;
  if not exists(select 1 from public.users where id=buyer and balance>=listing.price) then raise exception 'Insufficient funds'; end if;
  insert into public.orders(id,buyer_id,seller_id,service_id,amount,status,buyer_requirements)
    values(order_id,buyer,listing.user_id,listing.id,listing.price,'in_progress',trim(p_details));
  insert into public.transactions(sender_id,receiver_id,amount,type,status,order_id,reference)
    values(buyer,listing.user_id,listing.price,'escrow','pending',order_id,'SERVICE-'||order_id);
  update public.services set total_orders=coalesce(total_orders,0)+1,updated_at=now() where id=listing.id;
  return order_id;
end;
$$;
revoke all on function public.wallet_book_service(uuid,uuid,text) from public,anon;
grant execute on function public.wallet_book_service(uuid,uuid,text) to authenticated;
commit;
