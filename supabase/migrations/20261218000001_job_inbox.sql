begin;

create index if not exists messages_job_history on public.messages(job_id, created_at desc, id desc);
create index if not exists notifications_user_history on public.notifications(user_id, created_at desc, id desc);

do $$
declare
  relation text;
begin
  foreach relation in array array['messages', 'notifications', 'jobs'] loop
    if not exists (select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = relation) then
      execute format('alter publication supabase_realtime add table public.%I', relation);
    end if;
  end loop;
end;
$$;

-- Keep Flutter's result shape, but always bind the inbox to the signed-in account.
create or replace function public.get_job_conversations(p_user_id uuid)
returns table (
  other_user_id uuid, other_user_name text, other_user_avatar text, job_id uuid,
  job_title text, job_type text, job_status text, last_message text,
  last_message_at timestamptz, unread_count bigint
)
language sql stable security invoker set search_path = ''
as $$
  with threads as (
    select j.*, case when j.client_id = auth.uid() then j.worker_id else j.client_id end as peer
    from public.jobs j
    where p_user_id = auth.uid() and auth.uid() in (j.client_id, j.worker_id)
      and j.status = 'in_progress' and j.worker_id is not null
  )
  select t.peer, coalesce(p.display_name::text, 'Job partner'), p.avatar_url::text,
    t.id, t.title::text, t.job_type::text, t.status::text, coalesce(last.content, ''),
    last.created_at, coalesce(last.unread, 0)
  from threads t
  left join public.public_profiles p on p.id = t.peer
  left join lateral (
    select m.content, m.created_at,
      count(*) filter (where m.receiver_id = auth.uid() and m.is_read is not true) over () as unread
    from public.messages m where m.job_id = t.id
      and ((m.sender_id = t.peer and m.receiver_id = auth.uid())
        or (m.receiver_id = t.peer and m.sender_id = auth.uid()))
    order by m.created_at desc, m.id desc limit 1
  ) last on true
  order by coalesce(last.created_at, t.updated_at) desc, t.id;
$$;

-- Also protect inserts from other clients and check blocks in both directions.
create function public.check_job_chat()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  listing public.jobs%rowtype;
begin
  if auth.uid() is null then return new; end if;
  select * into listing from public.jobs where id = new.job_id for share;
  if not found or new.sender_id <> auth.uid() or listing.status is distinct from 'in_progress'
    or listing.worker_id is null or new.sender_id = new.receiver_id
    or new.sender_id not in (listing.client_id, listing.worker_id)
    or new.receiver_id not in (listing.client_id, listing.worker_id)
    or not exists (select 1 from public.users where id = auth.uid() and account_status = 'active')
    or exists (select 1 from public.user_blocks b
      where (b.blocker_id, b.blocked_id) in ((new.sender_id, new.receiver_id), (new.receiver_id, new.sender_id)))
    or (listing.job_type = 'physical'
      and extract(hour from clock_timestamp() at time zone 'Africa/Johannesburg') not between 7 and 15)
  then
    raise exception 'Messaging unavailable for this job' using errcode = '42501';
  end if;
  new.is_read := false;
  new.created_at := clock_timestamp();
  return new;
end;
$$;
create trigger check_job_chat before insert on public.messages
for each row execute function public.check_job_chat();

-- Limit direct updates from the Flutter client to receipts for incoming messages.
revoke update on public.messages from public, anon, authenticated;
grant update (is_read) on public.messages to authenticated;
create policy "Recipients can acknowledge messages" on public.messages
  for update to authenticated using (receiver_id = auth.uid())
  with check (receiver_id = auth.uid() and is_read);

-- A message arriving while the screen is rendering stays unread until it is loaded.
create function public.read_job_chat(p_job_id uuid, p_through uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  cutoff timestamptz;
begin
  select created_at into cutoff from public.messages where job_id = p_job_id
    and id = p_through and auth.uid() in (sender_id, receiver_id);
  if not found then return; end if;
  update public.messages m set is_read = true
    where m.job_id = p_job_id and m.receiver_id = auth.uid() and m.is_read is not true
      and (m.created_at, m.id) <= (cutoff, p_through);
  update public.notifications n set is_read = true
    where n.user_id = auth.uid() and n.type = 'chat' and n.is_read is not true
      and n.data->>'job_id' = p_job_id::text and exists (
        select 1 from public.messages m where m.job_id = p_job_id and m.receiver_id = auth.uid()
          and m.id::text = n.data->>'chat_id' and m.is_read
      );
end;
$$;
revoke execute on function public.get_job_conversations(uuid), public.read_job_chat(uuid, uuid) from public, anon;
grant execute on function public.get_job_conversations(uuid), public.read_job_chat(uuid, uuid) to authenticated;
commit;
