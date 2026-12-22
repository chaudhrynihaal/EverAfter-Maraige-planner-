import React, { useCallback, useState } from 'react';
import { View, Text, Pressable, Image, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  withSequence,
  runOnJS,
  Easing,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, springs } from '../../theme/tokens';
import { useMemories } from '../../storage/repositories/useMemories';
import { useMemorySync } from '../../storage/repositories/useMemorySync';
import { MemoryCaptureFlow } from './MemoryCaptureFlow';

// Rendered once at the navigation root rather than per screen, so it never
// re-mounts across tab/stack transitions and the sync queue behind it has a
// single owner.
//
// Hidden on routes that are already full-screen or modal — a camera view, a
// PIN gate, the kiosk — where a floating button would either collide with
// the screen's own controls or let someone escape a deliberate dead end.
const HIDDEN_ROUTES = new Set([
  'ArPreview',
  'VideoGuestbook',
  'VaultGate',
  'VaultHome',
  'InviteGenerator',
  'ZenMode',
  'MemoryCapture',
  'MemoryDetail',
  'Montage',
]);

// Clears the 86px tab bar plus a comfortable gap, matching the offset the
// app's per-screen Fab already uses.
const TAB_BAR_CLEARANCE = 96;

interface MemoryFabProps {
  currentRouteName: string | null;
  onOpenTimeline: () => void;
}

export function MemoryFab({ currentRouteName, onOpenTimeline }: MemoryFabProps) {
  const { colors, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const { memoryCount } = useMemories();
  useMemorySync(); // single queue owner for the whole app

  const [captureOpen, setCaptureOpen] = useState(false);
  const [absorbing, setAbsorbing] = useState<string | null>(null);

  const scale = useSharedValue(1);
  const thumbScale = useSharedValue(1);
  const thumbOpacity = useSharedValue(0);
  const thumbTranslateY = useSharedValue(0);

  const clearAbsorb = useCallback(() => setAbsorbing(null), []);

  // The saved thumbnail shrinks down into the button, which is what makes a
  // capture feel like it went *somewhere* rather than just vanishing.
  const playAbsorb = useCallback(
    (thumbnailUri: string | null) => {
      if (!thumbnailUri) {
        scale.value = withSequence(withSpring(1.18, springs.snappy), withSpring(1, springs.default));
        return;
      }
      setAbsorbing(thumbnailUri);
      thumbOpacity.value = 1;
      thumbScale.value = 1;
      thumbTranslateY.value = 0;
      thumbScale.value = withTiming(0.18, { duration: 520, easing: Easing.in(Easing.cubic) });
      thumbTranslateY.value = withTiming(28, { duration: 520, easing: Easing.in(Easing.cubic) });
      thumbOpacity.value = withTiming(0, { duration: 520 }, (finished) => {
        if (finished) runOnJS(clearAbsorb)();
      });
      scale.value = withSequence(
        withTiming(1, { duration: 380 }),
        withSpring(1.22, springs.snappy),
        withSpring(1, springs.default)
      );
    },
    [clearAbsorb]
  );

  const fabStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const thumbStyle = useAnimatedStyle(() => ({
    opacity: thumbOpacity.value,
    transform: [{ scale: thumbScale.value }, { translateY: thumbTranslateY.value }],
  }));

  const hidden = !!currentRouteName && HIDDEN_ROUTES.has(currentRouteName);
  if (hidden) return null;

  const bottom = Math.max(TAB_BAR_CLEARANCE, insets.bottom + TAB_BAR_CLEARANCE - 12);

  return (
    <>
      <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { zIndex: 40 }]}>
        {absorbing && (
          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                right: 20,
                bottom: bottom + 8,
                width: 120,
                height: 120,
                borderRadius: 18,
                overflow: 'hidden',
                backgroundColor: colors.surface,
              },
              shadows.hero,
              thumbStyle,
            ]}
          >
            <Image source={{ uri: absorbing }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          </Animated.View>
        )}

        <Animated.View style={[{ position: 'absolute', right: 20, bottom }, fabStyle]}>
          {memoryCount > 0 && (
            <Pressable
              onPress={onOpenTimeline}
              accessibilityRole="button"
              accessibilityLabel={`${memoryCount} memories captured. Open the timeline.`}
              hitSlop={6}
              style={[
                {
                  position: 'absolute',
                  right: 0,
                  bottom: 60,
                  height: 26,
                  paddingHorizontal: 10,
                  borderRadius: 13,
                  backgroundColor: colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                shadows.card,
              ]}
            >
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 11, color: colors.textSecondary }}>
                {memoryCount} {memoryCount === 1 ? 'memory' : 'memories'}
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setCaptureOpen(true);
            }}
            onLongPress={onOpenTimeline}
            accessibilityRole="button"
            accessibilityLabel="Capture a memory"
            accessibilityHint="Long press to open your memory timeline"
            style={[
              {
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: colors.primary,
                alignItems: 'center',
                justifyContent: 'center',
              },
              shadows.fab,
            ]}
          >
            <Ionicons name="sparkles" size={24} color="#FFFFFF" />
          </Pressable>
        </Animated.View>
      </View>

      <MemoryCaptureFlow
        visible={captureOpen}
        onClose={() => setCaptureOpen(false)}
        onSaved={playAbsorb}
      />
    </>
  );
}
