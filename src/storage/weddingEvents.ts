// The celebrations list (onboarding "What are you celebrating?"), as pure
// functions so they're unit-tested (__tests__/weddingEvents-test.ts).
// useWeddingEvents wraps them; the list syncs as the weddingEvents domain.
import { ISODate, WeddingEvent } from './types';

// The checklist the design shows, in its order. Anything else is added by
// name ("Add Another Event").
export const PRESET_EVENT_NAMES = [
  'Engagement party',
  'Mehndi/Henna',
  'Haldi',
  'Nikkah Ceremony',
  'Walima/Reception',
  'Rehearsal Dinner',
  'Bridal Shower',
  'Bachelor/Bachelorette',
  'After-Party',
] as const;

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function findEventByName(events: WeddingEvent[], name: string): WeddingEvent | undefined {
  return events.find((e) => sameName(e.name, name));
}

function newEvent(name: string, id: string, now: string): WeddingEvent {
  return { id, name: name.trim(), date: null, venue: '', createdAt: now };
}

// A checklist tap: adds the event if it isn't there, removes it if it is.
export function toggleEventByName(events: WeddingEvent[], name: string, id: string, now: string): WeddingEvent[] {
  const existing = findEventByName(events, name);
  if (existing) return events.filter((e) => e.id !== existing.id);
  return name.trim() ? [...events, newEvent(name, id, now)] : events;
}

// "Add Another Event": a blank or repeated name changes nothing, so typing
// "mehndi/henna" when the preset is already ticked doesn't add a twin.
export function addEventByName(events: WeddingEvent[], name: string, id: string, now: string): WeddingEvent[] {
  if (!name.trim() || findEventByName(events, name)) return events;
  return [...events, newEvent(name, id, now)];
}

export function updateEvent(
  events: WeddingEvent[],
  id: string,
  patch: { name?: string; date?: ISODate | null; venue?: string }
): WeddingEvent[] {
  return events.map((e) =>
    e.id === id
      ? {
          ...e,
          ...(patch.name !== undefined && patch.name.trim() ? { name: patch.name.trim() } : {}),
          ...(patch.date !== undefined ? { date: patch.date } : {}),
          ...(patch.venue !== undefined ? { venue: patch.venue.trim() } : {}),
        }
      : e
  );
}

// Dated events in date order, then undated ones in the order they were
// added — "you can add dates later", so most start undated.
export function sortedEvents(events: WeddingEvent[]): WeddingEvent[] {
  return [...events].sort((a, b) => {
    if (a.date && b.date) return a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt);
    if (a.date) return -1;
    if (b.date) return 1;
    return a.createdAt.localeCompare(b.createdAt);
  });
}
