// The bell list on Home: notifications from the server (the partner's
// changes, guest uploads — supabase/notifications.sql) merged with
// reminders this phone works out for itself from the plan (tasks and
// vendor payments coming due). Pure, so it's unit-tested
// (__tests__/notificationInbox-test.ts); useNotificationInbox does the I/O.
import { daysBetween } from '../utils/date';
import { AppData, ISODate } from './types';

export interface ServerNotification {
  id: string;
  kind: 'partner_change' | 'guest_upload' | 'partner_joined';
  topic: string;
  count: number;
  title: string;
  body: string;
  data: Record<string, unknown>;
  updated_at: string;
  read_at: string | null;
}

export interface InboxItem {
  id: string;
  source: 'server' | 'reminder';
  kind: ServerNotification['kind'] | 'task_due' | 'payment_due';
  title: string;
  body: string;
  at: string; // ISO timestamp, newest first
  read: boolean;
  data: Record<string, unknown>;
}

// Same windows as the scheduled local notifications (services/
// notifications.ts): payments from 7 days out, tasks from the day before.
const PAYMENT_WINDOW_DAYS = 7;
const TASK_WINDOW_DAYS = 1;

// Reminders surface at 9am on the day they become relevant, matching when
// the local notification would have fired.
const morningOf = (date: ISODate) => `${date}T09:00:00`;

function dueWords(days: number): string {
  if (days < 0) return 'overdue';
  if (days === 0) return 'due today';
  if (days === 1) return 'due tomorrow';
  return `due in ${days} days`;
}

// Stable ids include the due date, so moving a task's date makes a fresh,
// unread reminder rather than reusing an old "read" mark.
export function localReminders(data: Pick<AppData, 'tasks' | 'vendors'>, today: ISODate): InboxItem[] {
  const items: InboxItem[] = [];

  for (const task of data.tasks) {
    if (task.done || !task.dueDate) continue;
    const days = daysBetween(today, task.dueDate);
    if (days > TASK_WINDOW_DAYS) continue;
    items.push({
      id: `task:${task.id}:${task.dueDate}`,
      source: 'reminder',
      kind: 'task_due',
      title: `Task ${dueWords(days)}`,
      body: task.title,
      at: morningOf(days < 0 ? task.dueDate : today),
      read: false,
      data: { domain: 'tasks', id: task.id },
    });
  }

  for (const vendor of data.vendors) {
    for (const payment of vendor.payments) {
      if (payment.paid) continue;
      const days = daysBetween(today, payment.dueDate);
      if (days > PAYMENT_WINDOW_DAYS) continue;
      items.push({
        id: `payment:${payment.id}:${payment.dueDate}`,
        source: 'reminder',
        kind: 'payment_due',
        title: `Payment ${dueWords(days)}`,
        body: vendor.name,
        at: morningOf(days < 0 ? payment.dueDate : today),
        read: false,
        data: { domain: 'vendors', id: vendor.id, paymentId: payment.id, amount: payment.amount },
      });
    }
  }

  return items;
}

export function fromServer(rows: ServerNotification[]): InboxItem[] {
  return rows.map((row) => ({
    id: row.id,
    source: 'server',
    kind: row.kind,
    title: row.title,
    body: row.body,
    at: row.updated_at,
    read: !!row.read_at,
    data: row.data ?? {},
  }));
}

// Newest first. Reminder read marks live on this phone (readReminderIds);
// server read marks come with the rows.
export function mergeInbox(server: InboxItem[], reminders: InboxItem[], readReminderIds: ReadonlySet<string>): InboxItem[] {
  const local = reminders.map((r) => (readReminderIds.has(r.id) ? { ...r, read: true } : r));
  return [...server, ...local].sort((a, b) => b.at.localeCompare(a.at));
}

export function unreadCount(items: InboxItem[]): number {
  return items.filter((i) => !i.read).length;
}

// Read marks for reminders that no longer exist (task done, date moved)
// are dropped, so the stored set doesn't grow forever.
export function pruneReadIds(readIds: Iterable<string>, reminders: InboxItem[]): string[] {
  const live = new Set(reminders.map((r) => r.id));
  return [...readIds].filter((id) => live.has(id));
}
