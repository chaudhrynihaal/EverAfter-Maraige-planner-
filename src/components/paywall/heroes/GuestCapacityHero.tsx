import React from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../../theme/ThemeProvider';
import { fonts } from '../../../theme/tokens';

// A grid of round/square "tables" fading into an infinity callout.
export function GuestCapacityHero() {
  const { colors, shadows } = useTheme();
  const cols = 6;
  const rows = 3;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, padding: 14 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {Array.from({ length: cols * rows }).map((_, i) => {
          const filled = i < 5;
          const square = i % 3 === 2;
          return (
            <View
              key={i}
              style={[
                {
                  width: 40,
                  height: 40,
                  borderRadius: square ? 10 : 20,
                  backgroundColor: filled ? '#2A211C' : colors.surface,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                shadows.card,
              ]}
            >
              <Text
                style={{
                  fontFamily: fonts.serif,
                  fontSize: 12,
                  color: filled ? '#F6F1EA' : colors.textSecondary,
                }}
              >
                {i + 1}
              </Text>
            </View>
          );
        })}
      </View>

      <LinearGradient
        colors={['rgba(246,241,234,0)', colors.background]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        locations={[0, 0.7]}
        style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: '55%' }}
      />

      <View style={{ position: 'absolute', right: 20, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'flex-end' }}>
        <Text
          style={{
            fontFamily: fonts.sansSemiBold,
            fontSize: 11,
            letterSpacing: 1.4,
            textTransform: 'uppercase',
            color: colors.textSecondary,
            marginBottom: 8,
          }}
        >
          Guests · Tables
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
          <Text style={{ fontFamily: fonts.serif, fontSize: 44, letterSpacing: -1, color: colors.textPrimary }}>75</Text>
          <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 22, color: colors.textSecondary }}> → ∞</Text>
        </View>
      </View>
    </View>
  );
}
