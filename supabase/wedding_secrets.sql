-- Per-wedding secret — Supabase schema.
-- Run once in the Supabase SQL editor, before memories.sql and
-- guestbook_isolation.sql (both depend on wedding_secret_matches()). Every
-- statement is idempotent, so re-running it is safe.
--
-- Why this exists: wedding_id alone is not a secret — it's a value the app
-- puts in the RLS filter, but a raw REST call to PostgREST can send any
-- wedding_id (or omit the filter and see every row `wedding_id is not
-- null` allows). RLS can only check things it can see in the row plus
-- session-level state (headers/JWT), never the WHERE clause of the calling
-- query, so isolating by wedding_id requires a value neither party can
-- forge: this per-wedding secret, sent as the x-wedding-secret header.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------
-- Never exposed directly to anon/authenticated — only reachable through the
-- two SECURITY DEFINER functions below, both owned by the migration role,
-- which (as table owner) bypasses this table's RLS entirely.

create table if not exists public.weddings (
  wedding_id text primary key,
  secret text not null,
  created_at timestamptz not null default now()
);

alter table public.weddings enable row level security;
revoke all on public.weddings from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- "Claim on first use": the first caller for a given wedding_id registers
-- its secret permanently; every later call for that same wedding_id is a
-- silent no-op. wedding_id is generated locally (see src/utils/id.ts) and
-- never disclosed before a couple shares their QR code, so this is safe —
-- the app calls it idempotently on every launch (see AppDataContext.tsx).
create or replace function public.register_wedding_secret(p_wedding_id text, p_secret text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_wedding_id is null or length(p_wedding_id) = 0 then
    raise exception 'wedding_id required';
  end if;
  if p_secret is null or length(p_secret) < 16 then
    raise exception 'secret too short';
  end if;

  insert into public.weddings (wedding_id, secret)
  values (p_wedding_id, p_secret)
  on conflict (wedding_id) do nothing;
end;
$$;

revoke all on function public.register_wedding_secret(text, text) from public;
grant execute on function public.register_wedding_secret(text, text) to anon, authenticated;

-- Used inside RLS policies on every guest-facing table/bucket: true only if
-- the caller's x-wedding-secret header matches what's on file for that
-- wedding_id.
create or replace function public.wedding_secret_matches(p_wedding_id text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1
    from public.weddings w
    where w.wedding_id = p_wedding_id
      and w.secret = coalesce(current_setting('request.headers', true)::json->>'x-wedding-secret', '')
  );
$$;

revoke all on function public.wedding_secret_matches(text) from public;
grant execute on function public.wedding_secret_matches(text) to anon, authenticated;
