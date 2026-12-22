-- Two-partner collaboration — Supabase schema.
-- Run once in the Supabase SQL editor, after wedding_secrets.sql (this file
-- builds on the weddings table it creates). Every statement is idempotent.
--
-- This is the first part of the app that has real user identity. Everything
-- before it was anonymous: guests upload with the public anon key, and a
-- couple's own planning data never left their device at all. Here, two
-- signed-in partners share one wedding's data, so tenancy moves from the
-- "unguessable bearer secret" model (wedding_secrets.sql, still used by the
-- guest-facing web pages) to auth.uid() membership.

-- ---------------------------------------------------------------------------
-- Membership
-- ---------------------------------------------------------------------------

create table if not exists public.wedding_members (
  wedding_id text not null references public.weddings(wedding_id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'partner' check (role in ('owner', 'partner')),
  joined_at timestamptz not null default now(),
  primary key (wedding_id, user_id)
);

create index if not exists wedding_members_user_idx on public.wedding_members (user_id);

alter table public.wedding_members enable row level security;

-- SECURITY DEFINER so policies on the other tables can ask "is this user a
-- member?" without the check itself being filtered by RLS — and so a policy
-- on wedding_members can reference membership without recursing into itself.
create or replace function public.is_wedding_member(p_wedding_id text)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.wedding_members m
    where m.wedding_id = p_wedding_id and m.user_id = auth.uid()
  );
$$;

revoke all on function public.is_wedding_member(text) from public;
grant execute on function public.is_wedding_member(text) to authenticated;

drop policy if exists "members are readable by the wedding's members" on public.wedding_members;
create policy "members are readable by the wedding's members"
  on public.wedding_members for select
  to authenticated
  using (public.is_wedding_member(wedding_id));

-- Leaving is allowed; adding yourself is not (that only happens through
-- claim_wedding / redeem_wedding_invite below, which check the rules).
drop policy if exists "members can remove themselves" on public.wedding_members;
create policy "members can remove themselves"
  on public.wedding_members for delete
  to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Claiming and invites
-- ---------------------------------------------------------------------------

create table if not exists public.wedding_invites (
  code text primary key,
  wedding_id text not null references public.weddings(wedding_id) on delete cascade,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users(id) on delete set null
);

alter table public.wedding_invites enable row level security;
-- No policies: invites are only ever touched through the two SECURITY
-- DEFINER functions below. A joining partner is by definition not yet a
-- member, so they can't be granted table access without leaking every
-- outstanding invite in the project.
revoke all on public.wedding_invites from anon, authenticated;

-- Takes ownership of a wedding that nobody has claimed yet. This is how a
-- couple's existing on-device data becomes an account's data: the app has
-- been generating wedding_ids locally since long before accounts existed.
create or replace function public.claim_wedding(p_wedding_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;

  insert into public.weddings (wedding_id, secret)
  values (p_wedding_id, encode(gen_random_bytes(24), 'hex'))
  on conflict (wedding_id) do nothing;

  if exists (select 1 from public.wedding_members where wedding_id = p_wedding_id) then
    -- Already claimed: fine if it's by this same user (re-install, second
    -- sign-in), an error if it belongs to someone else.
    if not public.is_wedding_member(p_wedding_id) then
      raise exception 'This wedding already belongs to another account';
    end if;
    return;
  end if;

  insert into public.wedding_members (wedding_id, user_id, role)
  values (p_wedding_id, auth.uid(), 'owner');
end;
$$;

revoke all on function public.claim_wedding(text) from public;
grant execute on function public.claim_wedding(text) to authenticated;

create or replace function public.create_wedding_invite(p_wedding_id text, p_ttl_hours integer default 72)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_code text;
begin
  if not public.is_wedding_member(p_wedding_id) then
    raise exception 'Not your wedding';
  end if;

  -- Short and human-typeable: 8 hex chars, upper-cased. Single-use and
  -- expiring, so the small keyspace is bounded by both.
  v_code := upper(encode(gen_random_bytes(4), 'hex'));

  insert into public.wedding_invites (code, wedding_id, created_by, expires_at)
  values (v_code, p_wedding_id, auth.uid(), now() + make_interval(hours => p_ttl_hours));

  return v_code;
