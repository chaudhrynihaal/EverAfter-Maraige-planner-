import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';

// One of a pair of selectable plan/tier cards (Ask Vera's Monthly/Annual,
// Guest capacity's Free/Unlimited).
interface PaywallPriceCardProps {
  eyebrow: string;
  price: string;
  priceSize?: number;
  suffix?: string;
  // Puts suffix on its own line below the price instead of inline beside
  // it — needed once either string is long enough that inline wrapping
  // crowds them together (e.g. "Up to 75" + "guests · 9 tables").
  stackSuffix?: boolean;
  badge?: string;
  selected: boolean;
  onPress: () => void;
}

export function PaywallPriceCard({
  eyebrow,
  price,
  priceSize = 26,
  suffix,
  stackSuffix,
  badge,
  selected,
  onPress,
}: PaywallPriceCardProps) {
  const { colors, radii, isDark } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${eyebrow}, ${price}${suffix ? ` ${suffix}` : ''}`}
      style={{
        flex: 1,
        borderRadius: radii.lg,
        backgroundColor: colors.background,
        paddingVertical: 16,
        paddingHorizontal: 14,
        borderWidth: selected ? 2 : 0,
        borderColor: selected ? colors.primary : 'transparent',
      }}
    >
      {badge ? (
        <View
          style={{
            position: 'absolute',
            top: -10,
            right: 14,
            height: 20,
            borderRadius: 999,
            paddingHorizontal: 8,
            backgroundColor: colors.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              fontFamily: fonts.sansSemiBold,
              fontSize: 10,
              letterSpacing: 0.8,
              textTransform: 'uppercase',
              color: isDark ? '#1A1512' : '#F6F1EA',
            }}
          >
            {badge}
          </Text>
        </View>
      ) : null}
      <Text
        style={{
          fontFamily: fonts.sansSemiBold,
          fontSize: 11,
          lineHeight: 11,
          letterSpacing: 1.4,
          textTransform: 'uppercase',
          color: selected ? colors.primary : colors.textSecondary,
        }}
      >
        {eyebrow}
      </Text>
      <View style={stackSuffix ? { marginTop: 8 } : { flexDirection: 'row', alignItems: 'baseline', marginTop: 8 }}>
        <Text style={{ fontFamily: fonts.serif, fontSize: priceSize, color: colors.textPrimary }}>{price}</Text>
        {suffix ? (
          <Text
            style={{
              fontFamily: fonts.serifRegularItalic,
              fontSize: 14,
              color: colors.textSecondary,
              marginLeft: stackSuffix ? 0 : 4,
              marginTop: stackSuffix ? 2 : 0,
            }}
          >
            {suffix}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
