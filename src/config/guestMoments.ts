// URL of the guest-facing "share a moment" page, deployed alongside the
// video guestbook and photo pages in the same Vercel project.
const GUEST_MOMENT_BASE_URL = 'https://everafter-gilt.vercel.app/moment.html';

// The `w` param is this couple's weddingId, exactly as the other guest pages
// use it. The `k` param is the wedding's secret — Supabase RLS requires it
// (as the x-wedding-secret header) on every read/write, so without it the
// page can't submit or fetch anything, not just misattribute it.
export function guestMomentUrl(weddingId: string, weddingSecret: string): string {
  return `${GUEST_MOMENT_BASE_URL}?w=${encodeURIComponent(weddingId)}&k=${encodeURIComponent(weddingSecret)}`;
}
