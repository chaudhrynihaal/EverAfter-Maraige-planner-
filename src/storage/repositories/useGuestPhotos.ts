import { useAppData } from '../AppDataContext';
import { GuestPhotoEntry } from '../types';
import { fetchPhotoSubmissions, publicPhotoUrl, deletePhotoSubmission, PhotoSubmission } from '../../services/supabase';

function mapSubmission(s: PhotoSubmission): GuestPhotoEntry {
  return {
    id: s.id,
    guestName: s.guest_name,
    uri: publicPhotoUrl(s.photo_path),
    createdAt: s.created_at,
    cloudPhotoPath: s.photo_path,
  };
}

export function useGuestPhotos() {
  const { data, update } = useAppData();
  const entries = data.guestPhotos;

  // Deletes from Supabase first — if that fails (e.g. offline), the local
  // copy is deliberately left in place rather than hidden, since the next
  // sync would just re-add it from Supabase anyway and silently "undo" the
  // delete.
  const deleteEntry = async (id: string): Promise<{ ok: boolean }> => {
    const entry = data.guestPhotos.find((e) => e.id === id);
    if (entry) {
      try {
        await deletePhotoSubmission(id, entry.cloudPhotoPath);
      } catch {
        return { ok: false };
      }
    }
    update((prev) => ({ ...prev, guestPhotos: prev.guestPhotos.filter((e) => e.id !== id) }));
    return { ok: true };
  };

  // Pulls in photos guests submitted from their own phone (via the separate
  // web page + Supabase). Uses the Supabase row's own id as the local entry
  // id, so re-running this is idempotent — already-synced entries are
  // skipped rather than duplicated.
  const syncFromCloud = async () => {
    const submissions = await fetchPhotoSubmissions(data.profile.weddingId);
    update((prev) => {
      const existingIds = new Set(prev.guestPhotos.map((e) => e.id));
      const newEntries = submissions.filter((s) => !existingIds.has(s.id)).map(mapSubmission);
      if (newEntries.length === 0) return prev;
      return { ...prev, guestPhotos: [...prev.guestPhotos, ...newEntries] };
    });
  };

  return { entries, deleteEntry, syncFromCloud };
}
