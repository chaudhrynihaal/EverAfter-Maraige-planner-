import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

interface ChipProps {
  label: string;
  color?: string;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  // When true and `color` is given, renders `color` as a small leading dot
  // on an otherwise plain white/ink chip instead of tinting the whole
  // background — matches the design's meal/category-dot chip style (e.g.
  // Guest Detail's meal choice row). Omit for the existing tinted-background
  // look (element palettes, category filters) that several out-of-scope
  // screens still rely on.
  dot?: boolean;
  // Inside a white bottom sheet the unselected pill is ivory instead of
  // white so it still reads against the sheet.
  sheet?: boolean;
}

export function Chip({ label, color, selected, onPress, onLongPress, dot, sheet }: ChipProps) {
  const { colors, radii, spacing } = useTheme();
  const tint = color ?? colors.primary;
  const Container = onPress || onLongPress ? Pressable : View;
  // Tinting the whole pill only makes sense when a color was actually
  // given to tint with — an uncolored chip (most category-less filter/
  // choice chips, e.g. meal options) always gets the plain ink/white look.
  const plain = dot || !color;
  const restBg = sheet ? colors.background : colors.surface;

  const backgroundColor = plain ? (selected ? colors.secondary : restBg) : selected ? tint : tint + '1F';
  const textColor = plain ? (selected ? colors.background : colors.textPrimary) : selected ? '#FFFFFF' : tint;

  return (
    <Container
      onPress={onPress}
      onLongPress={onLongPress}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole={onPress ? 'button' : undefined}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        height: 36,
        borderRadius: radii.pill,
        paddingHorizontal: spacing.md,
        backgroundColor,
        marginRight: spacing.sm,
        marginBottom: spacing.sm,
      }}
    >
      {dot && color && <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: color, marginRight: spacing.xs }} />}
      <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: textColor }}>
        {label}
      </Text>
    </Container>
  );
}
