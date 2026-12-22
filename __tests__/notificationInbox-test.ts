process.env.TZ = 'Asia/Karachi';

import { localReminders, fromServer, mergeInbox, pruneReadIds, unreadCount, ServerNotification } from '../src/storage/notificationInbox';

const today = '2026-10-12';
const task = (id: string, dueDate: string | null, done = false) => ({ id, title: `Task ${id}`, dueDate, done }) as any;
const vendor = (name: string, payments: { id: string; dueDate: string; paid: boolean; amount: number }[]) =>
  ({ id: `v-${name}`, name, payments }) as any;

describe('local reminders', () => {
  it('covers tasks due by tomorrow and payments due within a week', () => {
    const items = localReminders(
      {
        tasks: [task('late', '2026-10-10'), task('today', '2026-10-12'), task('tmrw', '2026-10-13'), task('later', '2026-10-20'), task('done', '2026-10-12', true), task('undated', null)],
        vendors: [
          vendor('Photographer', [
            { id: 'p1', dueDate: '2026-10-18', paid: false, amount: 100000 },
            { id: 'p2', dueDate: '2026-10-25', paid: false, amount: 1 },
            { id: 'p3', dueDate: '2026-10-13', paid: true, amount: 1 },
          ]),
        ],
      },
      today
    );
    expect(items.map((i) => [i.id, i.title])).toEqual([
      ['task:late:2026-10-10', 'Task overdue'],
      ['task:today:2026-10-12', 'Task due today'],
      ['task:tmrw:2026-10-13', 'Task due tomorrow'],
      ['payment:p1:2026-10-18', 'Payment due in 6 days'],
    ]);
    expect(items[3]).toMatchObject({ body: 'Photographer', data: { amount: 100000 } });
  });

  it('dates an overdue reminder on its due day, others today', () => {
    const items = localReminders({ tasks: [task('late', '2026-10-10'), task('tmrw', '2026-10-13')], vendors: [] }, today);
    expect(items.map((i) => i.at)).toEqual(['2026-10-10T09:00:00', '2026-10-12T09:00:00']);
  });
});

describe('the merged list', () => {
  const row = (id: string, at: string, read = false): ServerNotification => ({
    id,
    kind: 'partner_change',
    topic: 'guests_added',
    count: 3,
    title: 'Zayn added 3 guests',
    body: 'Latest: Ayesha',
    data: {},
    updated_at: at,
    read_at: read ? at : null,
  });

  it('sorts newest first and keeps read marks from both sides', () => {
    const reminders = localReminders({ tasks: [task('today', '2026-10-12')], vendors: [] }, today);
    const items = mergeInbox(
      fromServer([row('s1', '2026-10-12T11:00:00.000Z'), row('s2', '2026-10-11T08:00:00.000Z', true)]),
      reminders,
      new Set(['task:today:2026-10-12'])
    );
    expect(items.map((i) => i.id)).toEqual(['s1', 'task:today:2026-10-12', 's2']);
    expect(unreadCount(items)).toBe(1);
  });

  it('forgets read marks for reminders that are gone', () => {
    const reminders = localReminders({ tasks: [task('a', '2026-10-12')], vendors: [] }, today);
    expect(pruneReadIds(['task:a:2026-10-12', 'task:old:2026-09-01'], reminders)).toEqual(['task:a:2026-10-12']);
  });

  it('treats a moved due date as a new, unread reminder', () => {
    const before = localReminders({ tasks: [task('a', '2026-10-12')], vendors: [] }, today);
    const after = localReminders({ tasks: [task('a', '2026-10-13')], vendors: [] }, today);
    const items = mergeInbox([], after, new Set(before.map((r) => r.id)));
    expect(items[0].read).toBe(false);
  });
});
