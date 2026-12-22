process.env.TZ = 'Asia/Karachi';

import { Task } from '../src/storage/types';
import { comingUp, dueLabel, planningProgress, taskAreaLabel } from '../src/storage/planningSelectors';

const task = (id: string, over: Partial<Task> = {}): Task => ({
  id,
  title: id,
  description: '',
  category: 'Misc',
  priority: 3,
  dueDate: null,
  originalOffsetDays: null,
  isCriticalPath: false,
  dependencies: [],
  assignedTo: null,
  done: false,
  subtasks: [],
  notes: '',
  createdAt: '2026-10-01T00:00:00.000Z',
  ...over,
});

describe('planning progress', () => {
  it('counts done tasks as a whole-number percent', () => {
    const tasks = [...Array(38)].map((_, i) => task(`d${i}`, { done: true })).concat([...Array(12)].map((_, i) => task(`o${i}`)));
    expect(planningProgress(tasks)).toEqual({ done: 38, total: 50, percent: 76 });
    expect(planningProgress([])).toEqual({ done: 0, total: 0, percent: 0 });
  });
});

describe('task area', () => {
  it('uses the task’s own area, else maps its category', () => {
    expect(taskAreaLabel(task('a', { area: 'guests', category: 'Venue' }))).toBe('Guests');
    expect(taskAreaLabel(task('b', { category: 'Decor' }))).toBe('Vendors');
    expect(taskAreaLabel(task('c', { category: 'Invites' }))).toBe('Guests');
    expect(taskAreaLabel(task('d', { category: 'Legal' }))).toBe('Planning');
  });
});

describe('due labels', () => {
  const today = '2026-10-11';
  it('reads like the design', () => {
    expect(dueLabel('2026-10-11', today)).toBe('Due today');
    expect(dueLabel('2026-10-12', today)).toBe('Due tomorrow');
    expect(dueLabel('2026-10-15', today)).toBe('Due in 4 days');
    expect(dueLabel('2026-11-30', today)).toBe('Due 30 Nov');
    expect(dueLabel('2026-10-10', today)).toBe('1 day overdue');
    expect(dueLabel('2026-10-08', today)).toBe('3 days overdue');
  });
});

describe('coming up', () => {
  it('lists open dated tasks soonest first, overdue on top', () => {
    const tasks = [
      task('done', { dueDate: '2026-10-11', done: true }),
      task('undated'),
      task('floral', { title: 'Confirm Floral Arrangement', category: 'Decor', dueDate: '2026-10-15' }),
      task('late', { dueDate: '2026-10-09' }),
      task('guests', { title: 'Finalize Guest List', area: 'guests', dueDate: '2026-10-12' }),
      task('later', { dueDate: '2026-12-01' }),
    ];
    const items = comingUp(tasks, '2026-10-11');
    expect(items.map((i) => i.task.id)).toEqual(['late', 'guests', 'floral']);
    expect(items[1]).toMatchObject({ month: 'Oct', day: '12', dueLabel: 'Due tomorrow', areaLabel: 'Guests', overdue: false });
    expect(items[2]).toMatchObject({ dueLabel: 'Due in 4 days', areaLabel: 'Vendors' });
    expect(items[0].overdue).toBe(true);
  });
});
