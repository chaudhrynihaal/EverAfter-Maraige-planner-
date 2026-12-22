import AsyncStorage from '@react-native-async-storage/async-storage';
import { enqueue, loadCursor, loadOutbox, pullEntities, pushEntities } from '../src/services/entitySync';

// A stand-in for the bits of the Supabase query builder entitySync uses.
// Every call is recorded so tests can check paging and chunking.
const auth = jest.requireMock('../src/services/auth') as { coupleClient: any };

function fakeTable(pages: unknown[][]) {
  const calls = { ranges: [] as [number, number][], upserts: [] as unknown[][], gt: [] as string[] };
  let page = 0;
  const builder: any = {
    select: () => builder,
    eq: () => builder,
    order: () => builder,
    gt: (_col: string, value: string) => {
      calls.gt.push(value);
      return builder;
    },
    range: (from: number, to: number) => {
      calls.ranges.push([from, to]);
      return builder;
    },
    then: (resolve: (r: unknown) => void) => resolve({ data: pages[page++] ?? [], error: null }),
    upsert: (rows: unknown[]) => {
      calls.upserts.push(rows);
      return Promise.resolve({ error: null });
    },
  };
  auth.coupleClient = { from: () => builder };
  return calls;
}

const remoteRow = (i: number, serverAt: string) => ({
  domain: 'tasks',
  entity_id: `t${i}`,
  payload: {},
  deleted: false,
  updated_at: serverAt,
  server_at: serverAt,
});

beforeEach(() => AsyncStorage.clear());

describe('pullEntities', () => {
  it('pages past 1000 rows without moving the cursor between pages', async () => {
    // One bulk upsert: every row shares a server_at. A cursor-based page
    // break here would skip the rows after the cut.
    const same = '2026-10-10T10:00:00.000Z';
    const first = Array.from({ length: 1000 }, (_, i) => remoteRow(i, same));
    const second = Array.from({ length: 250 }, (_, i) => remoteRow(1000 + i, same));
    const calls = fakeTable([first, second]);

    const rows = await pullEntities('w1', '2026-10-01T00:00:00.000Z');

    expect(rows).toHaveLength(1250);
    expect(calls.ranges).toEqual([
      [0, 999],
      [1000, 1999],
    ]);
    expect(calls.gt).toEqual(['2026-10-01T00:00:00.000Z', '2026-10-01T00:00:00.000Z']);
    expect(await loadCursor()).toBe(same);
  });

  it('leaves the cursor alone when there is nothing new', async () => {
    fakeTable([[]]);
    expect(await pullEntities('w1', null)).toEqual([]);
    expect(await loadCursor()).toBeNull();
  });
});

describe('pushEntities', () => {
  it('pushes in chunks and empties the queue', async () => {
    const calls = fakeTable([]);
    const refs = Array.from({ length: 450 }, (_, i) => ({ domain: 'tasks' as const, entityId: `t${i}` }));
    await enqueue(refs);

    await pushEntities(
      'w1',
      'u1',
      refs.map((ref) => ({ ref, payload: { id: ref.entityId, updatedAt: '2026-10-10T10:00:00.000Z' } }))
    );

    expect(calls.upserts.map((chunk) => chunk.length)).toEqual([200, 200, 50]);
    expect(await loadOutbox()).toEqual([]);
  });

  it('sends a tombstone for a deleted entity', async () => {
    const calls = fakeTable([]);
    await pushEntities('w1', 'u1', [{ ref: { domain: 'tasks', entityId: 'gone' }, payload: null }]);
    expect(calls.upserts[0][0]).toMatchObject({ entity_id: 'gone', deleted: true, payload: {} });
  });
});
