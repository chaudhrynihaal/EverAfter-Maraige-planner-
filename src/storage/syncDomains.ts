// What syncs between partners, and the pure logic for it: which entities a
// mutation changed, stamping them, building push payloads, and merging rows
// pulled from the server. Nothing here touches storage or the network, so
// all of it is unit-tested (__tests__/syncDomains-test.ts); the I/O lives in
// services/entitySync.ts and the loop in repositories/useEntitySync.ts.
import { AppData, CoupleProfile } from './types';

// Arrays in AppData that sync one row per entity. Everything absent stays on
// the device that wrote it:
//  - the Vault, whose whole purpose is being private from the partner;
//  - Ask Vera's chat history and device prefs (theme, app lock, active
//    seating plan);
//  - memories, guest videos and guest photos, which already sync per
//    wedding through their own uploaders.
export const SYNCED_LISTS = [
  'guests',
  'tasks',
  'budgetCategories',
  'transactions',
  'vendors',
  'seatingPlans',
  'bridalParty',
  'lookbookBoards',
  'timelineEvents',
  'weddingEvents',
  'emergencyKit',
  'nameChangeSteps',
  'originStory',
] as const;
export type SyncedList = (typeof SYNCED_LISTS)[number];

// The couple's shared settings sync as a single row: they're edited rarely
// and always together, so one last-write-wins row is plenty.
export const PLAN_DOMAIN = 'plan';
export const PLAN_ENTITY_ID = 'plan';

export type SyncDomain = SyncedList | typeof PLAN_DOMAIN;
export const ALL_SYNCED_DOMAINS: SyncDomain[] = [...SYNCED_LISTS, PLAN_DOMAIN];

export interface EntityRef {
  domain: SyncDomain;
  entityId: string;
}

export interface RemoteEntity {
  domain: string;
  entity_id: string;
  payload: Record<string, unknown>;
  deleted: boolean;
  // When the edit happened (decides last-write-wins).
  updated_at: string;
  // When the server saw it (drives the pull cursor). Server-assigned.
  server_at: string;
}

// ---------------------------------------------------------------------------
// Upgrade backfill
// ---------------------------------------------------------------------------
// Version 1 synced guests only. Weddings linked under it have two different
// copies of everything else (both phones were seeded with demo tasks and
// budget categories under different ids), so on upgrade the owner's copy is
// uploaded and the partner's is replaced by it — see useEntitySync.
export const SYNC_SCHEMA_VERSION = 2;
export const BACKFILL_DOMAINS: SyncDomain[] = [...SYNCED_LISTS.filter((d) => d !== 'guests'), PLAN_DOMAIN];
// Written by the owner's phone once its backfill is queued. A partner's
// phone waits for it before replacing its own copy, so it never clears its
// data for an owner who hasn't upgraded yet.
export const BACKFILL_MARKER = { domain: 'meta', entityId: `schema-${SYNC_SCHEMA_VERSION}` };

// ---------------------------------------------------------------------------
// Plan row
// ---------------------------------------------------------------------------

// mySlot, app lock, theme and the wedding secret are deliberately absent:
// they belong to the phone (or are secret), not to the couple.
const PLAN_PROFILE_FIELDS = [
  'partner1Name',
  'partner2Name',
  'engagementDate',
  'weddingDate',
  'currencyCode',
  'weddingDatePrecision',
  'partner1Role',
  'partner2Role',
  'city',
  'countryCode',
  'isDestination',
  'styles',
  'ceremonyType',
  'guestEstimate',
  'budgetUndecided',
  'partner1Photo',
  'partner2Photo',
] as const;
type PlanProfileFields = Pick<CoupleProfile, (typeof PLAN_PROFILE_FIELDS)[number]>;
export type PlanPayload = PlanProfileFields & { totalBudget: number };

export function planPayload(data: AppData): PlanPayload {
  const payload = { totalBudget: data.totalBudget } as PlanPayload;
  for (const field of PLAN_PROFILE_FIELDS) (payload as any)[field] = data.profile[field];
  return payload;
}

// ---------------------------------------------------------------------------
// Local changes → refs
// ---------------------------------------------------------------------------

// Works out what actually changed in a mutation so only those entities get
// queued. AppDataContext rewrites the whole blob on every keystroke, so
// without this every change would push every entity.
//
// Repositories update immutably, so an untouched domain keeps its array
// reference and is skipped outright — the per-entity comparison only runs
// for the domain that was actually edited.
export function diffSyncedEntities(prev: AppData, next: AppData): EntityRef[] {
  const refs: EntityRef[] = [];

  for (const domain of SYNCED_LISTS) {
    const before = prev[domain] as { id: string }[];
    const after = next[domain] as { id: string }[];
    if (before === after) continue;

    const beforeById = new Map(before.map((item) => [item.id, item]));
    const afterById = new Map(after.map((item) => [item.id, item]));

    for (const [id, item] of afterById) {
      const previous = beforeById.get(id);
      // Added, or changed in some way this device needs to publish.
      if (!previous || JSON.stringify(previous) !== JSON.stringify(item)) {
        refs.push({ domain, entityId: id });
      }
    }
    // Removed locally — queued so the other device learns it's gone rather
    // than pushing it straight back.
    for (const id of beforeById.keys()) {
      if (!afterById.has(id)) refs.push({ domain, entityId: id });
    }
  }

  if (
    (prev.profile !== next.profile || prev.totalBudget !== next.totalBudget) &&
    JSON.stringify(planPayload(prev)) !== JSON.stringify(planPayload(next))
  ) {
    refs.push({ domain: PLAN_DOMAIN, entityId: PLAN_ENTITY_ID });
  }

  return refs;
}

