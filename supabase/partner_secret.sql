-- Hands a wedding's secret to its signed-in members — Supabase schema.
-- Run once in the Supabase SQL editor, after collaboration.sql (this file
-- uses is_wedding_member from it). Idempotent, so re-running it is safe.
--
-- Why this exists: every phone generates its own weddingSecret on first
-- launch (storage/defaults.ts). A partner who joins through an invite
-- switches to the shared wedding_id but still holds their own phone's
-- secret, which matches nothing — so every secret-checked request from that
-- phone (guest videos, photos, moments, the QR codes it shows, the AI proxy)
-- fails. Membership is already proven by the JWT, so the server can safely
-- tell a member the secret it has on file.
--
-- It also repairs the owner's phone in one edge case: if
-- register_wedding_secret never reached the server (offline at launch)
-- before claim_wedding ran, the claim stored a random secret instead.

create or replace function public.get_wedding_secret(p_wedding_id text)
returns text
language plpgsql
security definer
set search_path = public
stable
as $$
declare
  v_secret text;
begin
  if not public.is_wedding_member(p_wedding_id) then
    raise exception 'Not your wedding';
  end if;

  select secret into v_secret from public.weddings where wedding_id = p_wedding_id;
  return v_secret;
end;
$$;

-- Members only: anon must never be able to read a secret, since anon is
-- exactly who the secret keeps out.
revoke all on function public.get_wedding_secret(text) from public, anon;
grant execute on function public.get_wedding_secret(text) to authenticated;
