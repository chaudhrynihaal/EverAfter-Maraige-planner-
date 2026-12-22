import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

interface PinPadProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  onBiometric?: () => void;
  // Renders on an ink background (Vault gate/home) instead of the app's
  // normal themed surface — keys become translucent white circles and dots
  // switch to a light-on-ink palette regardless of the app's own light/dark
  // theme setting.
  dark?: boolean;
  // Ignores key presses entirely (e.g. during a post-lockout cooldown) —
  // not just a visual state, since this is what actually stops rapid
  // repeated guessing.
  disabled?: boolean;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'back'];
const KEY_SIZE = 72;

export function PinPad({ value, onChange, length = 4, onBiometric, dark, disabled }: PinPadProps) {
  const { colors, spacing, shadows } = useTheme();

  const press = (key: string) => {
    if (disabled) return;
    if (key === 'back') return onChange(value.slice(0, -1));
    if (key === 'bio') return onBiometric?.();
    if (value.length < length) onChange(value + key);
  };

  const dotColor = dark ? '#E8C7CD' : colors.primary;
  const keyBg = dark ? 'rgba(255,255,255,0.08)' : colors.surface;
  const iconColor = dark ? '#F6F1EA' : colors.textPrimary;
  const bioColor = dark ? '#E8C7CD' : colors.primary;

  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', marginBottom: spacing.xl }}>
        {Array.from({ length }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.dot,
              {
                borderColor: dark ? 'rgba(255,255,255,0.35)' : dotColor,
                backgroundColor: i < value.length ? dotColor : 'transparent',
                marginHorizontal: spacing.sm,
              },
            ]}
          />
        ))}
      </View>
      <View style={styles.grid}>
        {KEYS.map((key) => (
          <Pressable
            key={key}
            onPress={() => press(key)}
            disabled={disabled || (key === 'bio' && !onBiometric)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={key === 'back' ? 'Backspace' : key === 'bio' ? 'Use biometrics' : key}
            style={[
              styles.key,
              { backgroundColor: key === 'back' ? 'transparent' : keyBg, opacity: disabled ? 0.4 : 1 },
              !dark && key !== 'back' && shadows.card,
            ]}
          >
            {key === 'back' ? (
              <Ionicons name="backspace-outline" size={24} color={iconColor} />
            ) : key === 'bio' ? (
              onBiometric && <Ionicons name="finger-print-outline" size={26} color={bioColor} />
            ) : (
              <Text style={{ fontFamily: fonts.serif, fontSize: 28, color: iconColor }}>{key}</Text>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1.5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', width: KEY_SIZE * 3 + 32, justifyContent: 'center', gap: 16 },
  key: { width: KEY_SIZE, height: KEY_SIZE, borderRadius: KEY_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
});
