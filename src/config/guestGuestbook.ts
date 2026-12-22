// URL of the standalone guest-facing recording page (deployed separately,
// not part of this app's bundle — guests open this in their own phone's
// browser, no app install needed). Updated once the page is deployed.
const GUEST_RECORD_BASE_URL = 'https://everafter-gilt.vercel.app';

// The `w` param is this couple's weddingId. The `k` param is the wedding's
// secret — Supabase RLS requires it (as the x-wedding-secret header) on
// every read/write, so the page must carry both through to every request.
export function guestRecordUrl(weddingId: string, weddingSecret: string): string {
  return `${GUEST_RECORD_BASE_URL}?w=${encodeURIComponent(weddingId)}&k=${encodeURIComponent(weddingSecret)}`;
}
