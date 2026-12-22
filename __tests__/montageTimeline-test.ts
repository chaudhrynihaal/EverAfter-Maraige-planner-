import { MontagePlan, MontageSegment } from '../src/storage/types';
import { CLOSING_CARD_MS, EVENT_DIVIDER_MS, MONTAGE_THEMES, TITLE_CARD_MS } from '../src/config/montageThemes';
import {
  buildFrames,
  entranceAt,
  exportFrameCount,
  frameAt,
  toNativePath,
  totalDurationMs,
  videoThumbIndex,
  videoThumbTimes,
} from '../src/services/montageTimeline';

const segment = (memoryId: string, durationMs: number, type: MontageSegment['type'] = 'photo'): MontageSegment => ({
  memoryId,
  type,
  uri: `file:///m/${memoryId}`,
  startMs: 0,
  durationMs,
  caption: '',
  mood: null,
  eventTag: null,
  capturedBy: 'Sam',
  whenLabel: '',
  duckMusicToVolume: null,
  subtitle: null,
});

const plan = (over: Partial<MontagePlan> = {}): MontagePlan => ({
  themeId: MONTAGE_THEMES[0].id,
  trackId: null,
  scope: 'all',
  titleCard: { names: 'Sam & Alex', date: '' },
  closingCard: { message: 'Thank you' },
  segments: [segment('a', 3000), segment('b', 5000, 'video')],
  dividers: [{ afterSegmentIndex: 0, eventTag: 'Reception', sub: '', moodColor: '#000' }],
  totalDurationMs: 0,
  skipped: [],
  ...over,
});

const theme = (transition: 'fade' | 'slide' | 'cut', transitionMs: number, cardFadeMs: number) => ({
  ...MONTAGE_THEMES[0],
  transition,
  transitionMs,
  cardFadeMs,
});

describe('buildFrames', () => {
  it('orders title, segments with their dividers, then closing', () => {
    const frames = buildFrames(plan());
    expect(frames.map((f) => f.kind)).toEqual(['title', 'segment', 'divider', 'segment', 'closing']);
    expect(totalDurationMs(frames)).toBe(TITLE_CARD_MS + 3000 + EVENT_DIVIDER_MS + 5000 + CLOSING_CARD_MS);
  });
});

describe('frameAt', () => {
  const frames = buildFrames(plan());

  it('maps time to the frame on screen and the time into it', () => {
    expect(frameAt(frames, 0)).toEqual({ index: 0, elapsedMs: 0 });
    expect(frameAt(frames, TITLE_CARD_MS - 1)).toEqual({ index: 0, elapsedMs: TITLE_CARD_MS - 1 });
    expect(frameAt(frames, TITLE_CARD_MS)).toEqual({ index: 1, elapsedMs: 0 });
    expect(frameAt(frames, TITLE_CARD_MS + 3000 + 100)).toEqual({ index: 2, elapsedMs: 100 });
  });

  it('holds on the closing card past the end', () => {
    expect(frameAt(frames, 10_000_000)).toEqual({ index: 4, elapsedMs: CLOSING_CARD_MS });
  });
});

describe('entranceAt', () => {
  const media = buildFrames(plan())[1];
  const card = buildFrames(plan())[0];

  it('fades media in over the theme’s transition', () => {
    const t = theme('fade', 800, 800);
    expect(entranceAt(media, t, 0).opacity).toBe(0);
    expect(entranceAt(media, t, 400).opacity).toBeCloseTo(0.5);
    expect(entranceAt(media, t, 5000)).toEqual({ opacity: 1, translateXPercent: 0 });
  });

  it('slides media in from the right with ease-out', () => {
    const t = theme('slide', 250, 250);
    expect(entranceAt(media, t, 0)).toEqual({ opacity: 1, translateXPercent: 100 });
    // Ease-out: more than half the distance covered at the halfway point.
    expect(entranceAt(media, t, 125).translateXPercent).toBeLessThan(50);
    expect(entranceAt(media, t, 250).translateXPercent).toBe(0);
  });

  it('cuts with no transition time', () => {
    expect(entranceAt(media, theme('cut', 0, 300), 0)).toEqual({ opacity: 1, translateXPercent: 0 });
  });

  it('always fades cards, even in a slide theme', () => {
    const t = theme('slide', 250, 250);
    expect(entranceAt(card, t, 125)).toEqual({ opacity: 0.5, translateXPercent: 0 });
  });
});

describe('export sizing', () => {
  it('covers the whole journal in output frames', () => {
    const frames = buildFrames(plan());
    const total = totalDurationMs(frames);
    expect(exportFrameCount(frames, 24)).toBe(Math.ceil((total * 24) / 1000));
  });

  it('samples video stills evenly and maps time back to them', () => {
    expect(videoThumbTimes(1000, 8)).toEqual([0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875]);
    expect(videoThumbTimes(0, 8)).toEqual([0]);
    expect(videoThumbIndex(0, 8, 8)).toBe(0);
    expect(videoThumbIndex(130, 8, 8)).toBe(1);
    expect(videoThumbIndex(99_999, 8, 8)).toBe(7);
  });
});

describe('toNativePath', () => {
  it('turns file URIs into plain paths for the recorder', () => {
    expect(toNativePath('file:///var/mobile/Caches/Our%20Song.mp3')).toBe('/var/mobile/Caches/Our Song.mp3');
    expect(toNativePath('/already/a/path.mp4')).toBe('/already/a/path.mp4');
  });

  it('rejects anything that isn’t a local file', () => {
    expect(toNativePath('https://example.com/song.mp3')).toBeNull();
    expect(toNativePath('content://media/1')).toBeNull();
  });
});
