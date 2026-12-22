import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from './Avatar';
import { RsvpDot } from './RsvpDot';
import { Guest } from '../storage/types';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

// A 2-column grid card (the screen owns the grid and sets each card's
// width): avatar with RSVP dot, name, one line of meta. Select mode adds a
// check circle top-right and a 2px ink outline when selected.
export function GuestRow({
  guest,
  onPress,
  onLongPress,
  selectable,
  selected,
}: {
  guest: Guest;
  onPress: () => void;
  onLongPress?: () => void;
  last?: boolean;
  selectable?: boolean;
  selected?: boolean;
}) {
  const { colors, spacing, shadows } = useTheme();
  const meta = [guest.mealChoice, guest.hasPlusOne ? `+1${guest.plusOneName ? ` ${guest.plusOneName}` : ''}` : null].filter(Boolean).join(' · ') || guest.rsvpStatus;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={guest.fullName}
      accessibilityState={selectable ? { selected: !!selected } : undefined}
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: 20,
          paddingTop: spacing.md + 2,
          paddingHorizontal: spacing.md,
          paddingBottom: spacing.md,
          alignItems: 'center',
          gap: 10,
          borderWidth: 2,
          borderColor: selectable && selected ? colors.secondary : 'transparent',
        },
        shadows.card,
      ]}
    >
      {selectable && (
        <View
          style={{
            position: 'absolute',
            top: 12,
            right: 12,
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: selected ? colors.secondary : colors.surface,
            borderWidth: selected ? 0 : 1.5,
            borderColor: colors.disabled,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {selected && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
        </View>
      )}
      <View>
        <Avatar name={guest.fullName} size={56} />
        <View style={{ position: 'absolute', right: 1, bottom: 1, borderRadius: 9, backgroundColor: colors.surface, padding: 2.5 }}>
          <RsvpDot status={guest.rsvpStatus} size={12} />
        </View>
      </View>
      <View style={{ width: '100%', alignItems: 'center' }}>
        <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.textPrimary }} numberOfLines={1}>
          {guest.fullName}
        </Text>
        <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 11, color: colors.textSecondary, marginTop: 3 }} numberOfLines={1}>
          {meta}
        </Text>
      </View>
    </Pressable>
  );
}
