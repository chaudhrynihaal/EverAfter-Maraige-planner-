import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Avatar } from './Avatar';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

interface HubHeaderProps {
  // Small line above the title (couple's names, or a greeting).
  eyebrow: string;
  title: string;
  avatarName: string;
  avatarUri?: string | null;
  // Tapping the avatar opens Settings — passing this makes it a button.
  onAvatarPress?: () => void;
  rightLabel?: string;
  onRightPress?: () => void;
  // Render the right label as a plain primary-colored link instead of a pill.
  rightAsLink?: boolean;
}

// Tab-root header used by Dashboard, Planning, Budget, Guests and More:
// 48px avatar, eyebrow + Cormorant title, optional right action.
export function HubHeader({ eyebrow, title, avatarName, avatarUri, onAvatarPress, rightLabel, onRightPress, rightAsLink }: HubHeaderProps) {
  const { colors, spacing, shadows } = useTheme();
  const avatar = (
    <View style={[{ borderRadius: 24 }, shadows.card]}>
      <Avatar name={avatarName} photoUri={avatarUri} size={48} />
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingTop: spacing.sm, paddingBottom: spacing.xs }}>
      {onAvatarPress ? (
        <Pressable onPress={onAvatarPress} accessibilityRole="button" accessibilityLabel="Open settings" hitSlop={4}>
          {avatar}
        </Pressable>
      ) : (
        avatar
      )}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={{ fontSize: 13, color: colors.textSecondary }} numberOfLines={1}>
          {eyebrow}
        </Text>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, lineHeight: 27, color: colors.textPrimary }} numberOfLines={1}>
          {title}
        </Text>
      </View>
      {!!rightLabel &&
        (rightAsLink ? (
          <Pressable onPress={onRightPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={rightLabel}>
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary }}>{rightLabel}</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={onRightPress}
            accessibilityRole="button"
            accessibilityLabel={rightLabel}
            style={[{ height: 36, paddingHorizontal: spacing.md, borderRadius: 999, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, shadows.card]}
          >
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.textPrimary }}>{rightLabel}</Text>
          </Pressable>
        ))}
    </View>
  );
}
