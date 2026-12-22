import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { DateField } from '../../components/DateField';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { InlineNotice } from '../../components/InlineNotice';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useProfile } from '../../storage/repositories/useProfile';
import { OnboardingStackParamList } from '../../navigation/types';
import { daysBetween, todayISO } from '../../utils/date';
import { scheduleVendorReviewPrompt } from '../../services/notifications';

type Props = NativeStackScreenProps<OnboardingStackParamList, 'Dates'>;

export function DatesScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { profile, setProfile } = useProfile();
  const [engagementDate, setEngagementDate] = useState(profile.engagementDate);
  const [weddingDate, setWeddingDate] = useState(profile.weddingDate);

  const daysAway = weddingDate ? daysBetween(todayISO(), weddingDate) : null;
  const buckleUp = daysAway !== null && daysAway >= 0 && daysAway < 30;

  return (
    <Screen>
      <Header title="Your dates" subtitle="Step 2 of 3" onBack={() => navigation.goBack()} />

      <Card style={{ alignItems: 'center', paddingVertical: 30, marginTop: spacing.md, marginBottom: spacing.lg }}>
        <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>Until the big day</Text>
        <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.serif, fontSize: 84, lineHeight: 84, letterSpacing: -2.5, color: daysAway === null ? colors.textTertiary : colors.textPrimary, marginTop: 8, marginBottom: 2 }}>
          {daysAway === null ? '—' : Math.max(0, daysAway)}
        </Text>
        <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 18, color: colors.textSecondary }}>days</Text>
      </Card>

      <DateField label="Engagement date" value={engagementDate} onChange={setEngagementDate} />
      <DateField label="Wedding date" value={weddingDate} onChange={setWeddingDate} />

      {buckleUp && <InlineNotice tone="honey" message="Buckle up — your wedding is under 30 days away. We'll keep your dashboard focused on the essentials." />}

      <View style={{ marginTop: spacing.md }}>
        <Button
          label="Continue"
          disabled={!engagementDate || !weddingDate}
          onPress={() => {
            setProfile({ engagementDate, weddingDate });
            if (weddingDate) scheduleVendorReviewPrompt(weddingDate);
            navigation.navigate('OriginStory');
          }}
          fullWidth
        />
      </View>
    </Screen>
  );
}
