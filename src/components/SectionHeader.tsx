import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

interface SectionHeaderProps {
  label: string;
  // Plain right-aligned meta text ("sorted by due date").
  meta?: string;
  // Right-aligned action link ("See all", "+ Add quote").
  action?: string;
  onAction?: () => void;
}

export function SectionHeader({ label, meta, action, onAction }: SectionHeaderProps) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingTop: spacing.lg, paddingBottom: spacing.sm + 4 }}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, flex: 1 }} numberOfLines={1}>
        {label}
      </Text>
      {!!action && (
        <Pressable onPress={onAction} hitSlop={8} accessibilityRole="button" accessibilityLabel={action}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary }}>{action}</Text>
        </Pressable>
      )}
      {!!meta && !action && <Text style={{ fontSize: 12, color: colors.textSecondary }}>{meta}</Text>}
    </View>
  );
}
