import React, { useEffect } from 'react';
import { Pressable, View, Text } from 'react-native';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useTheme } from '../theme/ThemeProvider';

interface ToggleProps {
  value: boolean;
  onChange: (value: boolean) => void;
  accessibilityLabel: string;
  // When provided, Toggle renders the full "white row card" (label + optional
  // sub + switch) that this pattern was hand-duplicated for across several
  // screens (Add Transaction, Guest Detail, Settings, Vault Home) — pass
  // these instead of wrapping Toggle in your own row.
  label?: string;
  sub?: string;
}

const TRACK_WIDTH = 46;
const TRACK_HEIGHT = 28;
const KNOB_SIZE = 22;
const KNOB_INSET = 3;

function Switch({ value, onChange, accessibilityLabel }: Pick<ToggleProps, 'value' | 'onChange' | 'accessibilityLabel'>) {
  const { colors } = useTheme();
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(value ? 1 : 0, { duration: 180 });
  }, [value]);

  const knobStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: KNOB_INSET + progress.value * (TRACK_WIDTH - KNOB_SIZE - KNOB_INSET * 2) }],
  }));

  return (
    <Pressable
      onPress={() => onChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={{
        width: TRACK_WIDTH,
        height: TRACK_HEIGHT,
        borderRadius: TRACK_HEIGHT / 2,
        backgroundColor: value ? colors.success : '#DDD5CB',
      }}
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: KNOB_INSET,
            width: KNOB_SIZE,
            height: KNOB_SIZE,
            borderRadius: KNOB_SIZE / 2,
            backgroundColor: '#FFFFFF',
            shadowColor: '#000',
            shadowOpacity: 0.18,
            shadowRadius: 3,
            shadowOffset: { width: 0, height: 2 },
            elevation: 2,
          },
          knobStyle,
        ]}
      />
    </Pressable>
  );
}

export function Toggle({ value, onChange, accessibilityLabel, label, sub }: ToggleProps) {
  const { colors, spacing, radii, typography, shadows } = useTheme();

  if (!label) {
    return <Switch value={value} onChange={onChange} accessibilityLabel={accessibilityLabel} />;
  }

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          backgroundColor: colors.surface,
          borderRadius: radii.md,
          padding: spacing.md,
        },
        shadows.card,
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text style={[typography.label, { color: colors.textPrimary }]}>{label}</Text>
        {!!sub && <Text style={[typography.meta, { color: colors.textSecondary, marginTop: 2 }]}>{sub}</Text>}
      </View>
      <Switch value={value} onChange={onChange} accessibilityLabel={accessibilityLabel} />
    </View>
  );
}
