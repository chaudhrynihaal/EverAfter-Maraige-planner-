// What Home reads from the task list (Figma frame 21): "Your Planning
// Journey" and "Coming Up". Pure, so it's unit-tested
// (__tests__/planningSelectors-test.ts).
import { daysBetween } from '../utils/date';
import { ISODate, Task, TaskArea, TaskCategory } from './types';

const AREA_LABELS: Record<TaskArea, string> = {
  planning: 'Planning',
  guests: 'Guests',
  vendors: 'Vendors',
  budget: 'Budget',
  seating: 'Seating',
  events: 'Events',
};

// Most categories are things a vendor provides; invitations are about the
// guest list; the rest is general planning.
const AREA_BY_CATEGORY: Record<TaskCategory, TaskArea> = {
  Venue: 'vendors',
  Catering: 'vendors',
  Attire: 'vendors',
  Decor: 'vendors',
  Transport: 'vendors',
  Invites: 'guests',
  Legal: 'planning',
  Honeymoon: 'planning',
  Misc: 'planning',
};

export function taskArea(task: Pick<Task, 'area' | 'category'>): TaskArea {
  return task.area ?? AREA_BY_CATEGORY[task.category] ?? 'planning';
}

export function taskAreaLabel(task: Pick<Task, 'area' | 'category'>): string {
  return AREA_LABELS[taskArea(task)];
}

export interface PlanningProgress {
  done: number;
  total: number;
  percent: number; // 0–100, whole number
}

export function planningProgress(tasks: Pick<Task, 'done'>[]): PlanningProgress {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  return { done, total, percent: total === 0 ? 0 : Math.round((done / total) * 100) };
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "Due tomorrow", "Due in 4 days", "2 days overdue"…
export function dueLabel(dueDate: ISODate, today: ISODate): string {
  const days = daysBetween(today, dueDate);
  if (days < -1) return `${-days} days overdue`;
  if (days === -1) return '1 day overdue';
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  if (days < 14) return `Due in ${days} days`;
  return `Due ${Number(dueDate.slice(8, 10))} ${MONTHS[Number(dueDate.slice(5, 7)) - 1]}`;
}

export interface ComingUpItem {
  task: Task;
  month: string; // "Oct" — the date badge
  day: string; // "12"
  dueLabel: string;
  areaLabel: string;
  overdue: boolean;
}

// Open tasks with a due date, soonest first. Overdue ones come first: they
// still need doing, and hiding them would make Home look calmer than it is.
export function comingUp(tasks: Task[], today: ISODate, limit = 3): ComingUpItem[] {
  return tasks
    .filter((t): t is Task & { dueDate: ISODate } => !t.done && !!t.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || b.priority - a.priority)
    .slice(0, limit)
    .map((task) => ({
      task,
      month: MONTHS[Number(task.dueDate.slice(5, 7)) - 1],
      day: String(Number(task.dueDate.slice(8, 10))),
      dueLabel: dueLabel(task.dueDate, today),
      areaLabel: taskAreaLabel(task),
      overdue: task.dueDate < today,
    }));
}
