import React, { useEffect } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { fonts } from '../../../theme/tokens';
import { MontageTheme } from '../../../config/montageThemes';

// Per-theme card compositions for the montage. Everything is drawn in code —
// no image assets — matching how the invitation templates work. The three
// themes diverge far enough (a script wordmark vs a tilted uppercase plate)
// that they're separate compositions switching on theme.id rather than one
// parameterised card.

export interface FrameContext {
  theme: MontageTheme;
  isDark: boolean;
}

const IVORY = '#F6F1EA';
const INK = '#2A211C';

function accentOf({ theme, isDark }: FrameContext): string {
  return isDark ? theme.accent.dark : theme.accent.light;
}
function cardBgOf({ theme, isDark }: FrameContext): string {
  return isDark ? theme.cardBackground.dark : theme.cardBackground.light;
}
function textOf(isDark: boolean): string {
  return isDark ? IVORY : INK;
}
function secondaryOf(isDark: boolean): string {
  return isDark ? '#B8ADA4' : '#857870';
}
function tertiaryOf(isDark: boolean): string {
  return isDark ? '#8A7F76' : '#A39790';
}

// ---------------------------------------------------------------------------
// Shared pieces
// ---------------------------------------------------------------------------

function Eyebrow({ text, color, style }: { text: string; color: string; style?: object }) {
  return (
    <Text style={[{ fontFamily: fonts.sansSemiBold, fontSize: 11, lineHeight: 11, letterSpacing: 1.4, textTransform: 'uppercase', color }, style]}>
      {text}
    </Text>
  );
}

// Line · dot · line, the romantic theme's recurring flourish.
function Ornament({ color, marginVertical = 28 }: { color: string; marginVertical?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical }}>
      <View style={{ width: 36, height: 1, backgroundColor: color }} />
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      <View style={{ width: 36, height: 1, backgroundColor: color }} />
    </View>
  );
}

// Concentric rings that expand and fade — Editorial's "this is sound" motif.
function PulseRing({ color, delayMs, size }: { color: string; delayMs: number; size: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.value = withDelay(
      delayMs,
      withRepeat(withTiming(1, { duration: 3000, easing: Easing.out(Easing.quad) }), -1, false)
    );
  }, [delayMs]);
  const style = useAnimatedStyle(() => ({
    transform: [{ scale: 0.9 + progress.value * 0.35 }],
    opacity: 0.9 * (1 - progress.value),
  }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        { position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 1, borderColor: color },
        style,
      ]}
    />
  );
}

function Bar({ height, width, color, delayMs, radius, durationMs }: { height: number; width: number; color: string; delayMs: number; radius: number; durationMs: number }) {
  const scale = useSharedValue(0.55);
  useEffect(() => {
    scale.value = withDelay(
      delayMs,
      withRepeat(withTiming(1, { duration: durationMs, easing: Easing.inOut(Easing.quad) }), -1, true)
    );
  }, [delayMs, durationMs]);
  const style = useAnimatedStyle(() => ({ transform: [{ scaleY: scale.value }] }));
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: color }, style]} />;
}

function Waveform({
  heights,
  width,
  gap,
  radius,
  color,
  durationMs,
  staggerMs,
}: {
  heights: number[];
  width: number;
  gap: number;
  radius: number;
  color: string;
  durationMs: number;
  staggerMs: number;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap }}>
      {heights.map((height, i) => (
        <Bar key={i} height={height} width={width} color={color} radius={radius} delayMs={i * staggerMs} durationMs={durationMs} />
      ))}
    </View>
  );
}

const ROMANTIC_BARS = [14, 22, 34, 46, 30, 52, 38, 24, 44, 56, 40, 28, 48, 34, 20, 42, 30, 18, 26, 16, 12];
const ENERGETIC_BARS = [40, 72, 96, 58, 118, 84, 46, 102, 66, 90, 52, 110, 74, 38, 88, 60, 25];
const TIMELINE_BARS = [10, 18, 26, 14, 30, 22, 12, 28, 20, 16, 24, 11, 19, 15, 9];

export { TIMELINE_BARS };

// ---------------------------------------------------------------------------
// Backgrounds for non-media frames
// ---------------------------------------------------------------------------