end;
$$;

revoke all on function public.create_wedding_invite(text, integer) from public;
grant execute on function public.create_wedding_invite(text, integer) to authenticated;

-- Returns the wedding_id joined, so the app knows which wedding's data to
-- pull down and adopt.
create or replace function public.redeem_wedding_invite(p_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite public.wedding_invites;
begin
  if auth.uid() is null then
    raise exception 'Sign in first';
  end if;

  select * into v_invite from public.wedding_invites
  where code = upper(trim(p_code));

  if v_invite is null then
    raise exception 'That code is not valid';
  end if;
  if v_invite.used_at is not null then
    raise exception 'That code has already been used';
  end if;
  if v_invite.expires_at < now() then
    raise exception 'That code has expired';
  end if;

  insert into public.wedding_members (wedding_id, user_id, role)
  values (v_invite.wedding_id, auth.uid(), 'partner')
  on conflict (wedding_id, user_id) do nothing;

  update public.wedding_invites
    set used_at = now(), used_by = auth.uid()
    where code = v_invite.code;

  return v_invite.wedding_id;
end;
$$;

revoke all on function public.redeem_wedding_invite(text) from public;
grant execute on function public.redeem_wedding_invite(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Synced data
-- ---------------------------------------------------------------------------
-- One row per entity (a guest, a task, a vendor…) rather than one row per
-- domain, so two partners editing different guests at the same time don't
-- overwrite each other — only edits to the *same* entity collide, and those
-- resolve last-write-wins on updated_at.
--
-- Deletes are tombstones, never row removal: a device that was offline
-- during a delete has to learn the entity is gone, and a missing row is
-- indistinguishable from one it hasn't pulled yet.

-- Two timestamps, and they are not the same thing:
--
--   updated_at — when the *edit* happened, on the device that made it. This
--     is what decides last-write-wins, because that's the question being
--     asked ("whose change is newer?").
--
--   server_at  — when this server saw the row, forced by the trigger below
--     and never trusted from the client. This is what the pull cursor uses.
--     It has to be server-assigned: a phone that was offline for an hour
--     pushes an old updated_at, and a partner whose cursor had already moved
--     past that time would never pull it.
create table if not exists public.wedding_entities (
  wedding_id text not null references public.weddings(wedding_id) on delete cascade,
  domain text not null,
  entity_id text not null,
  payload jsonb not null default '{}'::jsonb,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  server_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null,
  primary key (wedding_id, domain, entity_id)
);

-- Added separately so re-running this file upgrades a table created by an
-- earlier version of it, the same way memories.sql does.
alter table public.wedding_entities add column if not exists server_at timestamptz not null default now();

create index if not exists wedding_entities_pull_idx
  on public.wedding_entities (wedding_id, server_at);

create or replace function public.stamp_wedding_entity()
returns trigger
language plpgsql
as $$
begin
  new.server_at := now();
  return new;
end;
$$;

drop trigger if exists wedding_entities_stamp on public.wedding_entities;
create trigger wedding_entities_stamp
  before insert or update on public.wedding_entities
  for each row execute function public.stamp_wedding_entity();

alter table public.wedding_entities enable row level security;

drop policy if exists "entities are readable by the wedding's members" on public.wedding_entities;
create policy "entities are readable by the wedding's members"
  on public.wedding_entities for select
  to authenticated
  using (public.is_wedding_member(wedding_id));

drop policy if exists "entities are writable by the wedding's members" on public.wedding_entities;
create policy "entities are writable by the wedding's members"
  on public.wedding_entities for insert
  to authenticated
  with check (public.is_wedding_member(wedding_id) and updated_by = auth.uid());

drop policy if exists "entities are updatable by the wedding's members" on public.wedding_entities;
create policy "entities are updatable by the wedding's members"
  on public.wedding_entities for update
  to authenticated
  using (public.is_wedding_member(wedding_id))
  with check (public.is_wedding_member(wedding_id) and updated_by = auth.uid());

-- Realtime: the app subscribes to this table filtered by wedding_id so one
-- partner's change wakes the other's device.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'wedding_entities'
  ) then
    alter publication supabase_realtime add table public.wedding_entities;
  end if;
end;
$$;
