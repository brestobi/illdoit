create or replace function public.admin_adjust_wallet(
  p_user uuid,
  p_available numeric,
  p_held numeric,
  p_reason text
) returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  old_available numeric;
  old_held numeric;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_available < 0 or p_held < 0 or nullif(trim(p_reason), '') is null then
    raise exception 'Enter non-negative balances and an adjustment reason';
  end if;
  select balance, escrow_balance into strict old_available, old_held
    from public.users where id=p_user for update;
  update public.users set balance=p_available, escrow_balance=p_held, updated_at=now()
    where id=p_user;
  insert into public.admin_audit_logs(admin_id,action,target_table,target_id,old_data,new_data)
    values(auth.uid(),'wallet.adjusted','users',p_user,
      jsonb_build_object('balance',old_available,'escrow_balance',old_held),
      jsonb_build_object('balance',p_available,'escrow_balance',p_held,'reason',left(trim(p_reason),500)));
end
$$;

revoke all on function public.admin_adjust_wallet(uuid,numeric,numeric,text) from public, anon;
grant execute on function public.admin_adjust_wallet(uuid,numeric,numeric,text) to authenticated;
