import React, { useEffect, useMemo, useState } from 'react';
import { View, Text } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, cancelAnimation, Easing } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Header } from '../../components/Header';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useTasks } from '../../storage/repositories/useTasks';
import { DashboardStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<DashboardStackParamList, 'ZenMode'>;

const AFFIRMATIONS = [
  'You have already done the hardest part — deciding to build a life together.',
  'One task at a time. You are exactly where you need to be.',
  'This day will pass, and you will still be marrying your best friend.',
  'Progress, not perfection. Your wedding will be beautiful because it is yours.',
  'You are not behind. You are exactly where the two of you need to be.',
];

const BREATHE_SECONDS = 5 * 60;

export function ZenModeScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { criticalPath } = useTasks();
  const affirmation = useMemo(() => AFFIRMATIONS[Math.floor(Math.random() * AFFIRMATIONS.length)], []);
  const [secondsLeft, setSecondsLeft] = useState(BREATHE_SECONDS);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const breathe = useSharedValue(0.82);

  useEffect(() => {
    if (!running) return;
    breathe.value = withRepeat(withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.ease) }), -1, true);
    const id = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          clearInterval(id);
          setRunning(false);
          setCompleted(true);
          cancelAnimation(breathe);
          breathe.value = withTiming(0.82, { duration: 300 });
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, breathe]);

  const startBreathing = () => {
    setCompleted(false);
    setSecondsLeft(BREATHE_SECONDS);
    setRunning(true);
  };

  const outerStyle = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value }], opacity: 0.18 + (breathe.value - 0.82) * 1.5 }));
  const innerStyle = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value }], opacity: 0.25 + (breathe.value - 0.82) * 1.5 }));

  const mm = Math.floor(secondsLeft / 60).toString().padStart(2, '0');
  const ss = (secondsLeft % 60).toString().padStart(2, '0');
  const elapsed = BREATHE_SECONDS - secondsLeft;
  const phase = !running ? (completed ? 'complete' : 'tap to begin') : Math.floor(elapsed / 4) % 2 === 0 ? 'breathe in' : 'breathe out';

  return (
    <LinearGradient colors={[colors.successLight, colors.background]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right']}>
        <Header title="Zen mode" onBack={() => navigation.goBack()} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40 }}>
          <View style={{ width: 240, height: 240, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View style={[{ position: 'absolute', width: 240, height: 240, borderRadius: 120, backgroundColor: colors.success }, outerStyle]} />
            <Animated.View style={[{ position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: colors.success }, innerStyle]} />
            <View style={[{ width: 130, height: 130, borderRadius: 65, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, shadows.hero]}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 34, lineHeight: 36, color: colors.textPrimary }}>{completed ? '🎉' : `${mm}:${ss}`}</Text>
              <Text style={{ fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.textSecondary, marginTop: 6 }}>{phase}</Text>
            </View>
          </View>

          <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.serifItalic, fontSize: 26, lineHeight: 34, color: colors.textPrimary, textAlign: 'center', marginTop: 40 }}>
            “{affirmation}”
          </Text>

          {criticalPath.length > 0 && (
            <View style={[{ marginTop: 34, backgroundColor: colors.surface, borderRadius: 20, paddingVertical: spacing.md, paddingHorizontal: spacing.md + 2, width: '100%' }, shadows.card]}>
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.primary }}>The one thing today</Text>
              <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 15, fontWeight: '500', color: colors.textPrimary, marginTop: 8 }}>
                {criticalPath[0].title}
              </Text>
            </View>
          )}
        </View>
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: 46 }}>
          {running ? (
            <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center' }}>{mm}:{ss} remaining — let the circle guide your breath</Text>
          ) : (
            <Button label={completed ? 'Breathe again' : 'Start a 5-minute breath'} variant="secondary" onPress={startBreathing} fullWidth />
          )}
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
