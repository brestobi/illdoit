-- The Auth identity owns a marketplace profile. Only the three marketplace
-- preferences may be supplied by a client. Google accounts choose after login.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  requested_type text := new.raw_user_meta_data->>'user_type';
  label text := coalesce(nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
                         nullif(btrim(new.raw_user_meta_data->>'display_name'), ''));
begin
  insert into public.users (
    id, email, phone, display_name, user_type, is_onboarding_completed, is_profile_public
  ) values (
    new.id, new.email, new.phone, left(coalesce(label, 'New member'), 255),
    case when requested_type in ('job_seeker', 'employer', 'organisation')
         then requested_type else 'viewer' end,
    false, false
  )
  on conflict (id) do nothing;
  return new;
end;
$$;
