import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { MemoryMood } from '../../storage/types';

export const MOOD_OPTIONS: { mood: MemoryMood; emoji: string; label: string }[] = [
  { mood: 'funny', emoji: '😂', label: 'Funny' },
  { mood: 'emotional', emoji: '😭', label: 'Emotional' },
  { mood: 'chaos', emoji: '😤', label: 'Chaos' },
  { mood: 'sweet', emoji: '🥰', label: 'Sweet' },
  { mood: 'surprising', emoji: '😮', label: 'Surprising' },
];

// Mood drives the timeline's colour accents and weighs into AI curation, so
// the tints live here next to the emoji rather than being re-derived.
export const MOOD_ACCENT: Record<MemoryMood, string> = {
  funny: '#C79E5F',
  emotional: '#5E8AA8',
  chaos: '#B9695E',
  sweet: '#D08C7A',
  surprising: '#8C7AA8',
};

export function moodMeta(mood: MemoryMood | null) {
  if (!mood) return null;
  return MOOD_OPTIONS.find((m) => m.mood === mood) ?? null;
}

interface MoodChipsProps {
  value: MemoryMood | null;
  onChange: (mood: MemoryMood | null) => void;
}

// Single-select, and tapping the selected chip clears it — the whole tag is
// skippable, so there has to be a way back to "no mood" without leaving.
export function MoodChips({ value, onChange }: MoodChipsProps) {
  const { colors, spacing, shadows } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: spacing.sm, paddingVertical: 2, paddingRight: spacing.lg }}
    >
      {MOOD_OPTIONS.map((option) => {
        const selected = value === option.mood;
        return (
          <Pressable
            key={option.mood}
            onPress={() => onChange(selected ? null : option.mood)}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            style={[
              {
                height: 40,
                paddingHorizontal: 14,
                borderRadius: 999,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 7,
                backgroundColor: selected ? colors.secondary : colors.fieldBackground,
              },
              shadows.card,
            ]}
          >
            <Text style={{ fontSize: 15 }}>{option.emoji}</Text>
            <Text
              style={{
                fontFamily: fonts.sansMedium,
                fontSize: 13,
                color: selected ? colors.background : colors.textPrimary,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

interface MoodDotProps {
  mood: MemoryMood | null;
  size?: number;
}

export function MoodDot({ mood, size = 8 }: MoodDotProps) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: mood ? MOOD_ACCENT[mood] : colors.divider,
      }}
    />
  );
}
