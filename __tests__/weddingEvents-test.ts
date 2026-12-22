import { WeddingEvent } from '../src/storage/types';
import { addEventByName, sortedEvents, toggleEventByName, updateEvent } from '../src/storage/weddingEvents';
import { SYNCED_LISTS, applyRemoteRows, diffSyncedEntities } from '../src/storage/syncDomains';

const T = '2026-10-12T10:00:00.000Z';
const ev = (id: string, name: string, over: Partial<WeddingEvent> = {}): WeddingEvent => ({
  id,
  name,
  date: null,
  venue: '',
  createdAt: T,
  ...over,
});

describe('choosing events', () => {
  it('toggles a preset on and off, ignoring case', () => {
    const on = toggleEventByName([], 'Haldi', 'e1', T);
    expect(on).toEqual([ev('e1', 'Haldi')]);
    expect(toggleEventByName(on, 'haldi', 'e2', T)).toEqual([]);
  });

  it('adds custom events once, and never blank ones', () => {
    const one = addEventByName([], '  Qawwali Night ', 'e1', T);
    expect(one.map((e) => e.name)).toEqual(['Qawwali Night']);
    expect(addEventByName(one, 'qawwali night', 'e2', T)).toBe(one);
    expect(addEventByName(one, '   ', 'e3', T)).toBe(one);
  });

  it('edits date and venue, but never blanks the name', () => {
    const out = updateEvent([ev('e1', 'Nikkah Ceremony')], 'e1', { date: '2027-02-13', venue: ' Badshahi Mosque ', name: ' ' });
    expect(out[0]).toMatchObject({ name: 'Nikkah Ceremony', date: '2027-02-13', venue: 'Badshahi Mosque' });
  });

  it('lists dated events by date, then undated in the order added', () => {
    const events = [
      ev('a', 'After-Party', { createdAt: '2026-10-12T10:00:03.000Z' }),
      ev('w', 'Walima', { date: '2027-02-15' }),
      ev('m', 'Mehndi', { date: '2027-02-11' }),
      ev('h', 'Haldi', { createdAt: '2026-10-12T10:00:01.000Z' }),
    ];
    expect(sortedEvents(events).map((e) => e.id)).toEqual(['m', 'w', 'h', 'a']);
  });
});

describe('events sync', () => {
  it('is a synced domain', () => {
    expect(SYNCED_LISTS).toContain('weddingEvents');
  });

  it('queues added events and merges the partner’s', () => {
    const prev = { weddingEvents: [], profile: {}, totalBudget: 0 } as any;
    const next = { ...prev, weddingEvents: [ev('e1', 'Haldi')] };
    expect(diffSyncedEntities(prev, next)).toEqual([{ domain: 'weddingEvents', entityId: 'e1' }]);

    const pulled = applyRemoteRows(prev, [
      { domain: 'weddingEvents', entity_id: 'e9', payload: { ...ev('e9', 'Walima') }, deleted: false, updated_at: T, server_at: T },
    ]);
    expect(pulled.weddingEvents.map((e: WeddingEvent) => e.name)).toEqual(['Walima']);
  });
});
