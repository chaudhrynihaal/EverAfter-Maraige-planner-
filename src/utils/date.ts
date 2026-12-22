import { ISODate } from '../storage/types';

// Calendar dates are read and written in the phone's own timezone. Going
// through toISOString() (UTC) instead shifts them a day back anywhere east of
// UTC — midnight in Lahore is 7pm the previous day in UTC.
export function localISODate(d: Date): ISODate {
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

export function todayISO(): ISODate {
  return localISODate(new Date());
}

export function daysBetween(a: ISODate, b: ISODate): number {
  const da = new Date(a + 'T00:00:00');
  const db = new Date(b + 'T00:00:00');
  return Math.round((db.getTime() - da.getTime()) / 86400000);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = new Date(date + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return localISODate(d);
}

export interface Countdown {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
}

export function countdownTo(weddingDate: ISODate | null): Countdown {
  if (!weddingDate) {
    return { totalMs: 0, days: 0, hours: 0, minutes: 0, seconds: 0, isPast: false };
  }
  const target = new Date(weddingDate + 'T00:00:00').getTime();
  const now = Date.now();
  const totalMs = target - now;
  const isPast = totalMs <= 0;
  const abs = Math.abs(totalMs);
  const days = Math.floor(abs / 86400000);
  const hours = Math.floor((abs % 86400000) / 3600000);
  const minutes = Math.floor((abs % 3600000) / 60000);
  const seconds = Math.floor((abs % 60000) / 1000);
  return { totalMs, days, hours, minutes, seconds, isPast };
}

export function formatDateLong(date: ISODate | null): string {
  if (!date) return 'Not set';
  const d = new Date(date + 'T00:00:00');
  return d.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

export function formatDateShort(date: ISODate | null): string {
  if (!date) return '—';
  const d = new Date(date + 'T00:00:00');
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function greetingForTime(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 18) return 'Good Afternoon';
  return 'Good Evening';
}
