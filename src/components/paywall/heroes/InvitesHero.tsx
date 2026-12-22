import React from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../theme/ThemeProvider';
import { fonts } from '../../../theme/tokens';

// A fan of locked template cards behind one unlocked front card.
export function InvitesHero() {
  const { colors, shadows } = useTheme();
  const lockedRotations = [-24, -12, 12, 24];
  const lockedOffsets = [-130, -66, 66, 130];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center' }}>
      {lockedRotations.map((rotate, i) => (
        <View
          key={rotate}
          style={[
            {
              position: 'absolute',
              bottom: -40,
              left: '50%',
              marginLeft: -55 + lockedOffsets[i],
              width: 110,
              height: 154,
              borderRadius: 8,
              backgroundColor: colors.fieldBackground,
              alignItems: 'center',
              justifyContent: 'center',
              transform: [{ rotate: `${rotate}deg` }],
            },
            shadows.card,
          ]}
        >
          <Ionicons name="lock-closed-outline" size={16} color={colors.textTertiary} />
        </View>
      ))}

      <LinearGradient
        colors={['#FBF6EE', '#EFE3D2']}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={[
          {
            position: 'absolute',
            bottom: -30,
            width: 116,
            height: 162,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: '#B08D57',
            margin: 8,
            alignItems: 'center',
            justifyContent: 'center',
          },
          shadows.hero,
        ]}
      >
        <Text style={{ fontFamily: fonts.script, fontSize: 24, color: '#2A211C' }}>Amelia & James</Text>
        <View style={{ width: 18, height: 1, backgroundColor: '#B08D57', marginVertical: 6 }} />
        <Text
          style={{
            fontFamily: fonts.serifRegular,
            fontSize: 7,
            letterSpacing: 0.8,
            textTransform: 'uppercase',
            color: '#6B5A3E',
          }}
        >
          Saturday · June 14
        </Text>
      </LinearGradient>
    </View>
  );
}
