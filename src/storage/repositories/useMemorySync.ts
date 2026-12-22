import { useCallback, useEffect, useRef } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useAppData } from '../AppDataContext';
import { Memory } from '../types';
import { backoffDelayFor, MAX_CONCURRENT_UPLOADS, uploadMemory } from '../../services/memorySync';
import { fetchMemoryRows, publicMemoryUrl, supabaseConfigured } from '../../services/supabase';

// Drives the offline sync queue. Mounted exactly once, at the navigation
// root (see MemoryFab's host), so there's a single queue rather than one per
// screen.
//
// There's no true iOS background execution here on purpose — Expo Go can't
// provide it. Instead the queue is pumped whenever the app is actually
// usable: on connectivity regained, on foreground, on a slow timer while
// active, and whenever a new capture lands.
const PUMP_INTERVAL_MS = 20_000;

export function useMemorySync() {
  const { data, update } = useAppData();
  const weddingId = data.profile.weddingId;

  // Refs, not state: the pump is re-entrant and reads the latest queue at
  // call time, so re-creating it on every memories change would cancel
  // in-flight timers for no reason.
  const memoriesRef = useRef(data.memories);
  memoriesRef.current = data.memories;
  const weddingIdRef = useRef(weddingId);
  weddingIdRef.current = weddingId;

  const activeRef = useRef<Set<string>>(new Set());
  const nextAttemptRef = useRef<Map<string, number>>(new Map());
  const isCellularRef = useRef(false);
  const isOnlineRef = useRef(true);
  const pumpingRef = useRef(false);

  const patchMemory = useCallback(
    (id: string, patch: Partial<Memory>) => {
      update((prev) => ({
        ...prev,
        memories: prev.memories.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      }));
    },
    [update]
  );

  const pump = useCallback(async () => {
    if (pumpingRef.current) return;
    if (!supabaseConfigured || !isOnlineRef.current || !weddingIdRef.current) return;

    pumpingRef.current = true;
    try {
      const now = Date.now();
      const slots = MAX_CONCURRENT_UPLOADS - activeRef.current.size;
      if (slots <= 0) return;

      const ready = memoriesRef.current
        .filter((m) => m.source === 'couple' && m.syncStatus === 'pending' && !activeRef.current.has(m.id))
        .filter((m) => (nextAttemptRef.current.get(m.id) ?? 0) <= now)
        // Oldest first so a backlog of offline captures uploads in the order
        // they were taken rather than newest-first.
        .sort((a, b) => a.capturedAt.localeCompare(b.capturedAt))
        .slice(0, slots);

      await Promise.all(
        ready.map(async (memory) => {
          activeRef.current.add(memory.id);
          patchMemory(memory.id, { syncStatus: 'uploading', errorMessage: null });
          try {
            const outcome = await uploadMemory(memory, {
              weddingId: weddingIdRef.current,
              isCellular: isCellularRef.current,
            });

            if (outcome.status === 'synced') {
              // Local file is deliberately kept — the timeline keeps reading
              // from disk so it stays instant and works offline.
              patchMemory(memory.id, {
                syncStatus: 'synced',
                storagePath: outcome.storagePath,
                remoteUrl: outcome.remoteUrl,
                retryCount: 0,
                errorMessage: null,
              });
              nextAttemptRef.current.delete(memory.id);
            } else if (outcome.status === 'deferred') {
              // Not a failure — don't burn a retry, just wait for wi-fi.
              patchMemory(memory.id, { syncStatus: 'pending', errorMessage: outcome.reason });
            } else if (outcome.status === 'dropped') {
              patchMemory(memory.id, { syncStatus: 'failed', errorMessage: outcome.reason });
              nextAttemptRef.current.delete(memory.id);
            } else {
              const retryCount = memory.retryCount + 1;
              const delay = backoffDelayFor(retryCount);
              if (delay === null) {
                patchMemory(memory.id, { syncStatus: 'failed', retryCount, errorMessage: outcome.reason });
                nextAttemptRef.current.delete(memory.id);
              } else {
                nextAttemptRef.current.set(memory.id, Date.now() + delay);
                patchMemory(memory.id, { syncStatus: 'pending', retryCount, errorMessage: outcome.reason });
              }
            }
          } finally {
            activeRef.current.delete(memory.id);
          }
        })
      );
    } finally {
      pumpingRef.current = false;
    }
  }, [patchMemory]);

  // Pulls guest submissions (and anything synced from the partner's device)
  // down into the local store. Failures are silent — this is a nicety on top
  // of a local-first timeline, never something that should surface an error.
  const pullRemote = useCallback(async () => {
    if (!supabaseConfigured || !weddingIdRef.current) return;
    try {
      const rows = await fetchMemoryRows(weddingIdRef.current);
      const known = new Set(memoriesRef.current.map((m) => m.id));
      const incoming: Memory[] = rows.map((row) => ({
        id: row.id,
        type: row.type,
        localUri: null,
        remoteUrl: publicMemoryUrl(row.storage_path),
        storagePath: row.storage_path,
        caption: row.caption ?? '',
        mood: (row.mood as Memory['mood']) ?? null,
        privacy: row.privacy,
        eventTag: row.event_tag,
        latitude: row.latitude,
        longitude: row.longitude,
        durationSeconds: row.duration_seconds,
        transcript: row.transcript,
        capturedAt: row.captured_at,
        capturedBy: row.captured_by ?? '',
        source: row.source,
        guestName: row.guest_name,
        moderationStatus: row.moderation_status,
        syncStatus: 'synced',
        retryCount: 0,
        errorMessage: null,
        createdAt: row.created_at,
      }));

      const fresh = incoming.filter((m) => !known.has(m.id));
      const moderationChanged = incoming.filter((m) => {
        const existing = memoriesRef.current.find((e) => e.id === m.id);
        return existing && existing.source === 'guest' && existing.moderationStatus !== m.moderationStatus;
      });
      if (fresh.length === 0 && moderationChanged.length === 0) return;

      update((prev) => {
        const byId = new Map(prev.memories.map((m) => [m.id, m]));
        for (const remote of [...fresh, ...moderationChanged]) {
          const existing = byId.get(remote.id);
          byId.set(remote.id, existing ? { ...existing, moderationStatus: remote.moderationStatus } : remote);
        }
        return { ...prev, memories: [...byId.values()] };
      });
    } catch {
      // Offline or RLS hiccup — the next pump tries again.
    }
  }, [update]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const wasOffline = !isOnlineRef.current;
      isOnlineRef.current = !!state.isConnected;
      isCellularRef.current = state.type === 'cellular';
      if (wasOffline && isOnlineRef.current) {
        pump();
        pullRemote();
      }
    });
    return unsubscribe;
  }, [pump, pullRemote]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'active') {
        pump();
        pullRemote();
      }
    });
    return () => sub.remove();
  }, [pump, pullRemote]);

  useEffect(() => {
    pump();
    pullRemote();
    const id = setInterval(() => pump(), PUMP_INTERVAL_MS);
    return () => clearInterval(id);
  }, [pump, pullRemote]);

  // A brand-new capture should start uploading immediately rather than
  // waiting out the interval.
  const pendingCount = data.memories.filter((m) => m.syncStatus === 'pending').length;
  useEffect(() => {
    if (pendingCount > 0) pump();
  }, [pendingCount, pump]);

  return { pump, pullRemote };
}
