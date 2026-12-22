import { AppData } from '../src/storage/types';
import { DEFAULT_WEDDING_DETAILS } from '../src/storage/defaults';
import {
  ALL_SYNCED_DOMAINS,
  BACKFILL_DOMAINS,
  RemoteEntity,
  SYNCED_LISTS,
  adoptSharedWedding,
  applyRemoteRows,
  clearDomains,
  diffSyncedEntities,
  payloadFor,
  refsFor,
  stampChanged,
} from '../src/storage/syncDomains';

const T0 = '2026-10-01T00:00:00.000Z';
const T1 = '2026-10-02T00:00:00.000Z';
const T2 = '2026-10-03T00:00:00.000Z';

// Just enough AppData for the sync logic; everything it doesn't read is cast.
function fixture(): AppData {
  return {
    profile: {
      weddingId: 'w1',
      weddingSecret: 'secret-1',
      partner1Name: 'Sam',
      partner2Name: 'Alex',
      engagementDate: null,
      weddingDate: '2027-06-01',
      onboardingComplete: true,
      appLockEnabled: false,
      appLockPin: null,
      biometricEnabled: false,
      themeMode: 'system',
      activeProfileName: null,
      currencyCode: 'GBP',
      currencyAutoDetected: true,
      ...DEFAULT_WEDDING_DETAILS,
      weddingDatePrecision: 'exact',
      mySlot: 1,
    },
    originStory: [],
    tasks: [{ id: 't1', title: 'Book venue', createdAt: T0 } as any],
    budgetCategories: [{ id: 'c1', name: 'Venue', allocated: 0 }],
    transactions: [],
    totalBudget: 20000,
    guests: [{ id: 'g1', fullName: 'Pat', createdAt: T0 } as any],
    vendors: [],
    seatingPlans: [{ id: 'p1', name: 'Plan 1', tables: [], hallWidth: 900, hallHeight: 1200 }],
    activeSeatingPlanId: 'p1',
    bridalParty: [],
    lookbookBoards: [],
    timelineEvents: [],
    weddingEvents: [],
    emergencyKit: [],
    chatMessages: [],
    vault: { pin: null, decoyMode: false, ringBudget: 0, ringSizeNotes: 'secret', ringSizePhotoUri: null, secretNotes: '' },
    nameChangeSteps: [],
    videoGuestbook: [],
    guestPhotos: [],
    memories: [],
    seeded: true,
  };
}

const row = (over: Partial<RemoteEntity>): RemoteEntity => ({
  domain: 'tasks',
  entity_id: 't1',
  payload: {},
  deleted: false,
  updated_at: T1,
  server_at: T1,
  ...over,
});

describe('diffSyncedEntities', () => {
  it('finds nothing when nothing changed', () => {
    const data = fixture();
    expect(diffSyncedEntities(data, { ...data })).toEqual([]);
  });

  it('finds added, edited and removed entities across domains', () => {
    const prev = fixture();
    const next = {
      ...prev,
      tasks: [{ ...prev.tasks[0], done: true }],
      vendors: [{ id: 'v1', name: 'Florist' } as any],
      budgetCategories: [],
    };
    expect(diffSyncedEntities(prev, next)).toEqual(
      expect.arrayContaining([
        { domain: 'tasks', entityId: 't1' },
        { domain: 'vendors', entityId: 'v1' },
        { domain: 'budgetCategories', entityId: 'c1' },
      ])
    );
  });

  it('queues the plan row when a shared setting changes', () => {
    const prev = fixture();
    const next = { ...prev, profile: { ...prev.profile, weddingDate: '2027-07-01' } };
    expect(diffSyncedEntities(prev, next)).toEqual([{ domain: 'plan', entityId: 'plan' }]);
    expect(diffSyncedEntities(prev, { ...prev, totalBudget: 25000 })).toEqual([{ domain: 'plan', entityId: 'plan' }]);
  });

  it('never queues device-only settings or the Vault', () => {
    const prev = fixture();
    const next = {
      ...prev,
      profile: { ...prev.profile, themeMode: 'dark' as const, appLockEnabled: true },
      vault: { ...prev.vault, secretNotes: 'ring from Tiffany' },
      chatMessages: [{ id: 'm1', role: 'user' as const, text: 'hi', createdAt: T0 }],
      activeSeatingPlanId: 'other',
    };
    expect(diffSyncedEntities(prev, next)).toEqual([]);
  });
});

describe('stampChanged', () => {
  it('stamps exactly the changed entities and the plan', () => {
    const data = fixture();
    const out = stampChanged(
      data,
      [
        { domain: 'tasks', entityId: 't1' },
        { domain: 'plan', entityId: 'plan' },
      ],
      T2
    );
    expect(out.tasks[0].updatedAt).toBe(T2);
    expect(out.planUpdatedAt).toBe(T2);
    expect(out.budgetCategories).toBe(data.budgetCategories);
  });

  it('ignores refs for deleted entities', () => {
    const data = fixture();
    expect(stampChanged(data, [{ domain: 'tasks', entityId: 'gone' }], T2).tasks).toEqual(data.tasks);
  });
});

