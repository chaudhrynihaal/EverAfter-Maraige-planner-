import { CoupleProfile } from './types';

// Pure decisions behind useWeddingLink, kept apart from the hook so they can
// be tested without React or Supabase.

// Which wedding this phone should be on, given the weddings the signed-in
// account belongs to. null = not linked yet (show the link screen).
export function linkedWeddingId(memberOf: string[], localWeddingId: string): string | null {
  if (memberOf.includes(localWeddingId)) return localWeddingId;
  // Signed in somewhere new: adopt the wedding this account already belongs
  // to rather than making them link a second time.
  return memberOf[0] ?? null;
}

// What has to change on this phone's profile to match the server. The
// server's secret always wins: a phone that disagrees with it can't make a
// single secret-checked request (see supabase/partner_secret.sql).
// serverSecret is null when it couldn't be fetched (offline, or a server
// without get_wedding_secret yet) — then keep what the phone has rather than
// guess.
export function profilePatchForLink(
  local: Pick<CoupleProfile, 'weddingId' | 'weddingSecret'>,
  weddingId: string,
  serverSecret: string | null
): Partial<CoupleProfile> | null {
  const patch: Partial<CoupleProfile> = {};
  if (weddingId !== local.weddingId) patch.weddingId = weddingId;
  if (serverSecret && serverSecret !== local.weddingSecret) patch.weddingSecret = serverSecret;
  return Object.keys(patch).length > 0 ? patch : null;
}
