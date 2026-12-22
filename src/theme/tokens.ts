// The Wedding Journal design tokens — Ivory / Clay Rose "romantic luxury" system.
// Cormorant Garamond (serif) + DM Sans (sans) + Great Vibes (script, brand moments only).

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

export const radii = {
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  sheet: 28,
  pill: 999,
} as const;

export interface ColorScheme {
  primary: string;
  primaryLight: string;
  secondary: string;
  background: string;
  surface: string;
  // Input boxes (TextField/Select/DateField). Equal to `surface` in light
  // mode (already contrasts against the ivory background), but a step
  // lighter than `surface` in dark mode — those fields commonly sit inside
  // a `surface`-colored BottomSheet/Card, and sharing the exact same tone
  // made them visually disappear (no border, low-contrast shadow) with
  // nothing to indicate there was a tappable box there at all.
  fieldBackground: string;
  textPrimary: string;
  textSecondary: string;
  textTertiary: string;
  border: string;
  divider: string;
  success: string;
  successLight: string;
  warning: string;
  warningLight: string;
  error: string;
  disabled: string;
  overlay: string;
}

export const lightColors: ColorScheme = {
  primary: '#B9695E',
  primaryLight: '#F3E1DC',
  secondary: '#2A211C',
  background: '#F6F1EA',
  surface: '#FFFFFF',
  fieldBackground: '#FFFFFF',
  textPrimary: '#2A211C',
  textSecondary: '#857870',
  textTertiary: '#A39790',
  // No bordered containers anywhere in this system — border is kept as a
  // token (rather than removed) so existing consumers keep compiling, but
  // it deliberately resolves to nothing. Anywhere a visible line is wanted
  // (a hairline row separator inside a card, a field's inner rule) use
  // `divider` instead — never around a card/container.
  border: 'transparent',
  divider: '#F1ECE5',
  success: '#7F8F76',
  successLight: '#E6ECE2',
  warning: '#C79E5F',
  warningLight: '#F5E9D3',
  error: '#B9695E',
  disabled: '#D7CFC7',
  overlay: 'rgba(42,33,28,0.35)',
} as const;

// Proposed — not yet mocked. Values not given directly by the design spec
// are adapted from the light palette's ratios (kept, not invented from
// scratch) rather than pixel-verified against a dark mock.
export const darkColors: ColorScheme = {
  primary: '#D08C7A',
  primaryLight: '#3A2B27',
  secondary: '#F6F1EA',
  background: '#1A1512',
  surface: '#2A211C',
  fieldBackground: '#3A2F29',
  textPrimary: '#F6F1EA',
  textSecondary: '#B8ADA4',
  textTertiary: '#8A7F76',
  border: 'transparent',
  divider: 'rgba(255,255,255,0.08)',
  success: '#7F8F76',
  successLight: '#2E332A',
  warning: '#C79E5F',
  warningLight: '#3A311F',
  error: '#D08C7A',
  disabled: '#4A423C',
  overlay: 'rgba(0,0,0,0.6)',
};

// Static font-family names — the exact static-weight exports from
// @expo-google-fonts/*, loaded once at the app root (App.tsx). RN ignores
// `fontWeight` on a custom font family (or worse, fake-bolds it), so every
// typography token below carries an explicit fontFamily instead of relying
// on fontWeight — and screens building a one-off "hero number" outside the
// fixed type scale (e.g. a 56px or 64px stat) should reference these
// directly rather than force a mismatched token size.
export const fonts = {
  serif: 'CormorantGaramond_500Medium',
  serifRegular: 'CormorantGaramond_400Regular',
  serifItalic: 'CormorantGaramond_500Medium_Italic',
  serifRegularItalic: 'CormorantGaramond_400Regular_Italic',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansSemiBold: 'DMSans_600SemiBold',
  script: 'GreatVibes_400Regular',
} as const;

