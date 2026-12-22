import React from 'react';
import { View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../theme/ThemeProvider';

// Three fanned photo cards with filmstrip sprockets and a centred play disc.
export function MontageHero() {
  const { colors, shadows } = useTheme();

  const card = (rotate: string, offsetX: number, offsetY: number, colorsPair: [string, string], z: number) => (
    <LinearGradient
      colors={colorsPair}
      style={[
        {
          position: 'absolute',
          width: 150,
          height: 200,
          borderRadius: 16,
          left: '50%',
          marginLeft: -75 + offsetX,
          top: 0 + offsetY,
          transform: [{ rotate }],
          zIndex: z,
        },
        shadows.card,
      ]}
    />
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
      {card('-10deg', -70, 0, ['#8F7BA3', '#B8A8C8'], 1)}
      {card('10deg', 70, 0, ['#6F8FA6', '#9AB4C4'], 1)}
      {card('0deg', 0, 10, ['#B9695E', '#D08C7A'], 2)}

      {Array.from({ length: 12 }).map((_, i) => (
        <View
          key={`top-${i}`}
          style={{
            position: 'absolute',
            top: 18,
            left: 16 + i * ((358 - 32) / 11),
            width: 10,
            height: 14,
            borderRadius: 3,
            backgroundColor: 'rgba(26,21,18,0.25)',
            zIndex: 3,
          }}
        />
      ))}
      {Array.from({ length: 12 }).map((_, i) => (
        <View
          key={`bottom-${i}`}
          style={{
            position: 'absolute',
            bottom: 18,
            left: 16 + i * ((358 - 32) / 11),
            width: 10,
            height: 14,
            borderRadius: 3,
            backgroundColor: 'rgba(26,21,18,0.25)',
            zIndex: 3,
          }}
        />
      ))}

      <View
        style={[
          {
            width: 60,
            height: 60,
            borderRadius: 30,
            backgroundColor: colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 4,
          },
          shadows.fab,
        ]}
      >
        <Ionicons name="play" size={22} color={colors.primary} />
      </View>
    </View>
  );
}
