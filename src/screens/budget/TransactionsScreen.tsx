import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { ListRow } from '../../components/ListRow';
import { EmptyState } from '../../components/EmptyState';
import { Fab } from '../../components/Fab';
import { SwipeableRow } from '../../components/SwipeableRow';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, categoryColors } from '../../theme/tokens';
import { useBudget } from '../../storage/repositories/useBudget';
import { useProfile } from '../../storage/repositories/useProfile';
import { AddTransactionSheet } from './AddTransactionSheet';
import { formatDateShort } from '../../utils/date';
import { formatCurrency } from '../../utils/currency';
import { BudgetStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<BudgetStackParamList, 'Transactions'>;

export function TransactionsScreen({ route, navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { transactions, budgetCategories, spendByCategory, deleteTransaction } = useBudget();
  const { profile } = useProfile();
  const [sheetOpen, setSheetOpen] = useState(false);
  const categoryId = route.params?.categoryId;
  const category = categoryId ? budgetCategories.find((c) => c.id === categoryId) : undefined;
  const categorySpend = categoryId ? spendByCategory.find((s) => s.category.id === categoryId) : undefined;

  const filtered = useMemo(
    () => (categoryId ? transactions.filter((t) => t.categoryId === categoryId) : transactions),
    [transactions, categoryId]
  );

  const categoryName = (id: string) => budgetCategories.find((c) => c.id === id)?.name ?? 'Misc';

  const groups = useMemo(() => {
    const map = new Map<string, { label: string; items: typeof filtered }>();
    for (const t of filtered) {
      const d = new Date(t.date + 'T00:00:00');
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const label = d.toLocaleDateString(undefined, { month: 'long' });
      if (!map.has(key)) map.set(key, { label, items: [] });
      map.get(key)!.items.push(t);
    }
    return [...map.values()];
  }, [filtered]);

  const confirmDelete = (id: string, label: string) => {
    Alert.alert('Delete transaction?', label, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => deleteTransaction(id) },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Transactions" subtitle={category ? `${category.name} · ${filtered.length} ${filtered.length === 1 ? 'entry' : 'entries'}` : undefined} onBack={() => navigation.goBack()} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 130 }}>
        {category && categorySpend && (
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: 24,
              padding: spacing.lg,
              marginTop: spacing.sm,
              marginBottom: spacing.md,
              ...shadows.card,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: categoryColors[category.name] ?? colors.primary }} />
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.textSecondary }}>
                {category.name}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 44, color: colors.textPrimary, letterSpacing: -0.5 }}>
                {formatCurrency(categorySpend.spent, profile.currencyCode)}
              </Text>
              <Text style={{ fontFamily: fonts.sans, fontSize: 15, color: colors.textSecondary }}>
                of {formatCurrency(category.allocated, profile.currencyCode)}
              </Text>
            </View>
            <View style={{ height: 6, borderRadius: 999, backgroundColor: colors.divider, marginTop: 14, overflow: 'hidden' }}>
              <View
                style={{
                  width: `${category.allocated > 0 ? Math.min(100, (categorySpend.spent / category.allocated) * 100) : 0}%`,
                  height: '100%',
                  backgroundColor: categoryColors[category.name] ?? colors.primary,
                  borderRadius: 999,
                }}
              />
            </View>
          </View>
        )}

        {filtered.length === 0 ? (
          <EmptyState icon="receipt-outline" title="No transactions" subtitle="Tap + to log an expense." />
        ) : (
          groups.map((group) => (
            <View key={group.label} style={{ marginBottom: spacing.sm }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: spacing.sm }}>
                <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>{group.label}</Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary }}>swipe left to delete</Text>
              </View>
              {group.items.map((t) => (
                <SwipeableRow key={t.id} onDelete={() => confirmDelete(t.id, t.vendorName || categoryName(t.categoryId))}>
                  <ListRow
                    title={t.vendorName || categoryName(t.categoryId)}
                    subtitle={`${formatDateShort(t.date)}${t.paidBy ? ` · Paid by ${t.paidBy}` : ''}${t.isReimbursable ? ' · reimbursable' : ''}`}
                    left={t.receiptUri ? <Ionicons name="receipt" size={20} color={colors.primary} /> : <Ionicons name="pricetag-outline" size={20} color={colors.textSecondary} />}
                    right={<Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.textPrimary }}>{formatCurrency(t.amount, profile.currencyCode)}</Text>}
                    last
                  />
                </SwipeableRow>
              ))}
            </View>
          ))
        )}
      </ScrollView>
      <Fab onPress={() => setSheetOpen(true)} icon="add" accessibilityLabel="Add transaction" label="Add transaction" />
      <AddTransactionSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} defaultCategoryId={categoryId} />
    </SafeAreaView>
  );
}
