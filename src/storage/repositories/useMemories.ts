import { useAppData } from '../AppDataContext';
import { Memory, MemoryMood, MemoryPrivacy, MemorySource, MemoryType } from '../types';
import { generateId } from '../../utils/id';
import { discardCapture } from '../../services/memoryStorage';
import { deleteMemoryRow, setMemoryModeration, supabaseConfigured } from '../../services/supabase';

export interface NewMemoryInput {
  type: MemoryType;
  localUri: string;
  caption: string;
  mood: MemoryMood | null;
  privacy: MemoryPrivacy;
  eventTag: string | null;
  latitude: number | null;
  longitude: number | null;
  durationSeconds: number | null;
  capturedAt: string;
  capturedBy: string;
}

export function useMemories() {
  const { data, update } = useAppData();
  const memories = data.memories;

  // Everything the couple sees in their own timeline: their own captures plus
  // guest submissions they've approved. Pending/rejected guest uploads stay
  // out until they're reviewed.
  const visibleMemories = memories
    .filter((m) => m.source === 'couple' || m.moderationStatus === 'approved')
    .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));

  const pendingGuestMemories = memories
    .filter((m) => m.source === 'guest' && m.moderationStatus === 'pending')
    .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));

  // Counter on the FAB — the couple's own sense of "how much have we
  // captured", so it counts what's in their timeline, not unreviewed uploads.
  const memoryCount = visibleMemories.length;

  const addMemory = (input: NewMemoryInput): Memory => {
    const memory: Memory = {
      id: generateId(),
      type: input.type,
      localUri: input.localUri,
      remoteUrl: null,
      storagePath: null,
      caption: input.caption.trim(),
      mood: input.mood,
      privacy: input.privacy,
      eventTag: input.eventTag,
      latitude: input.latitude,
      longitude: input.longitude,
      durationSeconds: input.durationSeconds,
      transcript: null,
      capturedAt: input.capturedAt,
      capturedBy: input.capturedBy,
      source: 'couple',
      guestName: null,
      moderationStatus: 'n/a',
      syncStatus: 'pending',
      retryCount: 0,
      errorMessage: null,
      createdAt: new Date().toISOString(),
    };
    update((prev) => ({ ...prev, memories: [memory, ...prev.memories] }));
    return memory;
  };

  const updateMemory = (id: string, patch: Partial<Memory>) => {
    update((prev) => ({
      ...prev,
      memories: prev.memories.map((m) => (m.id === id ? { ...m, ...patch } : m)),
    }));
  };

  // Merges rows pulled down from Supabase. Rows the app already knows about
  // are left alone apart from their moderation status (another device may
  // have approved a guest submission), so a sync never clobbers a local
  // caption edit that hasn't been pushed yet.
  const mergeRemoteMemories = (incoming: Memory[]) => {
    update((prev) => {
      const byId = new Map(prev.memories.map((m) => [m.id, m]));
      for (const remote of incoming) {
        const existing = byId.get(remote.id);
        if (!existing) {
          byId.set(remote.id, remote);
        } else if (existing.source === 'guest' && existing.moderationStatus !== remote.moderationStatus) {
          byId.set(remote.id, { ...existing, moderationStatus: remote.moderationStatus });
        }
      }
      return { ...prev, memories: [...byId.values()] };
    });
  };

  const moderateGuestMemory = async (id: string, status: 'approved' | 'rejected'): Promise<{ ok: boolean }> => {
    const memory = memories.find((m) => m.id === id);
    if (!memory) return { ok: false };
    // Optimistic — the review screen should feel instant, and a failed
    // remote write is re-applied on the next sync rather than blocking.
    updateMemory(id, { moderationStatus: status });
    if (!supabaseConfigured) return { ok: true };
    try {
      await setMemoryModeration(id, status);
      return { ok: true };
    } catch {
      return { ok: false };
    }
  };

  const deleteMemory = async (id: string): Promise<{ ok: boolean }> => {
    const memory = memories.find((m) => m.id === id);
    if (!memory) return { ok: false };
    // Remote first: deleting locally while the row survives would just have
    // the next sync pull it straight back in.
    if (supabaseConfigured && memory.storagePath) {
      try {
        await deleteMemoryRow(id, memory.storagePath);
      } catch {
        return { ok: false };
      }
    }
    await discardCapture(memory.localUri);
    update((prev) => ({ ...prev, memories: prev.memories.filter((m) => m.id !== id) }));
    return { ok: true };
  };

  const retryFailed = () => {
    update((prev) => ({
      ...prev,
      memories: prev.memories.map((m) =>
        m.syncStatus === 'failed' ? { ...m, syncStatus: 'pending', retryCount: 0, errorMessage: null } : m
      ),
    }));
  };

  const countsBySource = (source: MemorySource) => memories.filter((m) => m.source === source).length;

  return {
    memories,
    visibleMemories,
    pendingGuestMemories,
    memoryCount,
    addMemory,
    updateMemory,
    mergeRemoteMemories,
    moderateGuestMemory,
    deleteMemory,
    retryFailed,
    countsBySource,
  };
}
