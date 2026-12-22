import React from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';

interface StarRatingProps {
  value: number;
  max?: number;
  onChange?: (value: number) => void;
  size?: number;
}

export function StarRating({ value, max = 5, onChange, size = 22 }: StarRatingProps) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row' }}>
      {Array.from({ length: max }).map((_, i) => {
        const filled = i < value;
        const star = (
          <Ionicons
            key={i}
            name={filled ? 'star' : 'star-outline'}
            size={size}
            color={filled ? colors.warning : colors.disabled}
            style={{ marginRight: 6 }}
          />
        );
        return onChange ? (
          <Pressable
            key={i}
            onPress={() => onChange(i + 1)}
            hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
            accessibilityRole="button"
            accessibilityLabel={`Rate ${i + 1} of ${max}`}
          >
            {star}
          </Pressable>
        ) : (
          star
        );
      })}
    </View>
  );
}