export function FrameBackground({ theme, isDark, moodColor }: FrameContext & { moodColor?: string }) {
  const bg = cardBgOf({ theme, isDark });

  if (theme.id === 'romantic') {
    // Linear base plus a warm radial bloom — candlelight, not a flat fill.
    return (
      <View style={StyleSheet.absoluteFill}>
        <LinearGradient
          colors={isDark ? ['#2A211C', '#1A1512'] : ['#F6F1EA', '#F3E1DC']}
          style={StyleSheet.absoluteFill}
        />
        <Svg style={StyleSheet.absoluteFill}>
          <Defs>
            <RadialGradient id="bloom" cx="50%" cy="110%" r="55%">
              <Stop offset="0%" stopColor="#D08C7A" stopOpacity={isDark ? 0.55 : 0.45} />
              <Stop offset="100%" stopColor="#D08C7A" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#bloom)" />
        </Svg>
      </View>
    );
  }

  if (theme.id === 'energetic') {
    // Off-canvas discs bleeding in from the edges.
    return (
      <View style={[StyleSheet.absoluteFill, { backgroundColor: moodColor ?? bg, overflow: 'hidden' }]}>
        <View style={{ position: 'absolute', right: -110, top: -90, width: 320, height: 320, borderRadius: 160, backgroundColor: '#C79E5F', opacity: moodColor ? 0.25 : 1 }} />
        <View style={{ position: 'absolute', left: -120, bottom: -140, width: 380, height: 380, borderRadius: 190, backgroundColor: '#D08C7A', opacity: moodColor ? 0.25 : 1 }} />
        <View style={{ position: 'absolute', right: -60, top: 400, width: 150, height: 150, borderRadius: 75, backgroundColor: '#6F8FA6', opacity: moodColor ? 0.25 : 1 }} />
      </View>
    );
  }

  return <View style={[StyleSheet.absoluteFill, { backgroundColor: bg }]} />;
}

// ---------------------------------------------------------------------------
// Title card
// ---------------------------------------------------------------------------

export interface TitleFrameProps extends FrameContext {
  names: string;
  date: string;
}

export function TitleFrame({ theme, isDark, names, date }: TitleFrameProps) {
  const accent = accentOf({ theme, isDark });
  const text = textOf(isDark);
  const secondary = secondaryOf(isDark);
  const ctx = { theme, isDark };

  if (theme.id === 'romantic') {
    const [first, second] = splitNames(names);
    return (
      <Centered ctx={ctx}>
        {/* Soft bloom behind the wordmark itself, over the background's own. */}
        <View style={{ position: 'absolute', width: 280, height: 280, borderRadius: 140, backgroundColor: '#D08C7A', opacity: isDark ? 0.3 : 0.28 }} />
        <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 18, lineHeight: 26, color: secondary }}>The wedding of</Text>
        <Text style={{ fontFamily: fonts.script, fontSize: 66, lineHeight: 72, color: accent, textAlign: 'center', marginTop: 14 }}>
          {first}
        </Text>
        {!!second && (
          <Text style={{ fontFamily: fonts.script, fontSize: 66, lineHeight: 72, color: accent, textAlign: 'center' }}>{second}</Text>
        )}
        <Ornament color={accent} />
        {!!date && <Text style={{ fontFamily: fonts.serif, fontSize: 20, lineHeight: 28, letterSpacing: 1, color: text }}>{date}</Text>}
      </Centered>
    );
  }

  if (theme.id === 'energetic') {
    const [first, second] = splitNames(names);
    return (
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 32 }}>
        <FrameBackground theme={theme} isDark={isDark} />
        <View style={{ alignSelf: 'flex-start', height: 32, paddingHorizontal: 14, borderRadius: 999, backgroundColor: isDark ? IVORY : INK, justifyContent: 'center' }}>
          <Eyebrow text="Our journal" color={isDark ? INK : IVORY} />
        </View>
        <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 64, lineHeight: 64, letterSpacing: -2, textTransform: 'uppercase', color: text, marginTop: 22 }}>
          {first}
        </Text>
        <Text style={{ fontFamily: fonts.serifItalic, fontSize: 64, lineHeight: 64, color: accent }}>&</Text>
        {!!second && (
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 64, lineHeight: 64, letterSpacing: -2, textTransform: 'uppercase', color: text }}>
            {second}
          </Text>
        )}
        {!!date && (
          <View style={{ alignSelf: 'flex-start', height: 40, paddingHorizontal: 16, borderRadius: 999, backgroundColor: isDark ? INK : '#FFFFFF', justifyContent: 'center', marginTop: 26, transform: [{ rotate: '-2deg' }] }}>
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: text }}>{date}</Text>
          </View>
        )}
      </View>
    );
  }

  // Editorial — stacked names, hairline rule, everything quiet.
  const [first, second] = splitNames(names);
  return (
    <Centered ctx={ctx}>
      <Eyebrow text="Our wedding journal" color={secondary} />
      <Text style={{ fontFamily: fonts.serif, fontSize: 56, lineHeight: 60, letterSpacing: -0.5, color: text, textAlign: 'center', marginTop: 26 }}>
        {first}
      </Text>
      {!!second && (
        <>
          <Text style={{ fontFamily: fonts.serif, fontSize: 56, lineHeight: 60, color: text, textAlign: 'center' }}>&</Text>
          <Text style={{ fontFamily: fonts.serif, fontSize: 56, lineHeight: 60, letterSpacing: -0.5, color: text, textAlign: 'center' }}>
            {second}
          </Text>
        </>
      )}
      <View style={{ width: 40, height: 1, backgroundColor: accent, marginVertical: 30 }} />
      {!!date && <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 20, lineHeight: 28, color: secondary }}>{date}</Text>}
    </Centered>
  );
}

