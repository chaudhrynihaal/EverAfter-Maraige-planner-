// The sync engine behind two-partner collaboration.
//
// Shaped after the Memory Capture uploader (services/memorySync.ts), which
// already proved the pattern here: write locally first, queue the change,
// drain the queue when the network allows, and key everything on the local
// id so a retry upserts instead of duplicating.
//
// Local stays the source of truth, so the app keeps working with no
// connection — the queue just gets longer. Conflicts resolve last-write-wins
// per *entity*: two partners editing different guests both win; the same
// guest edited twice resolves to the later updatedAt.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { coupleClient } from './auth';
import { BACKFILL_MARKER, EntityRef, RemoteEntity, SYNC_SCHEMA_VERSION, SyncDomain } from '../storage/syncDomains';

const OUTBOX_KEY = 'everafter.sync.outbox.v1';
const CURSOR_KEY = 'everafter.sync.cursor.v1';
const SCHEMA_KEY = 'everafter.sync.schema';

// What syncs, and the pure diff/merge logic, live in storage/syncDomains.ts.
// Re-exported so callers that only deal with the queue have one import.
export type { SyncDomain, EntityRef, RemoteEntity } from '../storage/syncDomains';
export { mergeRemoteEntity } from '../storage/syncDomains';

const refKey = (ref: EntityRef) => `${ref.domain}:${ref.entityId}`;

// Lets a local edit wake the sync loop immediately instead of waiting for
// the next timer tick — registered by useEntitySync, called by
// AppDataContext right after it queues a change.
let pumpRequest: (() => void) | null = null;
export function onPumpRequested(fn: (() => void) | null): void {
  pumpRequest = fn;
}
export function requestPump(): void {
  pumpRequest?.();
}

// The sync loop runs once at the navigation root, but screens further down
// (the guest list) want to show its state. A tiny observable beats threading
// another provider through the tree for one string.
export type SyncState = 'off' | 'offline' | 'syncing' | 'synced';
let syncState: SyncState = 'off';
const syncListeners = new Set<(state: SyncState) => void>();

export function publishSyncState(next: SyncState): void {
  if (next === syncState) return;
  syncState = next;
  syncListeners.forEach((listener) => listener(next));
}

export function getSyncState(): SyncState {
  return syncState;
}

export function subscribeSyncState(listener: (state: SyncState) => void): () => void {
  syncListeners.add(listener);
  return () => syncListeners.delete(listener);
}

// ---------------------------------------------------------------------------
// Outbox — survives a kill, so an edit made in airplane mode isn't lost when
// the app is swiped away before it reconnects.
// ---------------------------------------------------------------------------

export async function loadOutbox(): Promise<EntityRef[]> {
  try {
    const raw = await AsyncStorage.getItem(OUTBOX_KEY);
    return raw ? (JSON.parse(raw) as EntityRef[]) : [];
  } catch {
    return [];
  }
}

async function saveOutbox(refs: EntityRef[]): Promise<void> {
  try {
    await AsyncStorage.setItem(OUTBOX_KEY, JSON.stringify(refs));
  } catch {
    // A failed outbox write just means this change re-syncs on the next
    // full push; never worth surfacing to someone planning a wedding.
  }
}

export async function enqueue(refs: EntityRef[]): Promise<void> {
  if (refs.length === 0) return;
  const existing = await loadOutbox();
  const seen = new Set(existing.map(refKey));
  const merged = [...existing];
  for (const ref of refs) {
    if (!seen.has(refKey(ref))) {
      seen.add(refKey(ref));
      merged.push(ref);
    }
  }
  await saveOutbox(merged);
}

async function dequeue(done: EntityRef[]): Promise<void> {
  if (done.length === 0) return;
  const doneKeys = new Set(done.map(refKey));
  const remaining = (await loadOutbox()).filter((ref) => !doneKeys.has(refKey(ref)));
  await saveOutbox(remaining);
}

// Drops queued refs for whole domains — the partner's side of the upgrade
// backfill, whose local copies of those domains are about to be replaced.
export async function dropFromOutbox(domains: readonly SyncDomain[]): Promise<void> {
  const drop = new Set<string>(domains);
  await saveOutbox((await loadOutbox()).filter((ref) => !drop.has(ref.domain)));
}

// ---------------------------------------------------------------------------
// Pull cursor
// ---------------------------------------------------------------------------

export async function loadCursor(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(CURSOR_KEY);
  } catch {
    return null;
  }
}

async function saveCursor(iso: string): Promise<void> {
  try {
    await AsyncStorage.setItem(CURSOR_KEY, iso);
  } catch {
    // Worst case the next pull re-fetches rows already merged, which is
    // harmless — the merge is idempotent.
  }
}

// Forces the next pull to fetch everything again; the outbox is kept.
export async function resetCursor(): Promise<void> {
  try {
    await AsyncStorage.removeItem(CURSOR_KEY);
  } catch {
    // Non-fatal: see resetSyncState.
  }
}

