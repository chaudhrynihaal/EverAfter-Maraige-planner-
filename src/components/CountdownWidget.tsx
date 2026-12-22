import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { countdownTo } from '../utils/date';
import { ISODate } from '../storage/types';

interface CountdownWidgetProps {
  weddingDate: ISODate | null;
  // Line under the countdown, e.g. "Saturday 6 February 2027 · The Orchard House".
  subtitle?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

function Unit({ value, label, pulse }: { value: string; label: string; pulse?: boolean }) {
  const { colors } = useTheme();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!pulse) return;
    opacity.value = withRepeat(withTiming(0.55, { duration: 500, easing: Easing.inOut(Easing.ease) }), -1, true);
  }, [pulse]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <View style={{ alignItems: 'center' }}>
      <Animated.Text maxFontSizeMultiplier={1.2} style={[{ fontFamily: fonts.serif, fontSize: 22, lineHeight: 22, color: colors.textPrimary }, style]}>
        {value}
      </Animated.Text>
      <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.textSecondary, marginTop: 4 }}>
        {label}
      </Text>
    </View>
  );
}

// Hero card: caption, display-sized day count, italic "days", hrs/min/sec
// row (seconds pulse), optional date line. Dashboard overlaps it onto the
// hero photo with a negative top margin.
export function CountdownWidget({ weddingDate, subtitle }: CountdownWidgetProps) {
  const { colors, spacing, shadows } = useTheme();
  const [countdown, setCountdown] = useState(() => countdownTo(weddingDate));

  useEffect(() => {
    setCountdown(countdownTo(weddingDate));
    const id = setInterval(() => setCountdown(countdownTo(weddingDate)), 1000);
    return () => clearInterval(id);
  }, [weddingDate]);

  const cardStyle = [{ backgroundColor: colors.surface, borderRadius: 24, paddingVertical: spacing.lg - 2, paddingHorizontal: spacing.lg - 2, alignItems: 'center' as const }, shadows.hero];

  if (!weddingDate) {
    return (
      <View style={cardStyle}>
        <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.serifItalic, fontSize: 22, color: colors.textPrimary, textAlign: 'center' }}>
          Set your wedding date
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 13, color: colors.textSecondary, marginTop: 6, textAlign: 'center' }}>
          The countdown starts in Settings.
        </Text>
      </View>
    );
  }

  if (countdown.isPast) {
    return (
      <View style={cardStyle}>
        <Text style={{ fontSize: 40 }}>🎉</Text>
        <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.script, fontSize: 44, color: colors.textPrimary, textAlign: 'center', marginTop: spacing.sm }}>
          Congratulations
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 13, color: colors.textSecondary, marginTop: spacing.xs }}>
          You did it!
        </Text>
      </View>
    );
  }

  return (
    <View style={cardStyle}>
      <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>Until the big day</Text>
      <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.serif, fontSize: 84, lineHeight: 84, letterSpacing: -2.5, color: colors.textPrimary, marginTop: 10, marginBottom: 2, fontVariant: ['tabular-nums'] }}>
        {countdown.days}
      </Text>
      <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 18, color: colors.textSecondary }}>days</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 22, marginTop: spacing.md }}>
        <Unit value={pad(countdown.hours)} label="hrs" />
        <Unit value={pad(countdown.minutes)} label="min" />
        <Unit value={pad(countdown.seconds)} label="sec" pulse />
      </View>
      {!!subtitle && <Text style={{ fontSize: 12, color: '#5C524B', marginTop: spacing.md, textAlign: 'center' }}>{subtitle}</Text>}
    </View>
  );
}
