-- Notifications: the bell list and push — Supabase schema.
-- Run once in the Supabase SQL editor, after collaboration.sql,
-- guestbook_isolation.sql and memories.sql (it adds triggers to their
-- tables). Idempotent, so re-running it is safe.
--
-- How it fits together:
--   1. Triggers on the shared tables call notify_wedding() for the things
--      worth telling a partner about: the other partner completed a task,
--      added a guest, changed an RSVP, paid a vendor or moved the date; a
--      guest uploaded something; the partner joined.
--   2. notify_wedding() writes one row per recipient into notifications —
--      the bell list. A burst from the same person folds into one unread
--      row ("Airah added 3 guests") instead of one row, and one push, each.
--   3. A trigger on notifications asks the send-push Edge Function (via
--      pg_net) to deliver each new row to the recipient's phones through
--      Expo's push service. Folded updates don't push again.
--
-- Push needs two Vault secrets (see "Push setup" at the bottom). Without
-- them everything else still works; the bell list just isn't pushed.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade, -- recipient
  wedding_id text not null references public.weddings(wedding_id) on delete cascade,
  kind text not null check (kind in ('partner_change', 'guest_upload', 'partner_joined')),
  -- What gets folded together: same recipient, topic and actor, still
  -- unread, within 30 minutes.
  topic text not null,
  actor_id uuid references auth.users(id) on delete set null,
  count integer not null default 1,
  title text not null,
  body text not null,
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  read_at timestamptz,
  pushed_at timestamptz
);

create index if not exists notifications_inbox_idx on public.notifications (user_id, updated_at desc);

alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;

-- Each person sees only their own. Nothing else is granted: rows are
-- written by the triggers below and marked read through
-- mark_notifications_read().
drop policy if exists "people read their own notifications" on public.notifications;
create policy "people read their own notifications"
  on public.notifications for select
  to authenticated
  using (user_id = auth.uid());

-- One row per phone. Only reachable through the two functions below, so a
-- token moving to another account (sign out, sign in as the partner) is a
-- single upsert rather than a policy puzzle.
create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);

create index if not exists push_tokens_user_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Functions the app calls
-- ---------------------------------------------------------------------------

