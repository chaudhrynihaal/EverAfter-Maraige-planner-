-- Memory Capture — Supabase schema.
-- Run once in the Supabase SQL editor, after wedding_secrets.sql (this file's
-- RLS policies call wedding_secret_matches(), defined there). Every
-- statement is idempotent, so re-running it is safe and won't touch
-- existing rows.
--
-- This app has no user auth (guests submit anonymously with the anon key,
-- exactly as the video guestbook and guest photo flows already do), so
-- isolation between couples is by `wedding_id` — the id the app generates
-- locally and puts in every QR code as ?w=, the same pattern the
-- guestbook_submissions / photo_submissions tables use — checked against the
-- per-wedding secret (?k=, the x-wedding-secret header) so a request can't
-- just claim any wedding_id it likes. See wedding_secrets.sql for why
-- wedding_id alone was never enough.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

create table if not exists public.memories (
  -- The app's own local id is the primary key, which is what makes uploads
  -- idempotent: a retry after a response we never saw upserts the same row
  -- instead of creating a duplicate.
  id text primary key,
  wedding_id text,
  type text not null check (type in ('photo', 'video', 'voice')),
  storage_path text not null,
  caption text,
  mood text check (mood is null or mood in ('funny', 'emotional', 'chaos', 'sweet', 'surprising')),
  privacy text not null default 'shareable' check (privacy in ('private', 'shareable')),
  event_tag text,
  latitude double precision,
  longitude double precision,
  duration_seconds integer,
  transcript text,
  captured_at timestamptz not null default now(),
  captured_by text,
  source text not null default 'couple' check (source in ('couple', 'guest')),
  guest_name text,
  moderation_status text not null default 'n/a'
    check (moderation_status in ('n/a', 'pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Columns are added separately so this file also upgrades a table created by
-- an earlier version of it.
alter table public.memories add column if not exists transcript text;
alter table public.memories add column if not exists duration_seconds integer;
alter table public.memories add column if not exists event_tag text;
alter table public.memories add column if not exists guest_name text;

create index if not exists memories_wedding_id_idx on public.memories (wedding_id);
create index if not exists memories_captured_at_idx on public.memories (wedding_id, captured_at desc);
create index if not exists memories_moderation_idx on public.memories (wedding_id, moderation_status);

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------

alter table public.memories enable row level security;

drop policy if exists "memories are readable per wedding" on public.memories;
drop policy if exists "couple captures are insertable" on public.memories;
drop policy if exists "guest submissions are insertable" on public.memories;
drop policy if exists "memories are updatable per wedding" on public.memories;
drop policy if exists "memories are deletable per wedding" on public.memories;

-- Reads are always scoped to a wedding_id *and* that wedding's secret. There
-- is no anonymous "list everything" path, and (unlike wedding_id) the secret
-- can't be guessed or supplied by a party who was never given it.
create policy "memories are readable per wedding"
  on public.memories for select
  using (wedding_id is not null and public.wedding_secret_matches(wedding_id));

-- The couple's own captures arrive already-moderated ('n/a').
create policy "couple captures are insertable"
  on public.memories for insert
  with check (
    wedding_id is not null
    and public.wedding_secret_matches(wedding_id)
    and source = 'couple'
    and moderation_status = 'n/a'
  );

-- A guest submission must be scoped to a wedding (and that wedding's secret)
-- and must arrive as 'pending'. The pending/shareable/type/length checks are
-- enforced here rather than trusted from the client, so a crafted request
-- can't insert pre-approved content straight into a couple's timeline, and
-- can't mark itself private to dodge review.
create policy "guest submissions are insertable"
  on public.memories for insert
  with check (
    wedding_id is not null
    and public.wedding_secret_matches(wedding_id)
    and source = 'guest'
    and moderation_status = 'pending'
    and privacy = 'shareable'
    and type in ('photo', 'video')
    and char_length(coalesce(caption, '')) <= 280
    and char_length(coalesce(guest_name, '')) <= 60
  );

create policy "memories are updatable per wedding"
  on public.memories for update
  using (wedding_id is not null and public.wedding_secret_matches(wedding_id))
  with check (wedding_id is not null and public.wedding_secret_matches(wedding_id));

create policy "memories are deletable per wedding"
  on public.memories for delete
  using (wedding_id is not null and public.wedding_secret_matches(wedding_id));

-- ---------------------------------------------------------------------------
-- Storage bucket
-- ---------------------------------------------------------------------------
-- Public-read to match the existing guestbook-videos / guest-photos buckets:
-- the app renders media straight from the public URL. Paths are
-- {wedding_id}/{memory_id}.{ext}.
--
-- SELECT is left as bucket-only (no secret check): this bucket is
-- public:true, and Supabase Storage's public object-read route bypasses
-- storage.objects RLS entirely (it only checks the bucket's public flag), so
-- a tighter select policy here would be inert, not real protection. INSERT
-- and DELETE do go through RLS regardless of the public flag, and are scoped
-- here off the path's own wedding_id segment.

insert into storage.buckets (id, name, public)
values ('memories', 'memories', true)
on conflict (id) do nothing;

drop policy if exists "memories bucket is readable" on storage.objects;
drop policy if exists "memories bucket is writable" on storage.objects;
drop policy if exists "memories bucket is deletable" on storage.objects;

create policy "memories bucket is readable"
  on storage.objects for select
  using (bucket_id = 'memories');

create policy "memories bucket is writable per wedding"
  on storage.objects for insert
  with check (
    bucket_id = 'memories'
    and public.wedding_secret_matches((storage.foldername(name))[1])
  );

create policy "memories bucket is deletable per wedding"
  on storage.objects for delete
  using (
    bucket_id = 'memories'
    and public.wedding_secret_matches((storage.foldername(name))[1])
  );

-- ---------------------------------------------------------------------------
-- Rate limiting guest submissions (optional but recommended)
-- ---------------------------------------------------------------------------
-- There is no auth to key a per-user limit on, so this caps how many rows a
-- single wedding can accumulate in a short window — enough to stop a script
-- filling a couple's review queue, without getting in a real guest's way.

create or replace function public.enforce_guest_memory_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  recent_count integer;
begin
  if new.source <> 'guest' then
    return new;
  end if;

  select count(*) into recent_count
  from public.memories
  where wedding_id = new.wedding_id
    and source = 'guest'
    and created_at > now() - interval '1 minute';

  if recent_count >= 20 then
    raise exception 'Too many submissions right now — please try again in a minute.';
  end if;

  return new;
end;
$$;

drop trigger if exists guest_memory_rate_limit on public.memories;
create trigger guest_memory_rate_limit
  before insert on public.memories
  for each row execute function public.enforce_guest_memory_rate_limit();
