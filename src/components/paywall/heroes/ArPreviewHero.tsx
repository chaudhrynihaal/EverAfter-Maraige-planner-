import React from 'react';
import { Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../../theme/ThemeProvider';
import { fonts } from '../../../theme/tokens';

// A simplified "room" with a perspective floor grid and table/bar/dance-floor
// markers.
export function ArPreviewHero() {
  const { colors } = useTheme();

  const marker = (label: string, left: number, top: number, width: number, height: number, bg: string) => (
    <View
      style={{
        position: 'absolute',
        left,
        top,
        width,
        height,
        borderRadius: height / 2 < 20 ? 12 : height / 2,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000000',
        shadowOpacity: 0.3,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 4 },
        elevation: 3,
      }}
    >
      <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 0.8, color: '#FFFFFF' }}>{label}</Text>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient
        colors={['#5A4A3E', '#8A6A55', '#C9AE8E', '#B99C7C']}
        locations={[0, 0.45, 0.46, 1]}
        style={{ flex: 1 }}
      />
      <View
        style={{
          position: 'absolute',
          top: 60,
          left: 65,
          width: 230,
          height: 150,
          borderWidth: 1,
          borderColor: 'rgba(246,241,234,0.35)',
          transform: [{ perspective: 400 }, { rotateX: '55deg' }],
        }}
      />

      {marker('T1', 40, 92, 44, 44, 'rgba(185,105,94,0.85)')}
      {marker('T2', 100, 104, 44, 44, 'rgba(185,105,94,0.85)')}
      {marker('DANCE FLOOR', 172, 82, 110, 50, 'rgba(127,143,118,0.9)')}
      {marker('BAR', 218, 142, 70, 34, 'rgba(199,158,95,0.9)')}

      <View
        style={{
          position: 'absolute',
          top: 14,
          left: 14,
          height: 28,
          borderRadius: 14,
          paddingHorizontal: 10,
          backgroundColor: 'rgba(26,21,18,0.5)',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success }} />
        <Text style={{ fontFamily: fonts.sansMedium, fontSize: 11, color: '#F6F1EA' }}>Live preview</Text>
      </View>
    </View>
  );
}