describe('payloadFor', () => {
  it('returns the entity, or null once it is gone', () => {
    const data = fixture();
    expect(payloadFor(data, { domain: 'tasks', entityId: 't1' })).toMatchObject({ title: 'Book venue' });
    expect(payloadFor(data, { domain: 'tasks', entityId: 'nope' })).toBeNull();
  });

  it('builds the plan row from profile fields only', () => {
    const data = { ...fixture(), planUpdatedAt: T1 };
    const payload = payloadFor(data, { domain: 'plan', entityId: 'plan' });
    expect(payload).toEqual({
      partner1Name: 'Sam',
      partner2Name: 'Alex',
      engagementDate: null,
      weddingDate: '2027-06-01',
      currencyCode: 'GBP',
      ...DEFAULT_WEDDING_DETAILS,
      weddingDatePrecision: 'exact',
      totalBudget: 20000,
      updatedAt: T1,
    });
    expect(payload).not.toHaveProperty('mySlot');
    expect(payload).not.toHaveProperty('weddingSecret');
    expect(payload).not.toHaveProperty('appLockPin');
  });
});

describe('applyRemoteRows', () => {
  it('merges rows into the right domains', () => {
    const out = applyRemoteRows(fixture(), [
      row({ payload: { id: 't1', title: 'Book the barn', createdAt: T0 } }),
      row({ domain: 'vendors', entity_id: 'v9', payload: { id: 'v9', name: 'DJ' } }),
    ]);
    expect(out.tasks[0]).toMatchObject({ title: 'Book the barn', updatedAt: T1 });
    expect(out.vendors).toEqual([{ id: 'v9', name: 'DJ', updatedAt: T1 }]);
  });

  it('returns the same object when nothing applies (no re-render, no echo)', () => {
    const data = fixture();
    data.tasks[0].updatedAt = T2;
    const out = applyRemoteRows(data, [
      row({ payload: { id: 't1', title: 'older' } }),
      row({ domain: 'meta', entity_id: 'schema-2' }),
      row({ domain: 'somethingFromANewerApp', entity_id: 'x' }),
    ]);
    expect(out).toBe(data);
  });

  it('applies a newer plan row and keeps device-only profile fields', () => {
    const data = { ...fixture(), planUpdatedAt: T0 };
    const out = applyRemoteRows(data, [
      row({ domain: 'plan', entity_id: 'plan', payload: { partner1Name: 'Sammy', weddingDate: '2027-09-09', totalBudget: 30000 } }),
    ]);
    expect(out.profile).toMatchObject({ partner1Name: 'Sammy', weddingDate: '2027-09-09', partner2Name: 'Alex', weddingSecret: 'secret-1' });
    expect(out.totalBudget).toBe(30000);
    expect(out.planUpdatedAt).toBe(T1);
  });

  it('ignores an older plan row', () => {
    const data = { ...fixture(), planUpdatedAt: T2 };
    expect(applyRemoteRows(data, [row({ domain: 'plan', entity_id: 'plan', payload: { partner1Name: 'X' } })])).toBe(data);
  });

  it('never lets a pulled row produce a diff to push back', () => {
    const prev = fixture();
    const next = applyRemoteRows(prev, [row({ payload: { id: 't1', title: 'Remote' } })]);
    // AppDataContext skips diffing for fromSync updates; this documents why
    // that matters — without the skip, every pull would re-queue itself.
    expect(diffSyncedEntities(prev, next)).toEqual([{ domain: 'tasks', entityId: 't1' }]);
  });
});

describe('initial upload, join and backfill', () => {
  it('refsFor covers every entity in every synced domain plus the plan', () => {
    const refs = refsFor(fixture(), ALL_SYNCED_DOMAINS);
    expect(refs).toEqual(
      expect.arrayContaining([
        { domain: 'guests', entityId: 'g1' },
        { domain: 'tasks', entityId: 't1' },
        { domain: 'budgetCategories', entityId: 'c1' },
        { domain: 'seatingPlans', entityId: 'p1' },
        { domain: 'plan', entityId: 'plan' },
      ])
    );
    expect(refs).toHaveLength(5);
  });

  it('backfill covers everything except guests', () => {
    expect(BACKFILL_DOMAINS).not.toContain('guests');
    expect(BACKFILL_DOMAINS).toEqual(expect.arrayContaining(['tasks', 'plan']));
    expect(BACKFILL_DOMAINS).toHaveLength(SYNCED_LISTS.length);
  });

  it('clearDomains empties lists and drops the plan stamp, leaving the rest', () => {
    const data = { ...fixture(), planUpdatedAt: T2 };
    const out = clearDomains(data, BACKFILL_DOMAINS);
    expect(out.tasks).toEqual([]);
    expect(out.seatingPlans).toEqual([]);
    expect(out.guests).toBe(data.guests);
    expect(out.vault).toBe(data.vault);
    expect(out.planUpdatedAt).toBeUndefined();
    expect(out.profile.partner1Name).toBe('Sam');
  });

  it('adoptSharedWedding clears the shared plan, keeps private data and skips onboarding', () => {
    const data = fixture();
    data.profile.onboardingComplete = false;
    data.profile.currencyAutoDetected = false;
    const out = adoptSharedWedding(data, { weddingId: 'w2', weddingSecret: 'shared', mySlot: 2 });
    for (const domain of SYNCED_LISTS) expect(out[domain]).toEqual([]);
    expect(out.vault).toBe(data.vault);
    expect(out.profile).toMatchObject({ weddingId: 'w2', weddingSecret: 'shared', mySlot: 2, onboardingComplete: true, currencyAutoDetected: true });
  });
});
