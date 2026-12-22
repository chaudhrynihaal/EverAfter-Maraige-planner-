import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

interface ListRowProps {
  title: string;
  subtitle?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  // Optional trailing ink pill (e.g. "Mark paid") — replaces the ad hoc
  // Pressable+Text link pattern several screens used to hand-roll.
  action?: string;
  onAction?: () => void;
  last?: boolean;
}

export function ListRow({ title, subtitle, left, right, onPress, onLongPress, action, onAction, last }: ListRowProps) {
  const { colors, spacing, radii, shadows } = useTheme();
  const Container = onPress || onLongPress ? Pressable : View;

  return (
    <Container
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={title}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={[
        styles.row,
        {
          backgroundColor: colors.surface,
          borderRadius: radii.md - 2,
          paddingVertical: spacing.sm + 2,
          paddingHorizontal: spacing.md,
          marginBottom: last ? 0 : spacing.sm,
        },
        shadows.card,
      ]}
    >
      {left && <View style={{ marginRight: spacing.md }}>{left}</View>}
      <View style={styles.middle}>
        <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.textPrimary }} numberOfLines={1}>
          {title}
        </Text>
        {!!subtitle && (
          <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      {!!action && (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={action}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{
            height: 32,
            paddingHorizontal: spacing.md,
            borderRadius: radii.pill,
            backgroundColor: colors.secondary,
            alignItems: 'center',
            justifyContent: 'center',
            marginLeft: spacing.sm,
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: '500', color: colors.background }}>{action}</Text>
        </Pressable>
      )}
      {right && <View style={{ marginLeft: spacing.md }}>{right}</View>}
    </Container>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  middle: { flex: 1 },
});
