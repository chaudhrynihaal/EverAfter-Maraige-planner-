import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';

interface HallBackgroundProps {
  width: number;
  height: number;
}

const GRID_SIZE = 60;

export function HallBackground({ width, height }: HallBackgroundProps) {
  const { colors } = useTheme();
  const verticalLines = Math.floor(width / GRID_SIZE);
  const horizontalLines = Math.floor(height / GRID_SIZE);

  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        width,
        height,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.divider,
        borderRadius: 16,
        overflow: 'hidden',
      }}
      pointerEvents="none"
    >
      {Array.from({ length: verticalLines }).map((_, i) => (
        <View key={`v-${i}`} style={[styles.vLine, { left: (i + 1) * GRID_SIZE, backgroundColor: colors.divider }]} />
      ))}
      {Array.from({ length: horizontalLines }).map((_, i) => (
        <View key={`h-${i}`} style={[styles.hLine, { top: (i + 1) * GRID_SIZE, backgroundColor: colors.divider }]} />
      ))}

      <View style={{ position: 'absolute', bottom: 0, left: width / 2 - 60, width: 120, height: 4, borderRadius: 2, backgroundColor: colors.secondary }} />
      <Text style={{ position: 'absolute', bottom: 10, left: width / 2 - 40, width: 80, textAlign: 'center', fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.textSecondary }}>
        Entrance
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  vLine: { position: 'absolute', top: 0, bottom: 0, width: 1 },
  hLine: { position: 'absolute', left: 0, right: 0, height: 1 },
});
