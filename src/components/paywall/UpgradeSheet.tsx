import React from 'react';
import { Modal, View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, springs } from '../../theme/tokens';

// Shared shell for the 6 upgrade sheets. Each sheet supplies its own hero,
// copy and price block; this owns the chrome that's identical everywhere —
// overlay, grabber-less close disc, accent word, headline, benefits list,
// CTA, restore and legal footer.

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface UpgradeSheetProps {
  visible: boolean;
  onClose: () => void;
  hero: React.ReactNode;
  accent: string;
  headline: string;
  sub?: string;
  benefits: string[];
  priceBlock: React.ReactNode;
  ctaLabel: string;
  onPressCta: () => void;
  legal: string;
  onRestore?: () => void;
}

export function UpgradeSheet({
  visible,
  onClose,
  hero,
  accent,
  headline,
  sub,
  benefits,
  priceBlock,
  ctaLabel,
  onPressCta,
  legal,
  onRestore,
}: UpgradeSheetProps) {
  const { colors, radii, spacing, isDark } = useTheme();
  const scale = useSharedValue(1);
  const ctaStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handleCta = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPressCta();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} onPress={onClose} accessibilityLabel="Close" />
      <View style={styles.avoider} pointerEvents="box-none">
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: radii.sheet,
              borderTopRightRadius: radii.sheet,
              paddingTop: 12,
              paddingHorizontal: spacing.lg,
              paddingBottom: 34,
              ...(isDark
                ? { shadowColor: '#000000', shadowOpacity: 0.5, shadowRadius: 30, shadowOffset: { width: 0, height: -6 } }
                : { shadowColor: '#2A211C', shadowOpacity: 0.25, shadowRadius: 50, shadowOffset: { width: 0, height: -20 } }),
            },
          ]}
        >
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
            hitSlop={10}
            style={[styles.closeDisc, { backgroundColor: colors.background }]}
          >
            <Ionicons name="close" size={14} color={colors.textPrimary} />
          </Pressable>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: spacing.sm }}>
            <View style={{ marginTop: 22, borderRadius: radii.xl, overflow: 'hidden', height: 200 }}>{hero}</View>

            <Text style={{ fontFamily: fonts.script, fontSize: 40, lineHeight: 40, color: colors.primary, marginTop: 22 }}>
              {accent}
            </Text>
            <Text
              style={{
                fontFamily: fonts.serif,
                fontSize: 30,
                lineHeight: 34,
                letterSpacing: -0.3,
                color: colors.textPrimary,
                marginTop: 4,
              }}
            >
              {headline}
            </Text>
            {sub ? (
              <Text style={{ fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.textSecondary, marginTop: 8 }}>
                {sub}
              </Text>
            ) : null}

            <View style={{ gap: 12, marginTop: 18 }}>
              {benefits.map((benefit) => (
                <View key={benefit} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: 11,
                      backgroundColor: colors.successLight,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="checkmark" size={11} color={isDark ? '#A7B8A0' : '#4E5C47'} />
                  </View>
                  <Text style={{ flex: 1, fontFamily: fonts.sans, fontSize: 15, lineHeight: 20, color: colors.textPrimary }}>
                    {benefit}
                  </Text>
                </View>
              ))}
            </View>

            <View style={{ marginTop: 20 }}>{priceBlock}</View>

            <AnimatedPressable
              onPress={handleCta}
              onPressIn={() => (scale.value = withSpring(0.96, springs.default))}
              onPressOut={() => (scale.value = withSpring(1, springs.default))}
              accessibilityRole="button"
              accessibilityLabel={ctaLabel}
              style={[
                ctaStyle,
                {
                  height: 56,
                  borderRadius: radii.pill,
                  backgroundColor: colors.primary,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 18,
                  shadowColor: colors.primary,
                  shadowOpacity: isDark ? 0.3 : 0.35,
                  shadowRadius: 30,
                  shadowOffset: { width: 0, height: 14 },
                  elevation: 6,
                },
              ]}
            >
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: isDark ? '#1A1512' : '#F6F1EA' }}>{ctaLabel}</Text>
            </AnimatedPressable>

            {onRestore ? (
              <Pressable onPress={onRestore} hitSlop={10} style={{ marginTop: 14 }}>
                <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary, textAlign: 'center' }}>
                  Restore purchase
                </Text>
              </Pressable>
            ) : null}

            <Text
              style={{
                fontFamily: fonts.sans,
                fontSize: 11,
                lineHeight: 15,
                color: colors.textTertiary,
                textAlign: 'center',
                marginTop: 12,
              }}
            >
              {legal}
            </Text>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  avoider: { flex: 1, justifyContent: 'flex-end' },
  sheet: { width: '100%' },
  closeDisc: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
});
