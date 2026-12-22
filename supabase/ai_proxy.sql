-- AI usage tracking — Supabase schema.
-- Run once in the Supabase SQL editor, after wedding_secrets.sql (the
-- function below reads the weddings table wedding_secrets.sql creates).
-- Every statement is idempotent, so re-running it is safe.
--
-- Backs supabase/functions/ai-proxy: the default (no user-supplied key) path
-- for Ask Vera/Mediator now goes through that Edge Function instead of
-- calling OpenRouter directly from the client, because the client-embedded
-- key it used to use had no cap and was trivially extractable from the
-- compiled app. This table plus check_and_increment_ai_usage() is what
-- actually enforces the per-wedding and global daily caps described there.

create table if not exists public.ai_usage (
  wedding_id text not null,
  day date not null,
  count integer not null default 0,
  primary key (wedding_id, day)
);

alter table public.ai_usage enable row level security;
-- No policies: only the Edge Function (via the service-role key, which
-- bypasses RLS) ever touches this table.
revoke all on public.ai_usage from anon, authenticated;

-- Atomic check-and-increment so concurrent requests from the same wedding
-- can't both slip past the cap in the gap between a select and an update.
-- Checks the global ceiling first: that's the one that actually bounds
-- worst-case cost, since a determined abuser can invent many different
-- wedding_ids (each gets its own fresh per-wedding quota) but still needs a
-- real, already-claimed wedding_id + secret pair to call this at all (see
-- wedding_secrets.sql) and is still capped by the shared daily total.
create or replace function public.check_and_increment_ai_usage(
  p_wedding_id text,
  p_per_wedding_cap integer,
  p_global_cap integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  wedding_count integer;
  global_count integer;
begin
  select coalesce(sum(count), 0) into global_count
  from public.ai_usage
  where day = current_date;

  if global_count >= p_global_cap then
    return false;
  end if;

  insert into public.ai_usage (wedding_id, day, count)
  values (p_wedding_id, current_date, 1)
  on conflict (wedding_id, day) do update
    set count = ai_usage.count + 1
  returning count into wedding_count;

  if wedding_count > p_per_wedding_cap then
    -- Over cap: undo the increment so a flurry of rejected retries doesn't
    -- keep inflating the stored count past the cap.
    update public.ai_usage set count = count - 1
      where wedding_id = p_wedding_id and day = current_date;
    return false;
  end if;

  return true;
end;
$$;

revoke all on function public.check_and_increment_ai_usage(text, integer, integer) from public;
grant execute on function public.check_and_increment_ai_usage(text, integer, integer) to service_role;
