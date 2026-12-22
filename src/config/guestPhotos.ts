// URL of the standalone guest-facing photo capture page (deployed alongside
// the video guestbook's page, same Vercel project, different path — guests
// open this in their own phone's browser, no app install needed). Updated
// once the page is deployed.
const GUEST_PHOTO_BASE_URL = 'https://everafter-gilt.vercel.app/photos.html';

// The `w` param is this couple's weddingId. The `k` param is the wedding's
// secret — Supabase RLS requires it (as the x-wedding-secret header) on
// every read/write, so the page must carry both through to every request.
export function guestPhotoUrl(weddingId: string, weddingSecret: string): string {
  return `${GUEST_PHOTO_BASE_URL}?w=${encodeURIComponent(weddingId)}&k=${encodeURIComponent(weddingSecret)}`;
}
