import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { ListRow } from '../../components/ListRow';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useGuests } from '../../storage/repositories/useGuests';
import { useNameChange } from '../../storage/repositories/useNameChange';
import { useVendors } from '../../storage/repositories/useVendors';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'PostWedding'>;

export function PostWeddingScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { guests } = useGuests();
  const { steps, progress } = useNameChange();
  const { vendors } = useVendors();

  const gifted = guests.filter((g) => g.giftItem || g.giftValue);
  const sent = gifted.filter((g) => g.thankYouSent).length;
  const thankPct = gifted.length ? Math.round((sent / gifted.length) * 100) : 0;
  const stepsDone = steps.filter((s) => s.completed).length;
  const booked = vendors.filter((v) => v.booked).length;
  const reviewed = vendors.filter((v) => v.booked && v.review).length;

  const chevronWith = (value?: string) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      {!!value && <Text style={{ fontFamily: fonts.serif, fontSize: 16, color: colors.textPrimary }}>{value}</Text>}
      <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="After the day" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <View style={{ marginTop: spacing.sm }}>
          <View style={{ height: 200, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="sparkles-outline" size={36} color={colors.primary} style={{ marginBottom: 50 }} />
          </View>
          <View style={[{ marginTop: -60, marginHorizontal: spacing.lg, backgroundColor: colors.surface, borderRadius: 24, padding: spacing.lg - 2, alignItems: 'center' }, shadows.hero]}>
            <Text style={{ fontFamily: fonts.script, fontSize: 40, lineHeight: 46, color: colors.textPrimary }}>Thank you</Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 6 }}>Three small things to wrap up</Text>
          </View>
        </View>

        <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
          <ListRow title="Thank-you notes" subtitle={gifted.length ? `${sent} of ${gifted.length} sent` : 'Log gifts in guest details first'} right={chevronWith(gifted.length ? `${thankPct}%` : undefined)} onPress={() => navigation.navigate('ThankYou')} />
          <ListRow title="Name change" subtitle={`${stepsDone} of ${steps.length} steps`} right={chevronWith(`${Math.round(progress * 100)}%`)} onPress={() => navigation.navigate('NameChange')} />
          <ListRow title="Vendor reviews" subtitle={`${booked} booked vendor${booked === 1 ? '' : 's'}${reviewed ? ` · ${reviewed} reviewed` : ''}`} right={chevronWith()} onPress={() => navigation.navigate('VendorReview')} last />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
