import React from 'react';
import { View, Text, Animated } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeProvider';

interface SwipeableRowProps {
  children: React.ReactNode;
  onDelete: () => void;
}

export function SwipeableRow({ children, onDelete }: SwipeableRowProps) {
  const { colors, spacing } = useTheme();

  const renderRightActions = (progress: Animated.AnimatedInterpolation<number>) => {
    const scale = progress.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
    return (
      <View style={{ backgroundColor: colors.error, justifyContent: 'center', alignItems: 'flex-end', paddingRight: spacing.lg }}>
        <Animated.View style={{ transform: [{ scale }], alignItems: 'center' }}>
          <Ionicons name="trash-outline" size={22} color="#FFFFFF" />
          <Text style={{ color: '#FFFFFF', fontSize: 11, marginTop: 2 }}>Delete</Text>
        </Animated.View>
      </View>
    );
  };

  return (
    <Swipeable
      renderRightActions={renderRightActions}
      onSwipeableWillOpen={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)}
      onSwipeableOpen={onDelete}
      overshootRight={false}
    >
      {children}
    </Swipeable>
  );
}
