import React from 'react';
import { Pressable, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeProvider';
import { springs, fonts } from '../theme/tokens';

type Variant = 'primary' | 'secondary' | 'tertiary';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: Variant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
  fullWidth?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function Button({ label, onPress, variant = 'primary', disabled, style, accessibilityHint, fullWidth }: ButtonProps) {
  const { colors, radii, spacing, typography, shadows } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handlePressIn = () => {
    scale.value = withSpring(0.95, springs.default);
  };
  const handlePressOut = () => {
    scale.value = withSpring(1, springs.default);
  };
  const handlePress = () => {
    if (variant === 'primary') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const variantStyle: ViewStyle =
    variant === 'primary'
      ? { backgroundColor: disabled ? colors.disabled : colors.secondary, ...shadows.fab, shadowOpacity: 0.22 }
      : variant === 'secondary'
      ? { backgroundColor: colors.surface, ...shadows.card }
      : { backgroundColor: 'transparent' };

  const textColor =
    variant === 'primary' ? (disabled ? '#FFFFFF' : colors.background) : variant === 'secondary' ? colors.textPrimary : colors.primary;

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      style={[
        styles.base,
        {
          borderRadius: radii.pill,
          height: variant === 'tertiary' ? undefined : 56,
          paddingVertical: variant === 'tertiary' ? spacing.sm : 0,
          paddingHorizontal: spacing.lg,
          width: fullWidth ? '100%' : undefined,
        },
        variantStyle,
        animatedStyle,
        style,
      ]}
    >
      <Text
        maxFontSizeMultiplier={1.3}
        style={
          variant === 'tertiary'
            ? { fontFamily: fonts.sansMedium, fontSize: 13, color: textColor, textAlign: 'center' }
            : [typography.label, { color: textColor, textAlign: 'center' }]
        }
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
