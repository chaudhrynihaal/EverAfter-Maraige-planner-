-- Video Guestbook + Guest Photos — Supabase schema.
-- Run once in the Supabase SQL editor, after wedding_secrets.sql (this
-- file's RLS policies call wedding_secret_matches(), defined there). Every
-- statement is idempotent, so re-running it is safe and won't touch
-- existing rows.
--
-- These two tables previously existed only as hand-applied SQL in the
-- Supabase dashboard, with RLS policies of `qual: true` — fully open reads
-- and deletes, with no wedding_id check at all, unlike memories.sql's
-- (also-insufficient) `wedding_id is not null`. This file is the source of
-- truth for both from here on, matching memories.sql's model: scoped by
-- wedding_id *and* that wedding's secret (see wedding_secrets.sql for why
-- wedding_id alone isn't enough).

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.guestbook_submissions (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null default 'A guest',
  video_path text not null,
  duration_seconds integer not null default 0,
  created_at timestamptz not null default now(),
  wedding_id text,
  mirrored boolean default false
);

create table if not exists public.photo_submissions (
  id uuid primary key default gen_random_uuid(),
  guest_name text not null default 'A guest',
  photo_path text not null,
  created_at timestamptz not null default now(),
  wedding_id text
);

create index if not exists guestbook_submissions_wedding_id_idx on public.guestbook_submissions (wedding_id);
create index if not exists photo_submissions_wedding_id_idx on public.photo_submissions (wedding_id);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.guestbook_submissions enable row level security;
alter table public.photo_submissions enable row level security;

drop policy if exists "Anyone can read submissions" on public.guestbook_submissions;
drop policy if exists "Anyone can delete submissions" on public.guestbook_submissions;
drop policy if exists "Anyone can submit a video" on public.guestbook_submissions;
drop policy if exists "guestbook submissions are readable per wedding" on public.guestbook_submissions;
drop policy if exists "guestbook submissions are insertable per wedding" on public.guestbook_submissions;
drop policy if exists "guestbook submissions are deletable per wedding" on public.guestbook_submissions;

create policy "guestbook submissions are readable per wedding"
  on public.guestbook_submissions for select
  using (wedding_id is not null and public.wedding_secret_matches(wedding_id));

create policy "guestbook submissions are insertable per wedding"
  on public.guestbook_submissions for insert
  with check (wedding_id is not null and public.wedding_secret_matches(wedding_id));

create policy "guestbook submissions are deletable per wedding"
  on public.guestbook_submissions for delete
  using (wedding_id is not null and public.wedding_secret_matches(wedding_id));

drop policy if exists "Anyone can read photo submissions" on public.photo_submissions;
drop policy if exists "Anyone can delete photo submissions" on public.photo_submissions;
drop policy if exists "Anyone can submit a photo" on public.photo_submissions;
drop policy if exists "photo submissions are readable per wedding" on public.photo_submissions;
drop policy if exists "photo submissions are insertable per wedding" on public.photo_submissions;
drop policy if exists "photo submissions are deletable per wedding" on public.photo_submissions;

create policy "photo submissions are readable per wedding"
  on public.photo_submissions for select
  using (wedding_id is not null and public.wedding_secret_matches(wedding_id));

create policy "photo submissions are insertable per wedding"
  on public.photo_submissions for insert
  with check (wedding_id is not null and public.wedding_secret_matches(wedding_id));

create policy "photo submissions are deletable per wedding"
  on public.photo_submissions for delete
  using (wedding_id is not null and public.wedding_secret_matches(wedding_id));

-- ---------------------------------------------------------------------------
-- Storage buckets
-- ---------------------------------------------------------------------------
-- SELECT and INSERT stay bucket-public: object paths in these two buckets
-- are flat, unguessable UUIDs with no wedding_id segment (see
-- guestbook-web/index.html and photos.html), matching the app's existing
-- "reachable only by someone who already has the row" design. DELETE had no
-- scoping at all before this file (qual = true, i.e. anyone could delete any
-- wedding's photos/videos) -- fixed here by joining back to the owning row.

insert into storage.buckets (id, name, public)
values ('guestbook-videos', 'guestbook-videos', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('guest-photos', 'guest-photos', true)
on conflict (id) do nothing;

drop policy if exists "Anyone can view guestbook videos" on storage.objects;
create policy "Anyone can view guestbook videos"
  on storage.objects for select
  using (bucket_id = 'guestbook-videos');

drop policy if exists "Anyone can upload guestbook videos" on storage.objects;
create policy "Anyone can upload guestbook videos"
  on storage.objects for insert
  with check (bucket_id = 'guestbook-videos');

drop policy if exists "Anyone can delete guestbook videos" on storage.objects;
create policy "guestbook videos are deletable per wedding"
  on storage.objects for delete
  using (
    bucket_id = 'guestbook-videos'
    and exists (
      select 1 from public.guestbook_submissions gs
      where gs.video_path = storage.objects.name
        and gs.wedding_id is not null
        and public.wedding_secret_matches(gs.wedding_id)
    )
  );

drop policy if exists "Anyone can view guest photos" on storage.objects;
create policy "Anyone can view guest photos"
  on storage.objects for select
  using (bucket_id = 'guest-photos');

drop policy if exists "Anyone can upload guest photos" on storage.objects;
create policy "Anyone can upload guest photos"
  on storage.objects for insert
  with check (bucket_id = 'guest-photos');

drop policy if exists "Anyone can delete guest photos" on storage.objects;
create policy "guest photos are deletable per wedding"
  on storage.objects for delete
  using (
    bucket_id = 'guest-photos'
    and exists (
      select 1 from public.photo_submissions ps
      where ps.photo_path = storage.objects.name
        and ps.wedding_id is not null
        and public.wedding_secret_matches(ps.wedding_id)
    )
  );