export async function resetSyncState(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([OUTBOX_KEY, CURSOR_KEY]);
  } catch {
    // Non-fatal: a stale cursor only costs one redundant pull.
  }
}

// ---------------------------------------------------------------------------
// Schema version (see the upgrade backfill in storage/syncDomains.ts)
// ---------------------------------------------------------------------------

// Installs that never ran the old guests-only sync have no stored version;
// they're treated as version 1, since only a linked wedding ever syncs and
// claim/join mark themselves current straight away.
export async function loadSchemaVersion(): Promise<number> {
  try {
    return Number(await AsyncStorage.getItem(SCHEMA_KEY)) || 1;
  } catch {
    return 1;
  }
}

export async function markSchemaCurrent(): Promise<void> {
  try {
    await AsyncStorage.setItem(SCHEMA_KEY, String(SYNC_SCHEMA_VERSION));
  } catch {
    // Worst case the backfill check runs again next launch, and it's
    // idempotent on both sides.
  }
}

export async function pushBackfillMarker(weddingId: string, userId: string): Promise<void> {
  const { error } = await coupleClient.from('wedding_entities').upsert(
    {
      wedding_id: weddingId,
      domain: BACKFILL_MARKER.domain,
      entity_id: BACKFILL_MARKER.entityId,
      payload: {},
      deleted: false,
      updated_at: new Date().toISOString(),
      updated_by: userId,
    },
    { onConflict: 'wedding_id,domain,entity_id' }
  );
  if (error) throw error;
}

export async function hasBackfillMarker(weddingId: string): Promise<boolean> {
  const { data, error } = await coupleClient
    .from('wedding_entities')
    .select('entity_id')
    .eq('wedding_id', weddingId)
    .eq('domain', BACKFILL_MARKER.domain)
    .eq('entity_id', BACKFILL_MARKER.entityId)
    .limit(1);
  if (error) throw error;
  return (data ?? []).length > 0;
}

// ---------------------------------------------------------------------------
// Push / pull
// ---------------------------------------------------------------------------

export interface PushableEntity {
  ref: EntityRef;
  payload: Record<string, unknown> | null; // null = deleted
}

// Upsert on the composite primary key, so a retry after a response we never
// saw updates the same row instead of erroring or duplicating.
//
// updated_at comes from the entity itself, never from the clock at push
// time. Stamping "now" here would make this device's own row come back from
// the next pull looking newer than the local copy, overwrite it, register as
// a local change, re-queue, and push again — an endless loop.
const PUSH_CHUNK = 200;

export async function pushEntities(weddingId: string, userId: string, items: PushableEntity[]): Promise<void> {
  if (items.length === 0) return;
  const rows = items.map(({ ref, payload }) => ({
    wedding_id: weddingId,
    domain: ref.domain,
    entity_id: ref.entityId,
    payload: payload ?? {},
    deleted: payload === null,
    updated_at: (payload?.updatedAt as string) || (payload?.createdAt as string) || new Date().toISOString(),
    updated_by: userId,
  }));

  // Chunked so a first upload of a whole plan is several small requests
  // rather than one huge one, and each chunk leaves the queue as soon as it
  // lands — a failure part-way only retries what didn't make it.
  for (let i = 0; i < rows.length; i += PUSH_CHUNK) {
    const { error } = await coupleClient
      .from('wedding_entities')
      .upsert(rows.slice(i, i + PUSH_CHUNK), { onConflict: 'wedding_id,domain,entity_id' });
    if (error) throw error;
    await dequeue(items.slice(i, i + PUSH_CHUNK).map((item) => item.ref));
  }
}

// Ordered by server_at, not updated_at — see the column comments in
// collaboration.sql for why the two can't be the same value.
//
// Paged by offset within one `since`, never by moving the cursor between
// pages: every row of one upsert shares the same server_at, so cutting a page
// in the middle of a batch and continuing with gt(server_at) would skip the
// rest of it. The cursor only moves once everything is in.
const PULL_PAGE = 1000;

export async function pullEntities(weddingId: string, since: string | null): Promise<RemoteEntity[]> {
  const rows: RemoteEntity[] = [];
  for (let from = 0; ; from += PULL_PAGE) {
    let query = coupleClient
      .from('wedding_entities')
      .select('domain, entity_id, payload, deleted, updated_at, server_at')
      .eq('wedding_id', weddingId)
      .order('server_at', { ascending: true })
      .order('domain', { ascending: true })
      .order('entity_id', { ascending: true })
      .range(from, from + PULL_PAGE - 1);
    if (since) query = query.gt('server_at', since);

    const { data, error } = await query;
    if (error) throw error;
    const page = (data ?? []) as RemoteEntity[];
    rows.push(...page);
    if (page.length < PULL_PAGE) break;
  }

  if (rows.length > 0) await saveCursor(rows[rows.length - 1].server_at);
  return rows;
}
