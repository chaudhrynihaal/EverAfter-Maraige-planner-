import React from 'react';
import { Text, Share } from 'react-native';
import { Card } from '../Card';
import { Button } from '../Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';

// The code itself plus Share — shown right after claiming a wedding
// (LinkWeddingScreen) and whenever a fresh code is made from Settings.
export function InviteCodeCard({ code }: { code: string }) {
  const { colors, spacing } = useTheme();
  return (
    <>
      <Text style={{ fontSize: 13.5, color: colors.textSecondary, marginTop: 8, lineHeight: 20 }}>
        They install The Wedding Journal, create their own account, and enter this code. It works once, and expires in three
        days.
      </Text>
      <Card style={{ alignItems: 'center', marginTop: spacing.lg, paddingVertical: spacing.xl }}>
        <Text selectable style={{ fontFamily: fonts.serif, fontSize: 40, letterSpacing: 4, color: colors.textPrimary }}>
          {code}
        </Text>
      </Card>
      <Button
        label="Share code"
        onPress={() => Share.share({ message: `Join our wedding plan on The Wedding Journal with this code: ${code}` })}
        fullWidth
        style={{ marginTop: spacing.lg }}
      />
    </>
  );
}
