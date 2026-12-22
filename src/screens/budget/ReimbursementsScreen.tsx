import React from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Header } from '../../components/Header';
import { ListRow } from '../../components/ListRow';
import { EmptyState } from '../../components/EmptyState';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useBudget } from '../../storage/repositories/useBudget';
import { useProfile } from '../../storage/repositories/useProfile';
import { formatDateShort } from '../../utils/date';
import { formatCurrency } from '../../utils/currency';
import { BudgetStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<BudgetStackParamList, 'Reimbursements'>;

export function ReimbursementsScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { pendingReimbursements, owedByPayer, markReimbursed } = useBudget();
  const { profile } = useProfile();
  const total = Object.values(owedByPayer).reduce((s, v) => s + v, 0);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Reimbursements" subtitle={`${pendingReimbursements.length} pending`} onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl }}>
        {Object.keys(owedByPayer).length > 0 && (
          <View style={[{ backgroundColor: colors.surface, borderRadius: 24, padding: spacing.lg, marginBottom: spacing.lg }, shadows.card]}>
            <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>
              Owed
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 10 }}>
              <View>
                <Text style={{ fontFamily: fonts.serif, fontSize: 56, color: colors.textPrimary, letterSpacing: -1.5 }}>
                  {formatCurrency(total, profile.currencyCode)}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 6 }}>
                  across {pendingReimbursements.length} {pendingReimbursements.length === 1 ? 'expense' : 'expenses'}
                </Text>
              </View>
              <View style={{ gap: 6, alignItems: 'flex-end' }}>
                {Object.entries(owedByPayer).map(([payer, amount]) => (
                  <View key={payer} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary }}>{payer}</Text>
                    <Text style={{ fontFamily: fonts.serif, fontSize: 18, color: colors.textPrimary }}>
                      {formatCurrency(amount, profile.currencyCode)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        {pendingReimbursements.length === 0 ? (
          <EmptyState icon="checkmark" iconCircle title="All settled up" subtitle="Empty state once every expense is paid back." />
        ) : (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: spacing.sm }}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>Pending</Text>
            </View>
            {pendingReimbursements.map((t, i) => (
              <ListRow
                key={t.id}
                title={t.vendorName || 'Expense'}
                subtitle={`${t.paidBy} · ${formatDateShort(t.date)}`}
                right={<Text style={{ fontFamily: fonts.serif, fontSize: 16, color: colors.textPrimary }}>{formatCurrency(t.amount, profile.currencyCode)}</Text>}
                action="Mark paid"
                onAction={() => markReimbursed(t.id)}
                last={i === pendingReimbursements.length - 1}
              />
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
