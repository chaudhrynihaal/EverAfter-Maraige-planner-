import { TimelineEvent } from '../storage/types';

// Auto-tags a capture with the Day-Of run sheet event that was happening at
// the time it was taken.
//
// The run sheet stores only a start time per event ('HH:mm') and an order —
// there is no end time — so an event's window runs from its own start until
// the next event begins, and the last event runs to the end of the day. The
// run sheet describes the wedding day specifically, so a capture on any
// other date gets no event tag rather than being force-fitted into one.
//
// Never throws and never returns a "best guess": no wedding date set, no
// events, or a capture outside the day all resolve to null, because the
// caller saves the memory either way and an event tag is a nicety, not a
// requirement.
export function matchEventTag(
  capturedAt: Date,
  events: TimelineEvent[],
  weddingDate: string | null
): string | null {
  if (!weddingDate || events.length === 0) return null;

  const captureDay = toLocalDateKey(capturedAt);
  if (captureDay !== weddingDate) return null;

  const minutesIntoDay = capturedAt.getHours() * 60 + capturedAt.getMinutes();

  const scheduled = events
    .map((e) => ({ title: e.title.trim(), minutes: parseTimeToMinutes(e.time), order: e.order }))
    .filter((e) => e.minutes !== null && e.title.length > 0)
    .sort((a, b) => a.minutes! - b.minutes! || a.order - b.order);

  if (scheduled.length === 0) return null;
  // Captured before anything on the run sheet had started.
  if (minutesIntoDay < scheduled[0].minutes!) return null;

  let match = scheduled[0];
  for (const event of scheduled) {
    if (event.minutes! <= minutesIntoDay) match = event;
    else break;
  }
  return match.title;
}

function parseTimeToMinutes(time: string): number | null {
  const parts = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!parts) return null;
  const hours = Number(parts[1]);
  const minutes = Number(parts[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

// Local calendar date, not UTC — toISOString() would roll the date over for
// anyone east/west of UTC capturing late at night.
function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
