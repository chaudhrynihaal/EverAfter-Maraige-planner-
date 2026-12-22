import React, { useEffect } from 'react';
import { View, Text } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { Memory } from '../../storage/types';

// Backup status is deliberately quiet: it's reassurance, not an alarm. Even
// the failure case uses the same muted colour as the rest — a memory that
// hasn't uploaded is still safe on the device, so painting it red would be
// lying about the stakes.

interface MemoryStatusProps {
  memory: Memory;
  // On media tiles the text sits over a photo, so it needs a light colour
  // rather than the muted ink used on cards.
  onMedia?: boolean;
}

export function MemoryStatus({ memory, onMedia }: MemoryStatusProps) {
  const { colors } = useTheme();
  const quiet = onMedia ? 'rgba(246,241,234,0.85)' : colors.textTertiary;

  if (memory.source === 'guest') {
    if (memory.moderationStatus === 'pending') return <ReviewPill />;
    return null;
  }

  if (memory.syncStatus === 'uploading') {
    return (
      <Row>
        <PulsingDot color={quiet} />
        <StatusText color={quiet}>Backing up</StatusText>
      </Row>
    );
  }

  if (memory.syncStatus === 'pending') {
    return (
      <Row>
        <HollowDot color={quiet} />
        <StatusText color={quiet}>Waiting to back up</StatusText>
      </Row>
    );
  }

  if (memory.syncStatus === 'failed') {
    return (
      <Row>
        <HollowDot color={quiet} />
        <StatusText color={quiet}>Not backed up</StatusText>
      </Row>
    );
  }

  return (
    <Row>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success }} />
      <StatusText color={quiet}>Backed up</StatusText>
    </Row>
  );
}

export function ReviewPill() {
  const { colors, isDark } = useTheme();
  return (
    <View
      style={{
        height: 24,
        paddingHorizontal: 10,
        borderRadius: 12,
        backgroundColor: colors.primaryLight,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
      }}
    >
      <Ionicons name="person" size={10} color={isDark ? colors.primary : '#8A4A41'} />
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 11, color: isDark ? colors.primary : '#8A4A41' }}>
        Guest · review
      </Text>
    </View>
  );
}

function Row({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>{children}</View>;
}

function StatusText({ children, color }: { children: React.ReactNode; color: string }) {
  return <Text style={{ fontFamily: fonts.sans, fontSize: 11, color }}>{children}</Text>;
}

function HollowDot({ color }: { color: string }) {
  return <View style={{ width: 6, height: 6, borderRadius: 3, borderWidth: 1.5, borderColor: color }} />;
}

function PulsingDot({ color }: { color: string }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(withTiming(0.25, { duration: 700, easing: Easing.inOut(Easing.quad) }), -1, true);
  }, []);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }, style]} />;
}
