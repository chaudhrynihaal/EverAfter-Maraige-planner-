import { useAppData } from '../AppDataContext';
import { VideoGuestbookEntry } from '../types';
import { generateId } from '../../utils/id';
import { fetchGuestbookSubmissions, publicVideoUrl, deleteGuestbookSubmission, GuestbookSubmission } from '../../services/supabase';

function mapSubmission(s: GuestbookSubmission): VideoGuestbookEntry {
  return {
    id: s.id,
    guestName: s.guest_name,
    uri: publicVideoUrl(s.video_path),
    durationSeconds: s.duration_seconds,
    createdAt: s.created_at,
    source: 'cloud',
    cloudVideoPath: s.video_path,
    mirrored: s.mirrored,
  };
}

export function useVideoGuestbook() {
  const { data, update } = useAppData();
  const entries = data.videoGuestbook;

  const addEntry = (guestName: string, uri: string, durationSeconds: number) => {
    const entry: VideoGuestbookEntry = {
      id: generateId(),
      guestName,
      uri,
      durationSeconds,
      createdAt: new Date().toISOString(),
      source: 'local',
    };
    update((prev) => ({ ...prev, videoGuestbook: [...prev.videoGuestbook, entry] }));
    return entry;
  };

  // Cloud entries (guest submissions) are deleted from Supabase first — if
  // that fails (e.g. offline), the local copy is deliberately left in place
  // rather than hidden, since the next sync would just re-add it from
  // Supabase anyway and silently "undo" the delete.
  const deleteEntry = async (id: string): Promise<{ ok: boolean }> => {
    const entry = data.videoGuestbook.find((e) => e.id === id);
    if (entry?.source === 'cloud') {
      try {
        await deleteGuestbookSubmission(id, entry.cloudVideoPath ?? '');
      } catch {
        return { ok: false };
      }
    }
    update((prev) => ({ ...prev, videoGuestbook: prev.videoGuestbook.filter((e) => e.id !== id) }));
    return { ok: true };
  };

  // Pulls in videos guests submitted from their own phone (via the separate
  // web page + Supabase). Uses the Supabase row's own id as the local entry
  // id, so re-running this is idempotent — already-synced entries are
  // skipped rather than duplicated.
  const syncFromCloud = async () => {
    const submissions = await fetchGuestbookSubmissions(data.profile.weddingId);
    update((prev) => {
      const existingIds = new Set(prev.videoGuestbook.map((e) => e.id));
      const newEntries = submissions.filter((s) => !existingIds.has(s.id)).map(mapSubmission);
      if (newEntries.length === 0) return prev;
      return { ...prev, videoGuestbook: [...prev.videoGuestbook, ...newEntries] };
    });
  };

  return { entries, addEntry, deleteEntry, syncFromCloud };
}
