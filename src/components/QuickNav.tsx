import React from 'react';
import { ScrollView, View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';

export interface QuickNavItem {
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
  // Inverts the circle to ink (used for a toggled state, e.g. Select mode).
  active?: boolean;
}

// Horizontal row of 58px white circles with an icon and an 11px label —
// sits directly under a hub header.
export function QuickNav({ items }: { items: QuickNavItem[] }) {
  const { colors, spacing, shadows } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 18, paddingVertical: spacing.md, paddingRight: spacing.lg }}
      style={{ flexGrow: 0, marginHorizontal: -spacing.lg, paddingLeft: spacing.lg }}
    >
      {items.map((item) => (
        <Pressable key={item.label} onPress={item.onPress} accessibilityRole="button" accessibilityLabel={item.label} style={{ alignItems: 'center', gap: 8 }}>
          <View
            style={[
              {
                width: 58,
                height: 58,
                borderRadius: 29,
                backgroundColor: item.active ? colors.secondary : colors.surface,
                alignItems: 'center',
                justifyContent: 'center',
              },
              shadows.card,
            ]}
          >
            <Ionicons name={item.icon} size={22} color={item.active ? colors.background : colors.textPrimary} />
          </View>
          <Text style={{ fontSize: 11, color: '#5C524B' }}>{item.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}
