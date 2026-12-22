import React from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../theme/ThemeProvider';
import { fonts } from '../../../theme/tokens';

const THUMB_GRADIENTS: [string, string][] = [
  ['#B9695E', '#D08C7A'],
  ['#C79E5F', '#D6B87E'],
  ['#7F8F76', '#A3B29A'],
  ['#6F8FA6', '#9AB4C4'],
];

// 4-col thumbnail grid with a couple of "play" thumbs, fading out on the
// last row, plus the "+N more" pill.
export function GuestPhotosHero() {
  const { colors, shadows } = useTheme();
  const rows = 3;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: 14 }}>
      <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {Array.from({ length: rows * 4 }).map((_, i) => {
          const row = Math.floor(i / 4);
          const rowOpacity = row === 2 ? [0.5, 0.4, 0.3, 0.2][i % 4] : 1;
          const [a, b] = THUMB_GRADIENTS[i % THUMB_GRADIENTS.length];
          const showPlay = i === 1 || i === 5;
          return (
            <LinearGradient
              key={i}
              colors={[a, b]}
              style={{
                width: '22%',
                aspectRatio: 1,
                borderRadius: 12,
                opacity: rowOpacity,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {showPlay ? (
                <View
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: 'rgba(26,21,18,0.6)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="play" size={8} color="#F6F1EA" />
                </View>
              ) : null}
            </LinearGradient>
          );
        })}
      </View>

      <LinearGradient
        colors={['rgba(246,241,234,0)', colors.background]}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 90 }}
      />

      <View
        style={[
          {
            position: 'absolute',
            bottom: 18,
            alignSelf: 'center',
            height: 36,
            borderRadius: 18,
            paddingHorizontal: 16,
            backgroundColor: colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
          },
          shadows.card,
        ]}
      >
        <Text style={{ fontFamily: fonts.serif, fontSize: 17, color: colors.textPrimary }}>+47 more from your guests</Text>
      </View>
    </View>
  );
}
