-- Application attachments and profile art use private storage. Visibility is
-- determined by a live application or the owner's current public profile.
begin;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('work-files','work-files',false,5242880,array['application/pdf','image/jpeg','image/png']);

create table public.profile_assets (
  id uuid primary key,
  user_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  kind text not null check (kind in ('cv','project','logo')),
  title text not null check (length(btrim(title)) between 1 and 100),
  description text not null default '' check (length(description) <= 500),
  extension text not null,
  object_key text generated always as (user_id::text || '/' || id::text || '.' || extension) stored,
  created_at timestamptz not null default now(),
  check (case when kind='cv' then extension='pdf' else extension in ('jpg','png') end),
  unique (object_key)
);
create unique index profile_assets_one_per_kind on public.profile_assets(user_id,kind) where kind <> 'project';
create index profile_assets_by_user on public.profile_assets(user_id,kind,created_at desc);

alter table public.job_applications add column cv_id uuid references public.profile_assets(id) on delete set null;
create index job_applications_cv on public.job_applications(cv_id) where cv_id is not null;

-- Clients may opt in only at submission, using their own existing document.
create function public.validate_application_cv() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.profile_assets p
    where p.id=new.cv_id and p.kind='cv' and p.user_id=new.applicant_id
      and p.user_id=auth.uid()
  ) then raise exception 'Choose your own current CV'; end if;
  return new;
end;
$$;
revoke all on function public.validate_application_cv() from public, anon, authenticated;
create trigger application_cv before insert on public.job_applications
  for each row when (new.cv_id is not null) execute function public.validate_application_cv();

alter table public.profile_assets enable row level security;
revoke all on public.profile_assets from public, anon, authenticated;
grant select on public.profile_assets to anon, authenticated;
grant insert (id,kind,title,description,extension), delete on public.profile_assets to authenticated;

create policy "Manage own file records" on public.profile_assets for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Add files for active profile" on public.profile_assets for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (
    select 1 from public.users u where u.id = (select auth.uid()) and u.account_status = 'active'
      and u.user_type = case when kind='logo' then 'organisation' else 'job_seeker' end
  ));
create policy "Remove own file records" on public.profile_assets for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "Published work and brand" on public.profile_assets for select to anon,authenticated
  using (kind in ('logo','project') and exists (
    select 1 from public.public_profiles p where p.id = profile_assets.user_id and p.is_profile_public
      and p.user_type = case when kind='logo' then 'organisation' else 'job_seeker' end
  ));
create policy "Read attached CV during review or active work" on public.profile_assets for select to authenticated
  using (kind='cv' and exists (
    select 1 from public.job_applications a join public.jobs j on j.id=a.job_id
      join public.users u on u.id=j.client_id
    where a.cv_id=profile_assets.id and a.applicant_id=profile_assets.user_id
      and j.client_id=(select auth.uid()) and u.account_status='active'
      and ((a.status='pending' and j.status='open' and j.deadline>now())
        or (a.status='accepted' and j.status='in_progress' and j.worker_id=a.applicant_id))
  ));

create policy "Upload to own work folder" on storage.objects for insert to authenticated
  with check (bucket_id='work-files' and (storage.foldername(name))[1]=(select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.](pdf|png|jpg)$'
    and exists (select 1 from public.users u where u.id=(select auth.uid())
      and u.account_status='active' and u.user_type in ('job_seeker','organisation')));
create policy "Read own work folder" on storage.objects for select to authenticated
  using (bucket_id='work-files' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy "View permitted profile files" on storage.objects for select to anon,authenticated
  using (bucket_id='work-files' and exists (
    select 1 from public.profile_assets p where p.object_key=objects.name
  ));
create policy "Delete unlinked work files" on storage.objects for delete to authenticated
  using (bucket_id='work-files' and (storage.foldername(name))[1]=(select auth.uid())::text
    and not exists (select 1 from public.profile_assets p where p.object_key=objects.name));

create table public.application_shortlists (
  application_id uuid primary key references public.job_applications(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index shortlist_by_owner on public.application_shortlists(user_id,created_at desc);
alter table public.application_shortlists enable row level security;
revoke all on public.application_shortlists from public, anon, authenticated;
grant select, insert (application_id), delete on public.application_shortlists to authenticated;
create policy "Only see my shortlist" on public.application_shortlists for select to authenticated
  using (user_id=(select auth.uid()));
create policy "Only remove my shortlist entries" on public.application_shortlists for delete to authenticated
  using (user_id=(select auth.uid()));
create policy "Only shortlist pending bids on my open jobs" on public.application_shortlists for insert to authenticated
  with check (user_id=(select auth.uid()) and exists (
    select 1 from public.job_applications a join public.jobs j on j.id=a.job_id
      join public.users u on u.id=j.client_id
    where a.id=application_shortlists.application_id and a.status='pending'
      and j.client_id=(select auth.uid()) and u.account_status='active'
      and j.status='open' and j.deadline>now()
  ));
commit;
