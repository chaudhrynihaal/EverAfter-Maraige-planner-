import { mergeRemoteEntity, RemoteEntity } from '../src/services/entitySync';

const row = (over: Partial<RemoteEntity>): RemoteEntity => ({
  domain: 'guests',
  entity_id: 'g1',
  payload: { id: 'g1', fullName: 'Remote' },
  deleted: false,
  updated_at: '2026-10-10T10:00:00.000Z',
  server_at: '2026-10-10T10:00:01.000Z',
  ...over,
});

describe('mergeRemoteEntity', () => {
  it('adds an entity this device has never seen', () => {
    const out = mergeRemoteEntity<{ id: string; fullName: string }>([], row({}));
    expect(out).toEqual([{ id: 'g1', fullName: 'Remote', updatedAt: '2026-10-10T10:00:00.000Z' }]);
  });

  it('keeps a local edit that is newer than the remote row', () => {
    const local = [{ id: 'g1', fullName: 'Local', updatedAt: '2026-10-10T11:00:00.000Z' }];
    expect(mergeRemoteEntity(local, row({}))).toBe(local);
  });

  it('applies a newer remote edit', () => {
    const local = [{ id: 'g1', fullName: 'Local', updatedAt: '2026-10-10T09:00:00.000Z' }];
    expect(mergeRemoteEntity(local, row({}))[0]).toMatchObject({ fullName: 'Remote' });
  });

  it('removes an entity on a newer tombstone', () => {
    const local = [{ id: 'g1', fullName: 'Local', updatedAt: '2026-10-10T09:00:00.000Z' }];
    expect(mergeRemoteEntity(local, row({ deleted: true }))).toEqual([]);
  });
});
