import React from 'react';
import { Text, Pressable, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { springs, fonts } from '../theme/tokens';

interface FabProps {
  onPress: () => void;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  accessibilityLabel: string;
  // When given, the Fab becomes an extended ink pill (icon + label) instead
  // of a plain icon-only circle.
  label?: string;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Fab({ onPress, icon = 'add', accessibilityLabel, label }: FabProps) {
  const { colors, shadows } = useTheme();
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <AnimatedPressable
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onPress();
      }}
      onPressIn={() => (scale.value = withSpring(0.92, springs.default))}
      onPressOut={() => (scale.value = withSpring(1, springs.default))}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      style={[
        styles.fab,
        label ? styles.extended : styles.round,
        { backgroundColor: colors.secondary },
        shadows.fab,
        animatedStyle,
      ]}
    >
      <Ionicons name={icon} size={label ? 20 : 26} color={colors.background} />
      {!!label && <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.background, marginLeft: 8 }}>{label}</Text>}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 96,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  extended: {
    height: 52,
    borderRadius: 26,
    paddingLeft: 18,
    paddingRight: 22,
  },
});
