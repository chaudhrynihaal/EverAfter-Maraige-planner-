import React from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../../theme/ThemeProvider';
import { fonts } from '../../../theme/tokens';

// Two chat bubbles + sparkle glyphs.
export function AskVeraHero() {
  const { colors, isDark, shadows } = useTheme();

  return (
    <LinearGradient
      colors={isDark ? ['#3A2B27', '#1A1512'] : ['#F3E1DC', '#F6F1EA']}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      style={{ flex: 1 }}
    >
      <Text style={{ position: 'absolute', right: 22, top: 26, fontSize: 26, color: colors.primary }}>✦</Text>
      <Text style={{ position: 'absolute', right: 52, top: 56, fontSize: 14, color: colors.primary, opacity: 0.7 }}>✦</Text>
      <Text style={{ position: 'absolute', left: 34, bottom: 22, fontSize: 18, color: colors.primary, opacity: 0.6 }}>✦</Text>

      <View
        style={[
          {
            position: 'absolute',
            left: 26,
            top: 38,
            width: 190,
            backgroundColor: colors.surface,
            borderRadius: 18,
            borderBottomLeftRadius: 5,
            padding: 12,
          },
          shadows.card,
        ]}
      >
        <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 15, lineHeight: 20, color: colors.textPrimary }}>
          Should we do a first look?
        </Text>
      </View>

      <View
        style={[
          {
            position: 'absolute',
            right: 26,
            top: 104,
            width: 210,
            backgroundColor: '#1A1512',
            borderRadius: 18,
            borderBottomRightRadius: 5,
            padding: 12,
          },
          shadows.card,
        ]}
      >
        <Text style={{ fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: '#F6F1EA' }}>
          Only if you want quiet, unscripted photos before the ceremony — here's how couples usually decide...
        </Text>
      </View>
    </LinearGradient>
  );
}
