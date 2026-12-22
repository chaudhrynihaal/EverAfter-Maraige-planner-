import React from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

interface EmptyStateProps {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  title: string;
  subtitle?: string;
  // Shows a 52px tinted circle behind the icon (matches the "settled up" /
  // completion-style empty states in the design).
  iconCircle?: boolean;
}

export function EmptyState({ icon = 'heart-outline', title, subtitle, iconCircle }: EmptyStateProps) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: spacing.xxl, paddingHorizontal: spacing.lg }}>
      {iconCircle ? (
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: colors.successLight,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={icon} size={22} color={colors.success} />
        </View>
      ) : (
        <Ionicons name={icon} size={40} color={colors.primaryLight} />
      )}
      <Text
        maxFontSizeMultiplier={1.3}
        style={{
          fontFamily: fonts.serifItalic,
          fontSize: 22,
          lineHeight: 26,
          color: colors.textPrimary,
          marginTop: spacing.md,
          textAlign: 'center',
        }}
      >
        {title}
      </Text>
      {!!subtitle && (
        <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 13, color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' }}>
          {subtitle}
        </Text>
      )}
    </View>
  );
}
