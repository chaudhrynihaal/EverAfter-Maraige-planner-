import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

interface InlineNoticeProps {
  message: string;
  tone?: 'rose' | 'honey' | 'sage';
  // Up to two actions; the last one is emphasised.
  actions?: { label: string; onPress: () => void; destructive?: boolean }[];
}

const TONES = {
  rose: { bg: '#F3E1DC', fg: '#8A4A41' },
  honey: { bg: '#F5E9D3', fg: '#7A5A24' },
  sage: { bg: '#E6ECE2', fg: '#4E5C47' },
};

// In-screen replacement for a native Alert: a tinted banner with the
// message and inline text actions (e.g. blocked-task notices, bulk-delete
// confirmation).
export function InlineNotice({ message, tone = 'rose', actions = [] }: InlineNoticeProps) {
  const { spacing } = useTheme();
  const t = TONES[tone];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: t.bg, borderRadius: 16, paddingVertical: 12, paddingHorizontal: spacing.md, marginBottom: spacing.sm + 4 }}>
      <Text style={{ flex: 1, fontSize: 13, lineHeight: 18, color: t.fg }}>{message}</Text>
      {actions.map((a) => (
        <Pressable key={a.label} onPress={a.onPress} hitSlop={8} accessibilityRole="button" accessibilityLabel={a.label}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 13, color: t.fg }}>{a.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
