-- Keep application checks and wallet reservation in the same transaction as hiring.
begin;

-- The shared verification trigger also references NEW.user_id. A job has
-- client_id instead, so use a job-specific trigger for both inserts and edits.
create function public.check_job_poster()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.users
    where id = new.client_id and account_status = 'active' and verification_status = 'verified'
  ) then
    raise exception 'Verification required: use an active verified account to post a job';
  end if;
  return new;
end;
$$;
drop trigger if exists check_can_post_before_insert_jobs on public.jobs;
drop trigger if exists check_can_post_before_update_jobs on public.jobs;
create trigger check_job_poster before insert or update on public.jobs
for each row execute function public.check_job_poster();

create function public.validate_job_application()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  listing public.jobs%rowtype;
begin
  -- Serialize new bids with the owner's decision to close this job.
  select * into listing from public.jobs where id = new.job_id for share;
  if not found or listing.status is distinct from 'open' or listing.deadline <= clock_timestamp()
     or listing.client_id = new.applicant_id then
    raise exception 'Job is not accepting applications';
  end if;
  if new.status is distinct from 'pending' or coalesce(new.bid_amount, listing.budget) <= 0
     or coalesce(new.bid_amount, listing.budget) = 'NaN'::numeric then
    raise exception 'Invalid application';
  end if;
  if not exists (
    select 1 from public.users where id = new.applicant_id and account_status = 'active'
      and (listing.job_type is distinct from 'physical' or is_verified is true)
  ) then
    raise exception 'Applicant is not eligible';
  end if;
  return new;
end;
$$;

create trigger validate_job_application before insert on public.job_applications
for each row execute function public.validate_job_application();

-- A decision cannot change the bid, job or applicant. Acceptance goes through escrow.
revoke update on public.job_applications from public, anon, authenticated;
grant update (status, updated_at) on public.job_applications to authenticated;
drop policy if exists "Users can update their own applications" on public.job_applications;
create policy "Withdraw pending application" on public.job_applications
  for update to authenticated
  using (applicant_id = auth.uid() and status = 'pending')
  with check (applicant_id = auth.uid() and status = 'withdrawn');
create policy "Decline pending application" on public.job_applications
  for update to authenticated
  using (status = 'pending' and exists (
    select 1 from public.jobs j where j.id = job_id and j.client_id = auth.uid()
  ))
  with check (status = 'rejected' and exists (
    select 1 from public.jobs j where j.id = job_id and j.client_id = auth.uid()
  ));

-- Reuse the existing order and escrow ledger logic only after locking and checking the bid.
alter function public.accept_job_escrow(uuid) rename to reserve_job_escrow_internal;
revoke all on function public.reserve_job_escrow_internal(uuid) from public, anon, authenticated;

create function public.hire_job_applicant(p_application_id uuid, p_expected_amount numeric)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  listing public.jobs%rowtype;
  bid public.job_applications%rowtype;
  agreed numeric;
begin
  select j.* into listing from public.jobs j
    join public.job_applications a on a.job_id = j.id
    where a.id = p_application_id and j.client_id = auth.uid()
    for update of j;
  if not found or listing.status is distinct from 'open' or listing.deadline <= clock_timestamp()
      or listing.worker_id is not null then
    raise exception 'Job is unavailable';
  end if;
  select * into bid from public.job_applications
    where id = p_application_id and job_id = listing.id and status = 'pending' for update;
  if not found or bid.applicant_id = listing.client_id then
    raise exception 'Application is no longer available';
  end if;
  agreed := coalesce(bid.bid_amount, listing.budget);
  if agreed is distinct from p_expected_amount or agreed <= 0 or agreed = 'NaN'::numeric then
    raise exception 'Bid changed or invalid';
  end if;

  -- Lock both balances in a stable order, including hires on different jobs.
  perform id from public.users where id in (listing.client_id, bid.applicant_id) order by id for update;
  if not exists (select 1 from public.users where id = listing.client_id
    and account_status = 'active' and verification_status = 'verified') then
    raise exception 'Account unavailable';
  end if;
  if not exists (select 1 from public.users where id = listing.client_id and balance >= agreed) then
    raise exception 'Insufficient funds';
  end if;
  if not exists (select 1 from public.users where id = bid.applicant_id
    and account_status = 'active' and (listing.job_type is distinct from 'physical' or is_verified is true)) then
    raise exception 'Applicant is not eligible';
  end if;

  perform public.reserve_job_escrow_internal(p_application_id);
  update public.jobs set worker_id = bid.applicant_id, updated_at = now() where id = listing.id;
  update public.job_applications set status = 'rejected', updated_at = now()
    where job_id = listing.id and status = 'pending' and id <> bid.id;
end;
$$;

-- Keep the Flutter API compatible while routing it through the same checks.
create function public.accept_job_escrow(p_application_id uuid)
returns void language sql security invoker set search_path = ''
as $$
  select public.hire_job_applicant(p_application_id, (
    select coalesce(a.bid_amount, j.budget) from public.job_applications a
    join public.jobs j on j.id = a.job_id where a.id = p_application_id
  ));
$$;

revoke all on function public.hire_job_applicant(uuid, numeric), public.accept_job_escrow(uuid) from public, anon;
grant execute on function public.hire_job_applicant(uuid, numeric), public.accept_job_escrow(uuid) to authenticated;

commit;
