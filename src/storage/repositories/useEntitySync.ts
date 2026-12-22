import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useAppData } from '../AppDataContext';
import { coupleClient, weddingMembers } from '../../services/auth';
import { supabaseConfigured } from '../../services/supabase';
import {
  EntityRef,
  PushableEntity,
  RemoteEntity,
  SyncState,
  dropFromOutbox,
  enqueue,
  hasBackfillMarker,
  loadCursor,
  loadOutbox,
  loadSchemaVersion,
  markSchemaCurrent,
  onPumpRequested,
  publishSyncState,
  pullEntities,
  pushBackfillMarker,
  pushEntities,
  resetCursor,
} from '../../services/entitySync';
import { BACKFILL_DOMAINS, SYNC_SCHEMA_VERSION, applyRemoteRows, clearDomains, payloadFor, refsFor } from '../syncDomains';

// Drives partner-to-partner sync. Mounted exactly once, at the navigation
// root, next to useMemorySync — one loop, not one per screen.
//
// Same pumping triggers that uploader settled on: connectivity regained,
// foreground, a slow timer while active, and immediately after a local edit
// (AppDataContext calls requestPump). Plus a realtime subscription, so the
// other partner's change arrives without waiting for the timer.
const PUMP_INTERVAL_MS = 20_000;

export function useEntitySync(weddingId: string | null, userId: string | null) {
  const { data, update } = useAppData();
  const [state, setLocalState] = useState<SyncState>('off');

  // Mirrored to the module-level observable so screens can show it without
  // this hook being mounted more than once.
  const setState = useCallback((next: SyncState) => {
    setLocalState(next);
    publishSyncState(next);
  }, []);

  const dataRef = useRef(data);
  dataRef.current = data;
  const weddingIdRef = useRef(weddingId);
  weddingIdRef.current = weddingId;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  const pumpingRef = useRef(false);
  const onlineRef = useRef(true);

  // Pulled rows go through fromSync, so applying them never queues them
  // straight back to the server (see UpdateOptions in AppDataContext).
  const applyRemote = useCallback(
    (rows: RemoteEntity[]) => {
      if (rows.length === 0) return;
      update((prev) => applyRemoteRows(prev, rows), { fromSync: true });
    },
    [update]
  );

  // One-time upgrade for weddings linked when only guests synced (see
  // BACKFILL_DOMAINS). The owner's phone uploads its copy of everything else
  // and leaves a marker; the partner's phone waits for that marker, then
  // drops its own copy and pulls the owner's. Returns true while this phone
  // is still waiting — its edits to those domains stay queued meanwhile.
  const backfillPending = useCallback(
    async (wedding: string, user: string): Promise<boolean> => {
      if ((await loadSchemaVersion()) >= SYNC_SCHEMA_VERSION) return false;

      const me = (await weddingMembers(wedding)).find((m) => m.userId === user);
      if (me?.role === 'owner') {
        await enqueue(refsFor(dataRef.current, BACKFILL_DOMAINS));
        await pushBackfillMarker(wedding, user);
        await markSchemaCurrent();
        return false;
      }

      if (!(await hasBackfillMarker(wedding))) return true;
      await dropFromOutbox(BACKFILL_DOMAINS);
      update((prev) => clearDomains(prev, BACKFILL_DOMAINS), { fromSync: true });
      // The owner's rows may be older than this phone's cursor.
      await resetCursor();
      await markSchemaCurrent();
      return false;
    },
    [update]
  );

  const pump = useCallback(async () => {
    const wedding = weddingIdRef.current;
    const user = userIdRef.current;
    if (!supabaseConfigured || !wedding || !user) {
      setState('off');
      return;
    }
    if (pumpingRef.current) return;
    if (!onlineRef.current) {
      setState('offline');
      return;
    }

    pumpingRef.current = true;
    setState('syncing');
    try {
      // Push first: this device's own edits should be the ones a
      // simultaneous pull is resolved against, not the other way round.
      const waiting = await backfillPending(wedding, user);
      const held = new Set<string>(waiting ? BACKFILL_DOMAINS : []);
      const queued: EntityRef[] = (await loadOutbox()).filter((ref) => !held.has(ref.domain));
      if (queued.length > 0) {
        const snapshot = dataRef.current;
        const items: PushableEntity[] = queued.map((ref) => ({ ref, payload: payloadFor(snapshot, ref) }));
        await pushEntities(wedding, user, items);
      }

      applyRemote(await pullEntities(wedding, await loadCursor()));
      setState('synced');
    } catch {
      // Offline, a rejected write, an expired token — all land here and the
      // outbox keeps its entries, so the next pump retries them.
      setState('offline');
    } finally {
      pumpingRef.current = false;
    }
  }, [applyRemote, backfillPending, setState]);

  // Local edits ask for an immediate pump instead of waiting out the timer.
  useEffect(() => {
    onPumpRequested(() => {
      pump();
    });
    return () => onPumpRequested(null);
  }, [pump]);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((netState) => {
      const wasOffline = !onlineRef.current;
      onlineRef.current = !!netState.isConnected;
      if (wasOffline && onlineRef.current) pump();
    });
    return unsubscribe;
  }, [pump]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (status: AppStateStatus) => {
      if (status === 'active') pump();
    });
    return () => sub.remove();
  }, [pump]);

  useEffect(() => {
    pump();
    const id = setInterval(() => pump(), PUMP_INTERVAL_MS);
    return () => clearInterval(id);
  }, [pump]);

  // The partner's edits, live. The payload is ignored on purpose — pulling
  // through the normal path keeps one merge/cursor code path instead of two.
  useEffect(() => {
    if (!supabaseConfigured || !weddingId || !userId) return;
    const channel = coupleClient
      .channel(`wedding_entities:${weddingId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'wedding_entities', filter: `wedding_id=eq.${weddingId}` },
        () => pump()
      )
      .subscribe();
    return () => {
      coupleClient.removeChannel(channel);
    };
  }, [weddingId, userId, pump]);

  return { state, pump };
}
