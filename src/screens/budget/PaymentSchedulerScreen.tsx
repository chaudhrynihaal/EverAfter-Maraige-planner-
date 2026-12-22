import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Header } from '../../components/Header';
import { ListRow } from '../../components/ListRow';
import { EmptyState } from '../../components/EmptyState';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useVendors } from '../../storage/repositories/useVendors';
import { useProfile } from '../../storage/repositories/useProfile';
import { daysBetween, formatDateShort, todayISO } from '../../utils/date';
import { formatCurrency } from '../../utils/currency';
import { BudgetStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<BudgetStackParamList, 'PaymentScheduler'>;

export function PaymentSchedulerScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { upcomingPayments, togglePayment } = useVendors();
  const { profile } = useProfile();
  const next = upcomingPayments[0];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Payments" subtitle={`${upcomingPayments.length} upcoming`} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl }}>
        {next && (
          <View style={[{ backgroundColor: colors.secondary, borderRadius: 24, padding: spacing.lg, marginBottom: spacing.lg }, shadows.hero]}>
            <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primaryLight }}>
              Next due
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 }}>
              <View>
                <Text style={{ fontFamily: fonts.serif, fontSize: 56, color: colors.background, letterSpacing: -1.5 }}>
                  {formatCurrency(next.amount, profile.currencyCode)}
                </Text>
                <Text style={{ fontSize: 13, color: colors.background, opacity: 0.75, marginTop: 6 }}>{next.vendorName}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontFamily: fonts.serif, fontSize: 26, color: colors.background }}>{formatDateShort(next.dueDate)}</Text>
                <Text style={{ fontSize: 12, color: colors.background, opacity: 0.75, marginTop: 4 }}>
                  in {Math.max(0, daysBetween(todayISO(), next.dueDate))} days
                </Text>
              </View>
            </View>
          </View>
        )}

        {upcomingPayments.length === 0 ? (
          <EmptyState icon="calendar-outline" title="Nothing scheduled" subtitle="Vendor payments will appear here." />
        ) : (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: spacing.sm }}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>Upcoming</Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>reminders on</Text>
            </View>
            {upcomingPayments.map((p, i) => (
              <ListRow
                key={p.id}
                title={p.vendorName}
                subtitle={`Due ${formatDateShort(p.dueDate)}`}
                right={<Text style={{ fontFamily: fonts.serif, fontSize: 16, color: colors.textPrimary }}>{formatCurrency(p.amount, profile.currencyCode)}</Text>}
                action="Mark paid"
                onAction={() => togglePayment(p.vendorId, p.id)}
                last={i === upcomingPayments.length - 1}
              />
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