// Stamps updatedAt on everything diffSyncedEntities found, in one place, so
// no repository can forget to (an unstamped edit looks infinitely old and
// would lose every conflict). Deleted entities have nothing to stamp.
export function stampChanged(data: AppData, refs: EntityRef[], nowIso: string): AppData {
  if (refs.length === 0) return data;
  const next = { ...data } as AppData;
  const byDomain = new Map<SyncDomain, Set<string>>();
  for (const ref of refs) {
    if (!byDomain.has(ref.domain)) byDomain.set(ref.domain, new Set());
    byDomain.get(ref.domain)!.add(ref.entityId);
  }
  for (const [domain, ids] of byDomain) {
    if (domain === PLAN_DOMAIN) {
      next.planUpdatedAt = nowIso;
      continue;
    }
    const list = data[domain] as { id: string }[];
    (next as any)[domain] = list.map((item) => (ids.has(item.id) ? { ...item, updatedAt: nowIso } : item));
  }
  return next;
}

// Every entity in the given domains, for an initial upload (claiming a
// wedding) or the upgrade backfill.
export function refsFor(data: AppData, domains: readonly SyncDomain[]): EntityRef[] {
  const refs: EntityRef[] = [];
  for (const domain of domains) {
    if (domain === PLAN_DOMAIN) {
      refs.push({ domain, entityId: PLAN_ENTITY_ID });
      continue;
    }
    for (const item of data[domain] as { id: string }[]) refs.push({ domain, entityId: item.id });
  }
  return refs;
}

// What to push for a queued ref; null means it's gone (push a tombstone).
export function payloadFor(data: AppData, ref: EntityRef): Record<string, unknown> | null {
  if (ref.domain === PLAN_DOMAIN) {
    return { ...planPayload(data), updatedAt: data.planUpdatedAt };
  }
  const list = (data[ref.domain] as { id: string }[] | undefined) ?? [];
  const entity = list.find((item) => item.id === ref.entityId);
  return (entity as unknown as Record<string, unknown>) ?? null;
}

// Empties the given domains so the partner's copy can be pulled in clean —
// used when joining, signing in on a new phone, and the partner's side of
// the backfill. The plan row's stamp is cleared rather than its values, so
// names and dates stay visible until the shared ones arrive and then lose
// to them.
export function clearDomains(data: AppData, domains: readonly SyncDomain[]): AppData {
  const next = { ...data } as AppData;
  for (const domain of domains) {
    if (domain === PLAN_DOMAIN) next.planUpdatedAt = undefined;
    else (next as any)[domain] = [];
  }
  return next;
}

// This phone's data, ready to take on a partner's wedding: every shared
// domain emptied for a clean pull, onboarding skipped (the couple's names and
// dates arrive with the plan row) and the one-time location-based currency
// detect switched off so it can't overwrite the shared currency.
export function adoptSharedWedding(
  data: AppData,
  link: Pick<CoupleProfile, 'weddingId' | 'mySlot'> & Partial<Pick<CoupleProfile, 'weddingSecret'>>
): AppData {
  const cleared = clearDomains(data, ALL_SYNCED_DOMAINS);
  return {
    ...cleared,
    profile: { ...cleared.profile, ...link, onboardingComplete: true, currencyAutoDetected: true },
  };
}

// ---------------------------------------------------------------------------
// Remote rows → local
// ---------------------------------------------------------------------------

export interface Timestamped {
  id: string;
  updatedAt?: string;
  createdAt?: string;
}

const stamp = (entity: Timestamped | undefined): number =>
  entity ? Date.parse(entity.updatedAt ?? entity.createdAt ?? '') || 0 : 0;

// Applies one remote row onto a local array. The remote only wins if it is
// genuinely newer — otherwise a slow pull could clobber an edit the user
// made seconds ago on this device.
export function mergeRemoteEntity<T extends Timestamped>(local: T[], remote: RemoteEntity): T[] {
  const existing = local.find((item) => item.id === remote.entity_id);
  const remoteAt = Date.parse(remote.updated_at) || 0;
  if (existing && stamp(existing) >= remoteAt) return local;

  if (remote.deleted) {
    return existing ? local.filter((item) => item.id !== remote.entity_id) : local;
  }

  const incoming = { ...(remote.payload as unknown as T), updatedAt: remote.updated_at };
  return existing ? local.map((item) => (item.id === remote.entity_id ? incoming : item)) : [...local, incoming];
}

const isSyncedList = (domain: string): domain is SyncedList => (SYNCED_LISTS as readonly string[]).includes(domain);

// Folds a batch of pulled rows into AppData. Rows for domains this version
// doesn't know (a newer app on the partner's phone, the backfill marker) are
// skipped, not errors. Returns the same object when nothing changed, so the
// caller can skip a re-render.
export function applyRemoteRows(data: AppData, rows: RemoteEntity[]): AppData {
  let next = data;
  for (const row of rows) {
    if (isSyncedList(row.domain)) {
      const before = next[row.domain] as unknown as Timestamped[];
      const after = mergeRemoteEntity(before, row);
      if (after !== before) next = { ...next, [row.domain]: after };
    } else if (row.domain === PLAN_DOMAIN && row.entity_id === PLAN_ENTITY_ID && !row.deleted) {
      const localAt = Date.parse(next.planUpdatedAt ?? '') || 0;
      if (localAt >= (Date.parse(row.updated_at) || 0)) continue;
      const remote = row.payload as Partial<PlanPayload>;
      const profile = { ...next.profile };
      for (const field of PLAN_PROFILE_FIELDS) {
        if (field in remote) (profile as any)[field] = (remote as any)[field];
      }
      next = {
        ...next,
        profile,
        totalBudget: typeof remote.totalBudget === 'number' ? remote.totalBudget : next.totalBudget,
        planUpdatedAt: row.updated_at,
      };
    }
  }
  return next;
}
