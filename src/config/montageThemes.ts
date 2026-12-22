// Montage visual themes — drawn entirely in code, no image assets, the same
// way the invitation templates work (see InviteGeneratorScreen's TEMPLATES).
//
// A theme is pure data: it drives the in-app player today and would drive an
// encoder later without either of them owning the look. Values here are the
// ones drawn in the Memory Capture design handoff; the per-theme card
// compositions that can't be expressed as data live in
// components/memory/montage/MontageFrames.tsx and switch on `id`.

import { fonts } from '../theme/tokens';

export type MontageTransition = 'cut' | 'fade' | 'slide';
export type CaptionAlign = 'left' | 'center';

export interface ScrimSpec {
  // Fraction of the frame height the scrim covers, measured from the bottom.
  heightRatio: number;
  color: string;
  toOpacity: number;
}

export interface MontageTheme {
  id: 'editorial' | 'romantic' | 'energetic';
  label: string;
  description: string;

  photoHoldMs: number;
  videoMaxMs: number;
  // Media→media transition. Type cards always cross-fade at cardFadeMs.
  transition: MontageTransition;
  transitionMs: number;
  cardFadeMs: number;

  // Full-bleed wash over media, to pull wildly different phone-camera
  // lighting into one look.
  wash: string;
  // Gradient behind captions so text stays legible over a bright photo.
  // Null for themes that put captions on their own solid plate instead.
  scrim: ScrimSpec | null;

  caption: {
    fontFamily: string;
    fontSize: number;
    lineHeight: number;
    align: CaptionAlign;
    insetX: number;
    bottom: number;
  };
  // Small uppercase line above the caption (Editorial uses it for MOOD · EVENT).
  showEyebrow: boolean;
  moodBadge: 'none' | 'disc-above-caption' | 'corner-disc';

  // Non-media frames (title, divider, voice, closing).
  cardBackground: { light: string; dark: string };
  accent: { light: string; dark: string };
  onMediaText: string;
}

export const MONTAGE_THEMES: MontageTheme[] = [
  {
    id: 'editorial',
    label: 'Minimal / Editorial',
    description: 'Long, calm holds. Hard cuts. Type does the talking.',
    photoHoldMs: 4500,
    videoMaxMs: 8000,
    transition: 'cut',
    transitionMs: 0,
    cardFadeMs: 300,
    wash: 'rgba(42,33,28,0.16)',
    scrim: { heightRatio: 0.46, color: '#1A1512', toOpacity: 0.78 },
    caption: {
      fontFamily: fonts.serifItalic,
      fontSize: 26,
      lineHeight: 32,
      align: 'left',
      insetX: 32,
      bottom: 72,
    },
    showEyebrow: true,
    moodBadge: 'none',
    cardBackground: { light: '#F6F1EA', dark: '#1A1512' },
    accent: { light: '#B9695E', dark: '#D08C7A' },
    onMediaText: '#F6F1EA',
  },
  {
    id: 'romantic',
    label: 'Warm / Romantic',
    description: 'Soft dissolves, candlelit glow, script flourishes.',
    photoHoldMs: 3500,
    videoMaxMs: 6000,
    transition: 'fade',
    transitionMs: 800,
    cardFadeMs: 800,
    wash: 'rgba(185,105,94,0.20)',
    scrim: { heightRatio: 0.52, color: '#3A2B27', toOpacity: 0.82 },
    caption: {
      fontFamily: fonts.serifItalic,
      fontSize: 26,
      lineHeight: 32,
      align: 'center',
      insetX: 36,
      bottom: 76,
    },
    showEyebrow: false,
    moodBadge: 'disc-above-caption',
    cardBackground: { light: '#F6F1EA', dark: '#2A211C' },
    accent: { light: '#B9695E', dark: '#D08C7A' },
    onMediaText: '#F6F1EA',
  },
  {
    id: 'energetic',
    label: 'Fun / Energetic',
    description: 'Quick cuts, tilted plates, mood front and centre.',
    photoHoldMs: 1800,
    videoMaxMs: 4000,
    transition: 'slide',
    transitionMs: 250,
    cardFadeMs: 250,
    wash: 'rgba(199,158,95,0.16)',
    // No scrim — captions sit on their own ink plate, so darkening the whole
    // lower half would just mute the photo for nothing.
    scrim: null,
    caption: {
      fontFamily: fonts.sansSemiBold,
      fontSize: 20,
      lineHeight: 26,
      align: 'left',
      insetX: 24,
      bottom: 0, // plate is positioned from the top instead
    },
    showEyebrow: false,
    moodBadge: 'corner-disc',
    cardBackground: { light: '#F6F1EA', dark: '#1A1512' },
    accent: { light: '#B9695E', dark: '#D08C7A' },
    onMediaText: '#F6F1EA',
  },
];

export function themeById(id: string): MontageTheme {
  return MONTAGE_THEMES.find((t) => t.id === id) ?? MONTAGE_THEMES[0];
}

export const TITLE_CARD_MS = 4000;
export const CLOSING_CARD_MS = 5000;
export const EVENT_DIVIDER_MS = 2600;
export const VOICE_CARD_MS = 6000;
export const DEFAULT_CLOSING_MESSAGE = 'Thank you for being part of our journey';
