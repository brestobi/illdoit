-- Let authorized admins review application files and shortlist metadata.
begin;
create policy "Admin read work files" on public.profile_assets for select to authenticated
  using (public.is_admin() or public.is_admin((select auth.uid())));
create policy "Admin read application shortlists" on public.application_shortlists for select to authenticated
  using (public.is_admin() or public.is_admin((select auth.uid())));
commit;
