import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';

interface HeaderProps {
  title: string;
  onBack?: () => void;
  subtitle?: string;
  // Preferred way to render the right-side pill (matches the design's
  // 36px white text pill, destructive actions colored primary/clay-rose).
  rightLabel?: string;
  onRightPress?: () => void;
  rightDanger?: boolean;
  // Escape hatch for bespoke right-side content (e.g. ArPreviewScreen's
  // camera-overlay controls) that isn't a simple text pill.
  right?: React.ReactNode;
  // Overrides the icon/title color — for screens like ArPreviewScreen where
  // the Header floats over a live camera feed instead of the app's normal
  // themed background, so colors.textPrimary (dark in light mode) can end
  // up invisible against the video behind it.
  tintColor?: string;
}

export function Header({ title, onBack, subtitle, rightLabel, onRightPress, rightDanger, right, tintColor }: HeaderProps) {
  const { colors, typography, spacing, radii, shadows } = useTheme();
  const color = tintColor ?? colors.textPrimary;

  return (
    <View style={[styles.row, { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xs }]}>
      <View style={styles.side}>
        {onBack && (
          <Pressable
            onPress={onBack}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={[
              styles.backButton,
              { borderRadius: 22, backgroundColor: tintColor ? 'transparent' : colors.surface },
              !tintColor && shadows.card,
            ]}
          >
            <Ionicons name="chevron-back" size={22} color={color} />
          </Pressable>
        )}
      </View>
      <View style={styles.middle}>
        <Text maxFontSizeMultiplier={1.3} style={[typography.h3, { color }]} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text maxFontSizeMultiplier={1.3} style={[typography.meta, { color: tintColor ?? colors.textSecondary, marginTop: 2 }]} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      <View style={[styles.side, { alignItems: 'flex-end' }]}>
        {rightLabel ? (
          <Pressable
            onPress={onRightPress}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityRole="button"
            accessibilityLabel={rightLabel}
            style={[
              styles.rightPill,
              { height: 36, borderRadius: radii.pill, paddingHorizontal: spacing.md, backgroundColor: colors.surface },
              shadows.card,
            ]}
          >
            <Text style={{ fontSize: 13, fontWeight: '500', color: rightDanger ? colors.primary : colors.textPrimary }}>{rightLabel}</Text>
          </Pressable>
        ) : (
          right
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  side: { minWidth: 44, alignItems: 'flex-start', justifyContent: 'center' },
  middle: { flex: 1, paddingHorizontal: 4 },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  rightPill: { alignItems: 'center', justifyContent: 'center', alignSelf: 'flex-end' },
});
