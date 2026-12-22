// Turns a set of memories into a MontagePlan — a fully-timed, typed
// description of the finished reel. Nothing here renders anything; the plan
// is the contract between "what the journal is" and "how it gets played or
// encoded", which is what keeps a later PDF/video-file exporter from having
// to re-derive any of this.

import { Memory, MemoryMood, MemoryPrivacy, MontageDivider, MontagePlan, MontageScope, MontageSegment } from '../storage/types';
import { CLOSING_CARD_MS, DEFAULT_CLOSING_MESSAGE, EVENT_DIVIDER_MS, MontageTheme, TITLE_CARD_MS, VOICE_CARD_MS } from '../config/montageThemes';
import { DUCKED_MUSIC_VOLUME } from '../config/montageMusic';
import { moodColors } from '../theme/tokens';
import { exportIncludesMusic, recorderAvailable } from './montageExport';

export interface BuildPlanOptions {
  memories: Memory[];
  theme: MontageTheme;
  trackId: string | null;
  scope: MontageScope;
  names: string;
  weddingDate: string;
  closingMessage?: string;
}

// Private memories are excluded from every export, unconditionally. This is
// the single chokepoint that enforces the privacy toggle — anything that
// builds a shareable artefact goes through here.
export function exportableMemories(memories: Memory[]): Memory[] {
  return memories.filter((m) => isExportable(m.privacy) && hasPlayableMedia(m));
}

function isExportable(privacy: MemoryPrivacy): boolean {
  return privacy === 'shareable';
}

function hasPlayableMedia(memory: Memory): boolean {
  return !!(memory.localUri || memory.remoteUrl);
}

function mediaUri(memory: Memory): string {
  // Prefer the local copy: it plays instantly and works with no signal.
  return (memory.localUri || memory.remoteUrl) as string;
}

export function buildMontagePlan(options: BuildPlanOptions): MontagePlan {
  const { memories, theme, trackId, scope, names, weddingDate } = options;
  const skipped: MontagePlan['skipped'] = [];

  const usable = memories.filter((m) => {
    if (!isExportable(m.privacy)) {
      skipped.push({ memoryId: m.id, reason: 'Marked private' });
      return false;
    }
    if (!hasPlayableMedia(m)) {
      skipped.push({ memoryId: m.id, reason: 'Media file missing' });
      return false;
    }
    return true;
  });

  // Chronological — a journal reads forwards even though the timeline shows
  // newest-first.
  const ordered = [...usable].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));

  const segments: MontageSegment[] = [];
  const dividers: MontageDivider[] = [];
  let cursor = TITLE_CARD_MS;
  let lastEventTag: string | null = null;

  for (const memory of ordered) {
    // Only the full-timeline scope gets event dividers — a curated reel is
    // deliberately a highlight cut, not a chaptered document.
    if (scope === 'all' && memory.eventTag && memory.eventTag !== lastEventTag) {
      const eventMemories = ordered.filter((m) => m.eventTag === memory.eventTag);
      dividers.push({
        afterSegmentIndex: segments.length - 1,
        eventTag: memory.eventTag,
        sub: `${formatDividerDate(memory.capturedAt)} · ${eventMemories.length} ${eventMemories.length === 1 ? 'memory' : 'memories'}`,
        moodColor: dominantMoodColor(eventMemories),
      });
      cursor += EVENT_DIVIDER_MS;
      lastEventTag = memory.eventTag;
    }

    const durationMs = segmentDuration(memory, theme);
    const isVoice = memory.type === 'voice';

    segments.push({
      memoryId: memory.id,
      type: memory.type,
      uri: mediaUri(memory),
      startMs: cursor,
      durationMs,
      caption: memory.caption,
      mood: memory.mood,
      eventTag: memory.eventTag,
      capturedBy: memory.source === 'guest' ? memory.guestName || 'a guest' : memory.capturedBy,
      whenLabel: formatSegmentWhen(memory.capturedAt),
      // A voice note IS the audio for its slide, so the music steps back
      // rather than fighting it. Video keeps its own audio too, but at the
      // normal mix since it's usually ambient.
      duckMusicToVolume: isVoice ? DUCKED_MUSIC_VOLUME : null,
      subtitle: isVoice ? memory.transcript : null,
    });

    // Transitions overlap the outgoing slide, so they don't add to the
    // running time — except for a cut, which has no overlap at all.
    cursor += durationMs;
  }

  const totalDurationMs = cursor + CLOSING_CARD_MS;

  return {
    themeId: theme.id,
    trackId,
    scope,
    titleCard: { names, date: weddingDate },
    closingCard: { message: options.closingMessage?.trim() || DEFAULT_CLOSING_MESSAGE },
    segments,
    dividers,
    totalDurationMs,
    skipped,
  };
}

function segmentDuration(memory: Memory, theme: MontageTheme): number {
  if (memory.type === 'photo') return theme.photoHoldMs;
  const actualMs = (memory.durationSeconds ?? 0) * 1000;
  if (memory.type === 'video') {
    return actualMs > 0 ? Math.min(actualMs, theme.videoMaxMs) : theme.photoHoldMs;
  }
  // Voice: hold the slide for as long as the clip actually runs — cutting a
  // voice note off mid-sentence is worse than a slightly long slide.
  return actualMs > 0 ? actualMs : VOICE_CARD_MS;
}

function dominantMoodColor(memories: Memory[]): string {
  const counts = new Map<MemoryMood, number>();
  for (const memory of memories) {
    if (memory.mood) counts.set(memory.mood, (counts.get(memory.mood) ?? 0) + 1);
  }
  let best: MemoryMood | null = null;
  let bestCount = 0;
  counts.forEach((count, mood) => {
    if (count > bestCount) {
      best = mood;
      bestCount = count;
    }
  });
  return best ? moodColors[best] : moodColors.funny;
}

function formatDividerDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
}

function formatSegmentWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}, ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
}

export function formatPlanDuration(ms: number): string {
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

// ---------------------------------------------------------------------------
// Encoded-file export capability
// ---------------------------------------------------------------------------

export interface ExportCapability {
  canEncode: boolean;
  reason: string;
}

// Saving the journal as a video file uses react-native-view-recorder, a
// native module (ffmpeg-kit, the usual choice, was retired in 2025). It
// exists in development and store builds but not in Expo Go, so the UI asks
// here first rather than offering a button that throws.
export function exportCapability(): ExportCapability {
  if (!recorderAvailable()) {
    return {
      canEncode: false,
      reason:
        'Saving as a video file needs the installed app build; it isn’t available in Expo Go. ' +
        'You can play the journal here and screen-record it meanwhile.',
    };
  }
  return {
    canEncode: true,
    reason: exportIncludesMusic()
      ? 'Saves an MP4 with your music. Voice notes appear with their words on screen, without sound.'
      : 'Saves an MP4 without music for now (not supported on Android yet). Voice notes appear with their words on screen.',
  };
}