create or replace function public.register_push_token(p_token text, p_platform text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;
  insert into public.push_tokens (token, user_id, platform)
  values (p_token, auth.uid(), p_platform)
  on conflict (token) do update
    set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

create or replace function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

-- null marks everything read.
create or replace function public.mark_notifications_read(p_ids uuid[] default null)
returns void
language sql
security definer
set search_path = public
as $$
  update public.notifications
    set read_at = now()
    where user_id = auth.uid()
      and read_at is null
      and (p_ids is null or id = any (p_ids));
$$;

revoke all on function public.register_push_token(text, text) from public;
revoke all on function public.unregister_push_token(text) from public;
revoke all on function public.mark_notifications_read(uuid[]) from public;
grant execute on function public.register_push_token(text, text) to authenticated;
grant execute on function public.unregister_push_token(text) to authenticated;
grant execute on function public.mark_notifications_read(uuid[]) to authenticated;

-- ---------------------------------------------------------------------------
-- Writing notifications
-- ---------------------------------------------------------------------------

-- "Airah" from the account's full name (set at sign-up), or a fallback.
create or replace function public.member_first_name(p_user uuid)
returns text
language sql
security definer
set search_path = public, auth
stable
as $$
  select coalesce(
    (select nullif(split_part(trim(u.raw_user_meta_data ->> 'full_name'), ' ', 1), '') from auth.users u where u.id = p_user),
    'Your partner'
  );
$$;

-- Tells every member of the wedding except the actor. {n} in the "many"
-- strings becomes the folded count.
create or replace function public.notify_wedding(
  p_wedding_id text,
  p_actor uuid,
  p_kind text,
  p_topic text,
  p_title_one text,
  p_body_one text,
  p_title_many text,
  p_body_many text,
  p_data jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member record;
  v_existing_id uuid;
  v_count integer;
begin
  for v_member in
    select m.user_id from public.wedding_members m
    where m.wedding_id = p_wedding_id and (p_actor is null or m.user_id <> p_actor)
  loop
    select n.id, n.count into v_existing_id, v_count
    from public.notifications n
    where n.user_id = v_member.user_id
      and n.wedding_id = p_wedding_id
      and n.topic = p_topic
      and n.actor_id is not distinct from p_actor
      and n.read_at is null
      and n.updated_at > now() - interval '30 minutes'
    order by n.updated_at desc
    limit 1
    for update;

    if v_existing_id is not null then
      update public.notifications
        set count = v_count + 1,
            title = replace(p_title_many, '{n}', (v_count + 1)::text),
            body = replace(p_body_many, '{n}', (v_count + 1)::text),
            data = p_data,
            updated_at = now()
        where id = v_existing_id;
    else
      insert into public.notifications (user_id, wedding_id, kind, topic, actor_id, title, body, data)
      values (v_member.user_id, p_wedding_id, p_kind, p_topic, p_actor, p_title_one, p_body_one, p_data);
    end if;
  end loop;
end;
$$;

revoke all on function public.notify_wedding(text, uuid, text, text, text, text, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.member_first_name(uuid) from public, anon, authenticated;

-- Partner edits, read from the synced entity rows (collaboration.sql).
-- Only meaningful moments notify — not every keystroke an edit pushes.
-- Upserts that conflict fire the UPDATE trigger, not INSERT, so the first
-- upload of an existing plan doesn't read as "added 300 guests".
create or replace function public.notify_on_entity_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_who text;
  v_name text;
  v_paid_before integer;
  v_paid_after integer;
begin
  if new.deleted or new.updated_by is null then
    return new;
  end if;
  v_who := public.member_first_name(new.updated_by);

  if new.domain = 'guests' then
    v_name := coalesce(nullif(new.payload ->> 'fullName', ''), 'A guest');
    if tg_op = 'INSERT' then
      perform public.notify_wedding(new.wedding_id, new.updated_by, 'partner_change', 'guests_added',
        v_who || ' added a guest', v_name,
        v_who || ' added {n} guests', 'Latest: ' || v_name,
        jsonb_build_object('domain', 'guests', 'id', new.entity_id));
    elsif (old.payload ->> 'rsvpStatus') is distinct from (new.payload ->> 'rsvpStatus') then
      perform public.notify_wedding(new.wedding_id, new.updated_by, 'partner_change', 'rsvp_changed',
        'RSVP update', v_name || ' is now ' || coalesce(new.payload ->> 'rsvpStatus', 'Pending'),
        '{n} RSVP updates', 'Latest: ' || v_name || ' is ' || coalesce(new.payload ->> 'rsvpStatus', 'Pending'),
        jsonb_build_object('domain', 'guests', 'id', new.entity_id));
    end if;

  elsif new.domain = 'tasks' and tg_op = 'UPDATE'
    and coalesce((new.payload ->> 'done')::boolean, false)
    and not coalesce((old.payload ->> 'done')::boolean, false) then
    v_name := coalesce(nullif(new.payload ->> 'title', ''), 'A task');
    perform public.notify_wedding(new.wedding_id, new.updated_by, 'partner_change', 'task_done',
      v_who || ' completed a task', v_name,
      v_who || ' completed {n} tasks', 'Latest: ' || v_name,
      jsonb_build_object('domain', 'tasks', 'id', new.entity_id));

  elsif new.domain = 'vendors' and tg_op = 'UPDATE' then
    select count(*) into v_paid_before
      from jsonb_array_elements(coalesce(old.payload -> 'payments', '[]'::jsonb)) p
      where coalesce((p ->> 'paid')::boolean, false);
    select count(*) into v_paid_after
      from jsonb_array_elements(coalesce(new.payload -> 'payments', '[]'::jsonb)) p
      where coalesce((p ->> 'paid')::boolean, false);
    if v_paid_after > v_paid_before then
      v_name := coalesce(nullif(new.payload ->> 'name', ''), 'A vendor');
      perform public.notify_wedding(new.wedding_id, new.updated_by, 'partner_change', 'payment_paid',
        v_who || ' marked a payment paid', v_name,
        v_who || ' marked {n} payments paid', 'Latest: ' || v_name,
        jsonb_build_object('domain', 'vendors', 'id', new.entity_id));
    end if;

  elsif new.domain = 'plan' and tg_op = 'UPDATE'
    and (old.payload ->> 'weddingDate') is distinct from (new.payload ->> 'weddingDate') then
    v_name := case
      when new.payload ->> 'weddingDate' is null then 'The date is undecided for now'
      when new.payload ->> 'weddingDatePrecision' = 'month'
        then 'Now ' || to_char((new.payload ->> 'weddingDate')::date, 'FMMonth YYYY')
      else 'Now ' || to_char((new.payload ->> 'weddingDate')::date, 'FMDD FMMonth YYYY')
    end;
    perform public.notify_wedding(new.wedding_id, new.updated_by, 'partner_change', 'date_changed',
      v_who || ' changed the wedding date', v_name,
      v_who || ' changed the wedding date', v_name,
      jsonb_build_object('domain', 'plan'));
  end if;

  return new;
exception when others then
  -- A notification is never worth failing the partner's save over.
  return new;
end;
$$;

drop trigger if exists wedding_entities_notify on public.wedding_entities;
create trigger wedding_entities_notify
  after insert or update on public.wedding_entities
  for each row execute function public.notify_on_entity_change();

-- Guest uploads from the web pages. Guest moments arrive pending approval,
-- which the text says.
create or replace function public.notify_on_guest_upload()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_guest text;
begin
  if new.wedding_id is null then
    return new;
  end if;
  v_guest := coalesce(nullif(trim(new.guest_name), ''), 'A guest');

  if tg_table_name = 'guestbook_submissions' then
    perform public.notify_wedding(new.wedding_id, null, 'guest_upload', 'guest_video',
      'New guestbook video', v_guest || ' left you a video message',
      '{n} new guestbook videos', 'Latest from ' || v_guest,
      jsonb_build_object('screen', 'VideoGuestbook'));
  elsif tg_table_name = 'photo_submissions' then
    perform public.notify_wedding(new.wedding_id, null, 'guest_upload', 'guest_photo',
      'New guest photo', v_guest || ' shared a photo',
      '{n} new guest photos', 'Latest from ' || v_guest,
      jsonb_build_object('screen', 'GuestPhotos'));
  elsif tg_table_name = 'memories' and new.source = 'guest' then
    perform public.notify_wedding(new.wedding_id, null, 'guest_upload', 'guest_moment',
      'A guest shared a moment', v_guest || ' sent a moment for you to approve',
      '{n} guest moments to approve', 'Latest from ' || v_guest,
      jsonb_build_object('screen', 'GuestSubmissions'));
  end if;
  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists guestbook_submissions_notify on public.guestbook_submissions;
create trigger guestbook_submissions_notify
  after insert on public.guestbook_submissions
  for each row execute function public.notify_on_guest_upload();

drop trigger if exists photo_submissions_notify on public.photo_submissions;
create trigger photo_submissions_notify
  after insert on public.photo_submissions
  for each row execute function public.notify_on_guest_upload();

drop trigger if exists memories_notify on public.memories;
create trigger memories_notify
  after insert on public.memories
  for each row execute function public.notify_on_guest_upload();

-- The partner accepting the invite (redeem_wedding_invite inserts them).
create or replace function public.notify_on_member_join()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_who text;
begin
  if new.role <> 'partner' then
    return new;
  end if;
  v_who := public.member_first_name(new.user_id);
  perform public.notify_wedding(new.wedding_id, new.user_id, 'partner_joined', 'partner_joined',
    v_who || ' joined your wedding plan', 'You’re planning together now.',
    v_who || ' joined your wedding plan', 'You’re planning together now.',
    '{}'::jsonb);
  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists wedding_members_notify on public.wedding_members;
create trigger wedding_members_notify
  after insert on public.wedding_members
  for each row execute function public.notify_on_member_join();

-- ---------------------------------------------------------------------------
-- Push
-- ---------------------------------------------------------------------------

-- New rows only: a folded update already pushed once for its burst.
create or replace function public.dispatch_push()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_url text;
  v_secret text;
begin
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'push_function_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret';
  if v_url is null or v_secret is null then
    return new; -- push not set up yet; the bell list still works
  end if;
  perform net.http_post(
    url := v_url,
    body := jsonb_build_object('notification_id', new.id),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret)
  );
  return new;
exception when others then
  return new;
end;
$$;

drop trigger if exists notifications_dispatch_push on public.notifications;
create trigger notifications_dispatch_push
  after insert on public.notifications
  for each row execute function public.dispatch_push();

-- Realtime, so an open app's bell updates the moment a row lands.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Push setup (once, by hand — values are secrets, so they're not in this file)
-- ---------------------------------------------------------------------------
-- 1. Deploy the function:   supabase functions deploy send-push --no-verify-jwt
-- 2. Pick a long random secret and give it to the function:
--      supabase secrets set PUSH_WEBHOOK_SECRET=<secret>
-- 3. Store the same secret and the function's URL in Vault:
--      select vault.create_secret('<secret>', 'push_webhook_secret');
--      select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/send-push', 'push_function_url');
