// The montage as a sequence of on-screen frames, and how any instant of it
// looks. Shared by the in-app player (MontagePlayer, which advances on
// timers) and the video exporter (MontageExporter, which renders frame N of
// the output at exactly N / fps seconds). Pure, so the exporter's timing is
// unit-tested rather than eyeballed (__tests__/montageTimeline-test.ts).
import { MontagePlan, MontageSegment } from '../storage/types';
import { CLOSING_CARD_MS, EVENT_DIVIDER_MS, MontageTheme, TITLE_CARD_MS } from '../config/montageThemes';

export type Frame =
  | { kind: 'title'; durationMs: number }
  | { kind: 'divider'; durationMs: number; eventTag: string; index: string; sub: string; moodColor: string }
  | { kind: 'segment'; durationMs: number; segment: MontageSegment }
  | { kind: 'closing'; durationMs: number };

export function buildFrames(plan: MontagePlan): Frame[] {
  const frames: Frame[] = [{ kind: 'title', durationMs: TITLE_CARD_MS }];
  const dividerBySegment = new Map(plan.dividers.map((d) => [d.afterSegmentIndex, d]));
  const totalDividers = plan.dividers.length;
  let dividerNumber = 0;

  const pushDivider = (afterIndex: number) => {
    const divider = dividerBySegment.get(afterIndex);
    if (!divider) return;
    dividerNumber += 1;
    frames.push({
      kind: 'divider',
      durationMs: EVENT_DIVIDER_MS,
      eventTag: divider.eventTag,
      index: `${String(dividerNumber).padStart(2, '0')} / ${String(totalDividers).padStart(2, '0')}`,
      sub: divider.sub,
      moodColor: divider.moodColor,
    });
  };

  // A divider recorded at index -1 belongs before the very first segment.
  pushDivider(-1);
  plan.segments.forEach((segment, i) => {
    frames.push({ kind: 'segment', durationMs: segment.durationMs, segment });
    pushDivider(i);
  });

  frames.push({ kind: 'closing', durationMs: CLOSING_CARD_MS });
  return frames;
}

export function totalDurationMs(frames: Frame[]): number {
  return frames.reduce((sum, frame) => sum + frame.durationMs, 0);
}

// Which frame is on screen at timeMs, and how far into it. Past the end it
// holds on the last frame (the closing card), as the player does.
export function frameAt(frames: Frame[], timeMs: number): { index: number; elapsedMs: number } {
  let start = 0;
  for (let i = 0; i < frames.length; i++) {
    const end = start + frames[i].durationMs;
    if (timeMs < end) return { index: i, elapsedMs: Math.max(0, timeMs - start) };
    start = end;
  }
  const last = frames.length - 1;
  return { index: last, elapsedMs: frames[last]?.durationMs ?? 0 };
}

// The entrance of a frame, at elapsedMs into it — the same rules the player
// animates with Reanimated: type cards always fade in over cardFadeMs; media
// fades, slides in from the right (ease-out quad) or cuts, per the theme.
export function entranceAt(frame: Frame, theme: MontageTheme, elapsedMs: number): { opacity: number; translateXPercent: number } {
  const isCard = frame.kind !== 'segment';
  const duration = isCard ? theme.cardFadeMs : theme.transitionMs;
  const progress = duration <= 0 ? 1 : Math.min(1, Math.max(0, elapsedMs / duration));

  if (!isCard && theme.transition === 'slide') {
    const eased = 1 - (1 - progress) * (1 - progress);
    return { opacity: 1, translateXPercent: 100 * (1 - eased) };
  }
  return { opacity: progress, translateXPercent: 0 };
}

// ---------------------------------------------------------------------------
// Export
// ---------------------------------------------------------------------------

export const EXPORT_FPS = 24;
// Video clips are exported as a sequence of stills (the recorder captures
// views, and a playing video can't be stepped one frame at a time). 8 a
// second reads as motion at a fraction of the decoding cost of 24.
export const VIDEO_THUMB_FPS = 8;

export function exportFrameCount(frames: Frame[], fps = EXPORT_FPS): number {
  return Math.ceil((totalDurationMs(frames) * fps) / 1000);
}

// Seconds into the clip at which to grab stills for a video segment.
export function videoThumbTimes(durationMs: number, thumbFps = VIDEO_THUMB_FPS): number[] {
  const count = Math.max(1, Math.ceil((durationMs / 1000) * thumbFps));
  return Array.from({ length: count }, (_, i) => Math.round((i / thumbFps) * 1000) / 1000);
}

// Which of those stills is showing at elapsedMs into the segment.
export function videoThumbIndex(elapsedMs: number, count: number, thumbFps = VIDEO_THUMB_FPS): number {
  return Math.min(count - 1, Math.max(0, Math.floor((elapsedMs / 1000) * thumbFps)));
}

// The recorder's native side wants a plain filesystem path, not a file://
// URI (iOS builds it with URL(fileURLWithPath:), Android hands it to
// MediaExtractor). null for anything that isn't a local file.
export function toNativePath(uri: string): string | null {
  if (uri.startsWith('/')) return uri;
  if (!uri.startsWith('file://')) return null;
  const path = uri.slice('file://'.length);
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}