// ---------------------------------------------------------------------------
// Event divider
// ---------------------------------------------------------------------------

export interface DividerFrameProps extends FrameContext {
  eventTag: string;
  index: string;
  sub: string;
  moodColor: string;
}

export function DividerFrame({ theme, isDark, eventTag, index, sub, moodColor }: DividerFrameProps) {
  const accent = accentOf({ theme, isDark });
  const text = textOf(isDark);
  const secondary = secondaryOf(isDark);
  const ctx = { theme, isDark };

  if (theme.id === 'romantic') {
    return (
      <Centered ctx={ctx}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: hexWithAlpha(accent, 0.14), alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: hexWithAlpha(accent, isDark ? 0.32 : 0.28) }} />
        </View>
        <Text style={{ fontFamily: fonts.script, fontSize: 60, color: accent, textAlign: 'center', marginTop: 28 }}>{eventTag}</Text>
        {!!sub && (
          <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 18, lineHeight: 26, color: secondary, marginTop: 16, textAlign: 'center' }}>
            {sub}
          </Text>
        )}
      </Centered>
    );
  }

  if (theme.id === 'energetic') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', overflow: 'hidden' }}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? '#1A1512' : moodColor }]} />
        {/* Oversized wallpaper word behind the plate. */}
        <Text
          numberOfLines={1}
          style={{
            position: 'absolute',
            top: 80,
            left: -20,
            right: -20,
            fontFamily: fonts.sansSemiBold,
            fontSize: 88,
            lineHeight: 88,
            letterSpacing: -3,
            textTransform: 'uppercase',
            color: isDark ? hexWithAlpha(moodColor, 0.12) : hexWithAlpha(IVORY, 0.28),
            transform: [{ rotate: '-6deg' }],
          }}
        >
          {eventTag}
        </Text>
        <View style={{ alignSelf: 'center', backgroundColor: isDark ? moodColor : INK, borderRadius: 20, paddingVertical: 16, paddingHorizontal: 26, transform: [{ rotate: '-2deg' }] }}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 44, lineHeight: 48, letterSpacing: -1, textTransform: 'uppercase', color: isDark ? INK : IVORY }}>
            {eventTag}
          </Text>
        </View>
        {!!sub && (
          <View style={{ alignSelf: 'center', height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: isDark ? INK : hexWithAlpha(IVORY, 0.85), justifyContent: 'center', marginTop: 20, transform: [{ rotate: '2deg' }] }}>
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: isDark ? IVORY : INK }}>{sub}</Text>
          </View>
        )}
      </View>
    );
  }

  return (
    <Centered ctx={ctx}>
      <Eyebrow text={index} color={secondary} />
      <Text style={{ fontFamily: fonts.serif, fontSize: 48, lineHeight: 54, color: text, textAlign: 'center', marginTop: 20 }}>{eventTag}</Text>
      {!!sub && (
        <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 18, lineHeight: 26, color: secondary, marginTop: 10 }}>{sub}</Text>
      )}
    </Centered>
  );
}

// ---------------------------------------------------------------------------
// Voice note — no photo exists, so each theme has to make listening look like
// something. This is the frame the design work mattered most for.
// ---------------------------------------------------------------------------

export interface VoiceFrameProps extends FrameContext {
  lead: string;
  transcript: string | null;
  durationLabel: string;
  moodColor: string;
}

