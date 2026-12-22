import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';

// A fanned stack of blank cards rather than a lone icon — it reads as "your
// memories go here" instead of "something is missing".

interface MemoryEmptyStateProps {
  onCapture: () => void;
  onShowGuestQr?: () => void;
}

export function MemoryEmptyState({ onCapture, onShowGuestQr }: MemoryEmptyStateProps) {
  const { colors, shadows, isDark } = useTheme();

  return (
    <View style={{ alignItems: 'center', paddingTop: 40, paddingBottom: 24 }}>
      <View style={{ width: 200, height: 200, alignItems: 'center' }}>
        <View
          style={[
            { position: 'absolute', left: 20, top: 30, width: 110, height: 140, borderRadius: 20, backgroundColor: colors.surface, transform: [{ rotate: '-8deg' }] },
            shadows.card,
          ]}
        />
        <LinearGradient
          colors={isDark ? ['#3A2B27', '#5A3B36'] : ['#F3E1DC', '#E8C7CD']}
          style={[
            { position: 'absolute', left: 60, top: 18, width: 110, height: 140, borderRadius: 20, transform: [{ rotate: '5deg' }] },
            shadows.card,
          ]}
        />
        <View
          style={[
            {
              position: 'absolute',
              left: 44,
              top: 40,
              width: 110,
              height: 140,
              borderRadius: 20,
              backgroundColor: isDark ? '#F6F1EA' : '#2A211C',
              alignItems: 'center',
              justifyContent: 'center',
            },
            shadows.hero,
          ]}
        >
          <Ionicons name="camera-outline" size={34} color={isDark ? '#2A211C' : '#F6F1EA'} />
        </View>
      </View>

      <Text style={{ fontFamily: fonts.serifItalic, fontSize: 26, lineHeight: 32, color: colors.textPrimary, marginTop: 30, textAlign: 'center' }}>
        The little moments go here
      </Text>
      <Text style={{ fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.textSecondary, marginTop: 12, textAlign: 'center', paddingHorizontal: 32 }}>
        Tap the sparkle button anywhere in the app to capture whatever is happening — a photo, a clip, or just your voice.
      </Text>

      <Pressable
        onPress={onCapture}
        accessibilityRole="button"
        accessibilityLabel="Capture your first memory"
        style={[
          {
            height: 56,
            paddingHorizontal: 28,
            borderRadius: 999,
            backgroundColor: colors.secondary,
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 30,
          },
          shadows.fab,
        ]}
      >
        <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.background }}>Capture your first moment</Text>
      </Pressable>

      {!!onShowGuestQr && (
        <Pressable onPress={onShowGuestQr} hitSlop={8} accessibilityRole="button" accessibilityLabel="Let guests share moments" style={{ marginTop: 18 }}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary }}>Let guests share theirs too</Text>
        </Pressable>
      )}
    </View>
  );
}
