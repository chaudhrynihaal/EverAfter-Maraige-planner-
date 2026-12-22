import React, { useState } from 'react';
import { View, Text, Image } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';

interface AvatarProps {
  name: string;
  size?: number;
  color?: string;
  photoUri?: string | null;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// Five tint/text pairs, picked by a stable hash of the name so the same
// person always lands on the same pair across renders/screens.
const TINT_PAIRS: [string, string][] = [
  ['#F3E1DC', '#8A4A41'],
  ['#E6ECE2', '#4E5C47'],
  ['#F5E9D3', '#7A5A24'],
  ['#E8E2F0', '#5A4A78'],
  ['#DDE8EE', '#3B5A6E'],
];

function pairFor(name: string): [string, string] {
  return TINT_PAIRS[name.length % TINT_PAIRS.length];
}

export function Avatar({ name, size = 40, color, photoUri }: AvatarProps) {
  // A photo picked on the partner's phone syncs as a path to a file that
  // doesn't exist here — fall back to initials rather than an empty circle.
  const [failedUri, setFailedUri] = useState<string | null>(null);
  if (photoUri && photoUri !== failedUri) {
    return (
      <Image
        source={{ uri: photoUri }}
        onError={() => setFailedUri(photoUri)}
        style={{ width: size, height: size, borderRadius: size / 2 }}
      />
    );
  }

  const [bg, fg] = color ? [color, undefined] : pairFor(name);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AvatarInitials name={name} size={size} color={fg} />
    </View>
  );
}

function AvatarInitials({ name, size, color }: { name: string; size: number; color?: string }) {
  const { colors } = useTheme();
  return (
    <Text
      style={{ fontFamily: fonts.serif, color: color ?? colors.secondary, fontSize: size * 0.38 }}
      maxFontSizeMultiplier={1.3}
    >
      {initialsOf(name)}
    </Text>
  );
}
