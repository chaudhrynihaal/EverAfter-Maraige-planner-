// Background music for the montage.
//
// Tracks are bundled locally rather than fetched from a licensing API — v1
// has no backend for rights management, and a montage that loses its
// soundtrack because a remote service changed is worse than a small fixed
// set the couple can rely on.
//
// HOW TO ENABLE MUSIC
// 1. Drop royalty-free .mp3 files into assets/music/ using the ids below as
//    filenames (e.g. assets/music/still-morning.mp3).
// 2. Uncomment the matching lines in TRACK_MODULES.
//
// The require() calls are deliberately commented out rather than wrapped in
// a try/catch: Metro resolves require() at bundle time, so a missing asset
// is a build failure, not something a runtime guard can catch. Until a file
// is added and registered here, the picker shows "no tracks bundled" and the
// journal simply plays without music — which is a supported state, not an
// error.
//
// Couples can also pick a song from their own phone ("Your song" in the
// picker). That sidesteps licensing entirely, since it's their file playing
// on their phone; see customTrackId below.

export type MusicGenre = 'romantic' | 'upbeat' | 'cinematic' | 'yours';

export interface MusicTrack {
  id: string;
  label: string;
  genre: MusicGenre;
  // Rough length. The player loops a track shorter than the montage and lets
  // a longer one end with it, so this is only used for display.
  durationMs: number;
  module: number | null;
  // A song picked from the phone (file URI). Bundled tracks use module.
  uri?: string;
}

// Fill these in as the files are added. Keys must match the track ids below.
const TRACK_MODULES: Record<string, number | null> = {
  'still-morning': null, // require('../../assets/music/still-morning.mp3'),
  'first-light': null, // require('../../assets/music/first-light.mp3'),
  confetti: null, // require('../../assets/music/confetti.mp3'),
  'dance-floor': null, // require('../../assets/music/dance-floor.mp3'),
  'wide-open': null, // require('../../assets/music/wide-open.mp3'),
};

export const MUSIC_TRACKS: MusicTrack[] = [
  { id: 'still-morning', label: 'Still Morning', genre: 'romantic', durationMs: 142_000, module: TRACK_MODULES['still-morning'] },
  { id: 'first-light', label: 'First Light', genre: 'romantic', durationMs: 168_000, module: TRACK_MODULES['first-light'] },
  { id: 'confetti', label: 'Confetti', genre: 'upbeat', durationMs: 131_000, module: TRACK_MODULES['confetti'] },
  { id: 'dance-floor', label: 'Dance Floor', genre: 'upbeat', durationMs: 155_000, module: TRACK_MODULES['dance-floor'] },
  { id: 'wide-open', label: 'Wide Open', genre: 'cinematic', durationMs: 186_000, module: TRACK_MODULES['wide-open'] },
];

// Only tracks whose audio is actually bundled are offered, so the picker can
// never hand the player a track it can't load.
export function availableTracks(): MusicTrack[] {
  return MUSIC_TRACKS.filter((t) => t.module !== null);
}

// A picked song travels through MontagePlan.trackId like any other track,
// with its file URI encoded in the id, so the plan stays plain data.
const CUSTOM_PREFIX = 'custom:';

export function customTrackId(uri: string): string {
  return CUSTOM_PREFIX + uri;
}

// "file:///…/First%20Dance.mp3" → "First Dance"
export function songNameFromUri(uri: string): string {
  const last = uri.split(/[\\/]/).pop() ?? '';
  let name = last;
  try {
    name = decodeURIComponent(last);
  } catch {
    // Not percent-encoded; use it as it is.
  }
  return name.replace(/\.[a-z0-9]{2,4}$/i, '') || 'Your song';
}

export function trackById(id: string | null): MusicTrack | null {
  if (!id) return null;
  if (id.startsWith(CUSTOM_PREFIX)) {
    const uri = id.slice(CUSTOM_PREFIX.length);
    // Length is unknown until it loads; the player loops or ends with the
    // montage either way, so it's display-only.
    return { id, label: songNameFromUri(uri), genre: 'yours', durationMs: 0, module: null, uri };
  }
  return MUSIC_TRACKS.find((t) => t.id === id) ?? null;
}

// Volume the background track ducks to while a voice note plays, so the
// guest's actual voice is what you hear rather than a mix of both.
export const DUCKED_MUSIC_VOLUME = 0.15;
export const NORMAL_MUSIC_VOLUME = 0.6;
