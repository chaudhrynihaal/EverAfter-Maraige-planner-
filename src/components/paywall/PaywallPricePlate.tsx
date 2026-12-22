import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';

// The one-time-purchase price block used by Guest Photos, Montage,
// AR Preview and Invites.
interface PaywallPricePlateProps {
  label: string;
  sub?: string;
  price: string;
}

export function PaywallPricePlate({ label, sub, price }: PaywallPricePlateProps) {
  const { colors, radii } = useTheme();

  return (
    <View
      style={{
        borderRadius: radii.lg,
        backgroundColor: colors.background,
        paddingVertical: 16,
        paddingHorizontal: 16,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
      }}
    >
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontFamily: fonts.sansSemiBold,
            fontSize: 11,
            lineHeight: 15,
            letterSpacing: 1.4,
            textTransform: 'uppercase',
            color: colors.textSecondary,
          }}
        >
          {label}
        </Text>
        {sub ? (
          <Text style={{ fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.textPrimary, marginTop: 4 }}>{sub}</Text>
        ) : null}
      </View>
      <Text style={{ fontFamily: fonts.serif, fontSize: 32, color: colors.textPrimary }}>{price}</Text>
    </View>
  );
}