export const typography = {
  // Hero numbers — countdown days, guest counts, big amounts.
  display: { fontFamily: fonts.serif, fontSize: 76, lineHeight: 76, letterSpacing: -2.3 },
  h1: { fontFamily: fonts.serif, fontSize: 28, lineHeight: 32 },
  h2: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 26.4 },
  h3: { fontFamily: fonts.serif, fontSize: 22, lineHeight: 22 },
  // Card-level numbers (smaller than `display`).
  stat: { fontFamily: fonts.serif, fontSize: 24, lineHeight: 24 },
  body: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22.5 },
  label: { fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 20 },
  caption: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 11,
    lineHeight: 13,
    letterSpacing: 1.4,
    textTransform: 'uppercase' as const,
  },
  meta: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16 },
  // Brand moments only: Welcome, Names preview, Vault, invitation names.
  script: { fontFamily: fonts.script, fontSize: 48, lineHeight: 52 },
  // Legacy alias — only remaining consumer is CountdownWidget (out of scope
  // for this pass; not part of the new type scale, kept so it still compiles).
  number: { fontFamily: fonts.serif, fontSize: 40, lineHeight: 40 },
} as const;

export interface ShadowSpec {
  shadowColor: string;
  shadowOpacity: number;
  shadowRadius: number;
  shadowOffset: { width: number; height: number };
  elevation: number;
}

export interface ShadowScheme {
  card: ShadowSpec;
  hero: ShadowSpec;
  fab: ShadowSpec;
}

// Dark-mode cards need a true black shadow to read at all — the ink shadow
// below is near-invisible against a #1A1512 background, which is what made
// fields and cards look flat/edgeless in dark mode.
export const darkShadows: ShadowScheme = {
  card: {
    shadowColor: '#000000',
    shadowOpacity: 0.35,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  hero: {
    shadowColor: '#000000',
    shadowOpacity: 0.45,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 18 },
    elevation: 8,
  },
  fab: {
    shadowColor: '#000000',
    shadowOpacity: 0.5,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
};

export const shadows: ShadowScheme = {
  card: {
    shadowColor: '#2A211C',
    shadowOpacity: 0.08,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  hero: {
    shadowColor: '#2A211C',
    shadowOpacity: 0.12,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 18 },
    elevation: 8,
  },
  fab: {
    shadowColor: '#2A211C',
    shadowOpacity: 0.28,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 14 },
    elevation: 10,
  },
};

export const springs = {
  default: { damping: 15, stiffness: 150 },
  snappy: { damping: 18, stiffness: 220 },
} as const;

export const categoryColors: Record<string, string> = {
  Venue: '#B9695E',
  Catering: '#C79E5F',
  Attire: '#7F8F76',
  Invites: '#5E8AA8',
  Decor: '#8C7AA8',
  Legal: '#857870',
  Transport: '#A88C6B',
  Honeymoon: '#D08C7A',
  Misc: '#B8B0A8',
};

// Memory Capture mood palette. Emotional and Surprising were lifted/warmed
// from their first pass — the originals went muddy at small sizes against
// ivory and sat awkwardly next to the rose family.
export const moodColors: Record<'funny' | 'emotional' | 'chaos' | 'sweet' | 'surprising', string> = {
  funny: '#C79E5F',
  emotional: '#6F8FA6',
  chaos: '#B9695E',
  sweet: '#D08C7A',
  surprising: '#8F7BA3',
};

// Chip/disc backgrounds only — the mood colour at 18% so a row of them reads
// as a set rather than five competing blocks of colour.
export function moodTint(mood: keyof typeof moodColors): string {
  return `${moodColors[mood]}2E`; // 0x2E ≈ 18%
}

export const rsvpColors: Record<'Accepted' | 'Pending' | 'Declined' | 'Waiting', string> = {
  Accepted: '#7F8F76',
  Pending: '#C79E5F',
  Declined: '#B9695E',
  Waiting: '#D7CFC7',
};