export function VoiceFrame({ theme, isDark, lead, transcript, durationLabel, moodColor }: VoiceFrameProps) {
  const accent = accentOf({ theme, isDark });
  const text = textOf(isDark);
  const secondary = secondaryOf(isDark);
  const ctx = { theme, isDark };

  if (theme.id === 'romantic') {
    return (
      <Centered ctx={ctx}>
        <View style={{ width: 240, height: 240, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', width: 240, height: 240, borderRadius: 120, backgroundColor: hexWithAlpha(accent, 0.1) }} />
          <View style={{ position: 'absolute', width: 184, height: 184, borderRadius: 92, backgroundColor: hexWithAlpha(accent, 0.14) }} />
          <View style={{ position: 'absolute', width: 128, height: 128, borderRadius: 64, backgroundColor: hexWithAlpha(accent, isDark ? 0.2 : 0.18) }} />
          <Waveform
            heights={ROMANTIC_BARS}
            width={4}
            gap={3}
            radius={2}
            color={isDark ? IVORY : accent}
            durationMs={1400}
            staggerMs={130}
          />
        </View>
        <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 18, lineHeight: 26, color: secondary, marginTop: 24, textAlign: 'center' }}>
          {lead} · {durationLabel}
        </Text>
        {!!transcript && (
          <Text style={{ fontFamily: fonts.serifItalic, fontSize: 26, lineHeight: 34, color: text, textAlign: 'center', marginTop: 14, paddingHorizontal: 36 }} numberOfLines={5}>
            {transcript}
          </Text>
        )}
      </Centered>
    );
  }

  if (theme.id === 'energetic') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24 }}>
        <FrameBackground theme={theme} isDark={isDark} />
        <View style={{ borderRadius: 28, backgroundColor: moodColor, paddingVertical: 34, alignItems: 'center', shadowColor: isDark ? '#000000' : INK, shadowOpacity: isDark ? 0.45 : 0.12, shadowRadius: 40, shadowOffset: { width: 0, height: 18 }, elevation: 8 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: isDark ? '#1A1512' : IVORY, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-8deg' }] }}>
            <Text style={{ fontSize: 32 }}>🎙️</Text>
          </View>
          <View style={{ height: 120, justifyContent: 'center', marginTop: 24 }}>
            <Waveform
              heights={ENERGETIC_BARS}
              width={10}
              gap={5}
              radius={5}
              color={isDark ? '#1A1512' : INK}
              durationMs={1000}
              staggerMs={70}
            />
          </View>
          <View style={{ height: 32, paddingHorizontal: 14, borderRadius: 999, backgroundColor: INK, justifyContent: 'center', marginTop: 30 }}>
            <Eyebrow text={`${lead} · ${durationLabel}`} color={IVORY} />
          </View>
          {!!transcript && (
            <View style={{ marginTop: 22, marginHorizontal: 18, borderRadius: 16, backgroundColor: isDark ? '#1A1512' : IVORY, paddingVertical: 14, paddingHorizontal: 18, transform: [{ rotate: '1.5deg' }] }}>
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 20, lineHeight: 26, color: isDark ? IVORY : INK, textAlign: 'center' }} numberOfLines={4}>
                {transcript}
              </Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  // Editorial — expanding rings around a single large timer.
  return (
    <Centered ctx={ctx}>
      <View style={{ width: 220, height: 220, alignItems: 'center', justifyContent: 'center' }}>
        <PulseRing color={hexWithAlpha(accent, isDark ? 0.4 : 0.35)} delayMs={0} size={220} />
        <PulseRing color={hexWithAlpha(accent, isDark ? 0.4 : 0.35)} delayMs={1000} size={220} />
        <PulseRing color={hexWithAlpha(accent, isDark ? 0.4 : 0.35)} delayMs={2000} size={220} />
        <View style={{ position: 'absolute', width: 140, height: 140, borderRadius: 70, borderWidth: 1, borderColor: accent }} />
        <Text style={{ fontFamily: fonts.serif, fontSize: 44, letterSpacing: -0.5, color: text }}>{durationLabel}</Text>
      </View>
      <Eyebrow text={`Voice note · ${lead}`} color={secondary} style={{ marginTop: 36 }} />
      {!!transcript && (
        <Text style={{ fontFamily: fonts.serifItalic, fontSize: 28, lineHeight: 36, color: text, textAlign: 'center', marginTop: 16, paddingHorizontal: 36 }} numberOfLines={5}>
          {transcript}
        </Text>
      )}
    </Centered>
  );
}

// ---------------------------------------------------------------------------
// Closing card
// ---------------------------------------------------------------------------

export interface ClosingFrameProps extends FrameContext {
  message: string;
  names: string;
  date: string;
  // Left out by the video exporter: buttons have no business in the file.
  onShare?: () => void;
  onReplay?: () => void;
}

export function ClosingFrame({ theme, isDark, message, names, date, onShare, onReplay }: ClosingFrameProps) {
  const accent = accentOf({ theme, isDark });
  const text = textOf(isDark);
  const secondary = secondaryOf(isDark);
  const ctx = { theme, isDark };

  let body: React.ReactNode;
  let actionTint = { fill: isDark ? IVORY : INK, label: isDark ? INK : IVORY };

  if (theme.id === 'romantic') {
    body = (
      <Centered ctx={ctx}>
        <Text style={{ fontFamily: fonts.script, fontSize: 56, color: accent, textAlign: 'center' }}>Thank you</Text>
        <Text style={{ fontFamily: fonts.serifItalic, fontSize: 26, lineHeight: 34, color: text, textAlign: 'center', marginTop: 18, paddingHorizontal: 44 }}>
          {message}
        </Text>
        <Ornament color={accent} marginVertical={30} />
        <Text style={{ fontFamily: fonts.serif, fontSize: 18, letterSpacing: 1, color: secondary }}>{names}</Text>
      </Centered>
    );
  } else if (theme.id === 'energetic') {
    actionTint = { fill: IVORY, label: INK };
    body = (
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 32, overflow: 'hidden' }}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: isDark ? INK : '#B9695E' }]} />
        <View style={{ position: 'absolute', left: -50, top: 120, width: 160, height: 160, borderRadius: 80, backgroundColor: '#C79E5F' }} />
        <View style={{ position: 'absolute', right: -70, bottom: 200, width: 220, height: 220, borderRadius: 110, backgroundColor: '#D08C7A' }} />
        <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 40, lineHeight: 44, letterSpacing: -1, color: IVORY }}>{message}</Text>
        <Text style={{ fontFamily: fonts.script, fontSize: 52, color: isDark ? '#D08C7A' : IVORY, marginTop: 28 }}>{names}</Text>
      </View>
    );
  } else {
    body = (
      <Centered ctx={ctx}>
        <Text style={{ fontFamily: fonts.serifItalic, fontSize: 34, lineHeight: 42, color: text, textAlign: 'center', paddingHorizontal: 44 }}>
          {message}
        </Text>
        <View style={{ width: 40, height: 1, backgroundColor: accent, marginVertical: 30 }} />
        <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: text }}>{names}</Text>
        {!!date && <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 16, color: secondary, marginTop: 8 }}>{date}</Text>}
      </Centered>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      {body}
      {onShare && onReplay && (
        <View style={{ position: 'absolute', left: 24, right: 24, bottom: 40, flexDirection: 'row', gap: 10 }}>
          <Pressable
            onPress={onShare}
            accessibilityRole="button"
            accessibilityLabel="Share journal"
            style={{ flex: 1, height: 52, borderRadius: 999, backgroundColor: actionTint.fill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
          >
            <Ionicons name="share-outline" size={16} color={actionTint.label} />
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: actionTint.label }}>Share journal</Text>
          </Pressable>
          <Pressable
            onPress={onReplay}
            accessibilityRole="button"
            accessibilityLabel="Play again"
            style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: actionTint.fill, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="refresh" size={18} color={actionTint.label} />
          </Pressable>
        </View>
      )}
    </View>
  );
}

function Centered({ ctx, children }: { ctx: FrameContext; children: React.ReactNode }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }}>
      <FrameBackground theme={ctx.theme} isDark={ctx.isDark} />
      {children}
    </View>
  );
}

function splitNames(names: string): [string, string | null] {
  const parts = names.split(/\s*&\s*/);
  if (parts.length < 2) return [names, null];
  return [parts[0], parts.slice(1).join(' & ')];
}

// Takes a #RRGGBB and returns rgba(). The themes need the same accent at a
// handful of opacities and RN can't apply opacity to a colour inline.
export function hexWithAlpha(hex: string, alpha: number): string {
  const normalised = hex.replace('#', '');
  const r = parseInt(normalised.slice(0, 2), 16);
  const g = parseInt(normalised.slice(2, 4), 16);
  const b = parseInt(normalised.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return hex;
  return `rgba(${r},${g},${b},${alpha})`;
}
