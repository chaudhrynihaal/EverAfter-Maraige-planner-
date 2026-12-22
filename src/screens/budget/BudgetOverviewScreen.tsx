import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { DonutChart } from '../../components/DonutChart';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/BottomSheet';
import { Fab } from '../../components/Fab';
import { HubHeader } from '../../components/HubHeader';
import { QuickNav } from '../../components/QuickNav';
import { SectionHeader } from '../../components/SectionHeader';
import { InlineNotice } from '../../components/InlineNotice';
import { useTheme } from '../../theme/ThemeProvider';
import { useBudget } from '../../storage/repositories/useBudget';
import { useProfile } from '../../storage/repositories/useProfile';
import { useCouplePhoto } from '../../storage/repositories/useCouplePhoto';
import { categoryColors, fonts } from '../../theme/tokens';
import { formatCurrencyCompact } from '../../utils/currency';
import { AddTransactionSheet } from './AddTransactionSheet';
import { BudgetStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<BudgetStackParamList, 'BudgetOverview'>;

export function BudgetOverviewScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { totalBudget, setTotalBudget, totalSpent, remaining, spendByCategory, addCategory, updateCategory, deleteCategory } = useBudget();
  const { profile } = useProfile();
  const heroPhoto = useCouplePhoto();
  const [addTxOpen, setAddTxOpen] = useState(false);
  const [addCatOpen, setAddCatOpen] = useState(false);
  const [editBudgetOpen, setEditBudgetOpen] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(totalBudget || ''));
  const [catName, setCatName] = useState('');
  const [catAmount, setCatAmount] = useState('');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [actionsFor, setActionsFor] = useState<{ id: string; name: string; allocated: number } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const cur = (n: number) => formatCurrencyCompact(n, profile.currencyCode);
  const names = [profile.partner1Name, profile.partner2Name].filter(Boolean).join(' & ');

  const openAddCategory = () => {
    setEditingCategoryId(null);
    setCatName('');
    setCatAmount('');
    setAddCatOpen(true);
  };

  const openRename = () => {
    if (!actionsFor) return;
    setEditingCategoryId(actionsFor.id);
    setCatName(actionsFor.name);
    setCatAmount(actionsFor.allocated ? String(actionsFor.allocated) : '');
    setActionsFor(null);
    setAddCatOpen(true);
  };

  const doDelete = () => {
    if (!actionsFor) return;
    const deleted = deleteCategory(actionsFor.id);
    if (!deleted) {
      setActionError("You need at least one budget category — add another before removing this one.");
      return;
    }
    setActionsFor(null);
  };

  const segments = spendByCategory
    .filter((s) => s.spent > 0)
    .map((s) => ({ value: s.spent, color: categoryColors[s.category.name] ?? colors.primary }));
  const spentPct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 180 }}>
        <HubHeader
          eyebrow={names}
          title="Budget"
          avatarName={names || 'You'}
          avatarUri={heroPhoto}
          onAvatarPress={() => (navigation.getParent() as any)?.navigate('SettingsTab', { screen: 'Settings' })}
          rightLabel="Edit total"
          rightAsLink
          onRightPress={() => {
            setBudgetInput(String(totalBudget || ''));
            setEditBudgetOpen(true);
          }}
        />
        <QuickNav
          items={[
            { label: 'Transactions', icon: 'receipt-outline', onPress: () => navigation.navigate('Transactions', undefined) },
            { label: 'Reimburse', icon: 'refresh-outline', onPress: () => navigation.navigate('Reimbursements') },
            { label: 'Payments', icon: 'calendar-outline', onPress: () => navigation.navigate('PaymentScheduler') },
            { label: 'Category', icon: 'add', onPress: openAddCategory },
          ]}
        />

        {totalBudget <= 0 && (
          <InlineNotice
            message="You haven't set a total wedding budget yet."
            tone="honey"
            actions={[{ label: 'Set budget', onPress: () => { setBudgetInput(''); setEditBudgetOpen(true); } }]}
          />
        )}

        <View style={[{ backgroundColor: colors.surface, borderRadius: 24, paddingTop: spacing.lg, paddingHorizontal: spacing.lg - 2, paddingBottom: spacing.lg - 2, alignItems: 'center', marginTop: spacing.xs }, shadows.hero]}>
          <DonutChart segments={segments.length ? segments : [{ value: 1, color: colors.divider }]} total={totalBudget}>
            <View style={{ alignItems: 'center' }}>
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.primary }}>Spent so far</Text>
              <Text maxFontSizeMultiplier={1.2} style={{ fontFamily: fonts.serif, fontSize: 42, lineHeight: 44, letterSpacing: -1.2, color: colors.textPrimary, marginTop: 8 }}>
                {cur(totalSpent)}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>
                {spentPct}% of {cur(totalBudget)}
              </Text>
            </View>
          </DonutChart>
          <View style={{ flexDirection: 'row', width: '100%', marginTop: 18, paddingTop: 18, borderTopWidth: 1, borderTopColor: colors.divider }}>
            <View style={{ flex: 1, alignItems: 'flex-start' }}>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>Total budget</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.55}
                style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, marginTop: 4 }}
              >
                {cur(totalBudget)}
              </Text>
            </View>
            <View style={{ flex: 1, alignItems: 'center' }}>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>Spent</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.55}
                style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, marginTop: 4 }}
              >
                {cur(totalSpent)}
              </Text>
            </View>
            <View style={{ flex: 1, alignItems: 'flex-end' }}>
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>Remaining</Text>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.55}
                style={{ fontFamily: fonts.serif, fontSize: 22, color: remaining < 0 ? colors.primary : colors.success, marginTop: 4 }}
              >
                {cur(remaining)}
              </Text>
            </View>
          </View>
        </View>

        <SectionHeader label="Categories" meta="hold to edit" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6 }}>
          {spendByCategory.map((s) => {
            const color = categoryColors[s.category.name] ?? colors.primary;
            const pct = s.category.allocated > 0 ? Math.min(100, Math.round((s.spent / s.category.allocated) * 100)) : 0;
            return (
              <Pressable
                key={s.category.id}
                onPress={() => navigation.navigate('Transactions', { categoryId: s.category.id })}
                onLongPress={() => {
                  setActionError(null);
                  setActionsFor({ id: s.category.id, name: s.category.name, allocated: s.category.allocated });
                }}
                accessibilityRole="button"
                accessibilityLabel={s.category.name}
                style={[{ width: '47%', backgroundColor: colors.surface, borderRadius: 20, padding: spacing.md, gap: 10 }, shadows.card]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: color }} />
                  <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary, flex: 1 }} numberOfLines={1}>
                    {s.category.name}
                  </Text>
                </View>
                <View>
                  <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.textPrimary }}>{cur(s.spent)}</Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 3 }}>of {cur(s.category.allocated)}</Text>
                </View>
                <View style={{ height: 4, borderRadius: 999, backgroundColor: colors.divider, overflow: 'hidden' }}>
                  <View style={{ width: `${pct}%`, height: '100%', backgroundColor: color, borderRadius: 999 }} />
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      <Fab onPress={() => setAddTxOpen(true)} accessibilityLabel="Add transaction" label="Add transaction" />
      <AddTransactionSheet visible={addTxOpen} onClose={() => setAddTxOpen(false)} />

      <BottomSheet visible={!!actionsFor} onClose={() => setActionsFor(null)} fixed maxHeightRatio={0.45}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>{actionsFor?.name}</Text>
        {!!actionError && <InlineNotice message={actionError} tone="honey" actions={[{ label: 'OK', onPress: () => setActionError(null) }]} />}
        <Button label="Rename / edit amount" variant="secondary" onPress={openRename} fullWidth style={{ marginBottom: spacing.sm }} />
        <Button label="Delete category" onPress={doDelete} fullWidth style={{ backgroundColor: colors.primary, marginBottom: spacing.lg }} />
      </BottomSheet>

      <BottomSheet visible={addCatOpen} onClose={() => setAddCatOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>
          {editingCategoryId ? 'Edit category' : 'New category'}
        </Text>
        <TextField label="Name" value={catName} onChangeText={setCatName} placeholder="e.g. Honeymoon" />
        <TextField label="Allocated amount" value={catAmount} onChangeText={setCatAmount} keyboardType="decimal-pad" placeholder="0.00" />
        <Button
          label={editingCategoryId ? 'Save' : 'Add category'}
          fullWidth
          disabled={!catName.trim()}
          style={{ marginBottom: spacing.lg }}
          onPress={() => {
            const amt = parseFloat(catAmount) || 0;
            if (!catName.trim()) return;
            if (editingCategoryId) {
              updateCategory(editingCategoryId, { name: catName.trim(), allocated: amt });
            } else {
              addCategory(catName.trim(), amt);
            }
            setEditingCategoryId(null);
            setCatName('');
            setCatAmount('');
            setAddCatOpen(false);
          }}
        />
      </BottomSheet>

      <BottomSheet visible={editBudgetOpen} onClose={() => setEditBudgetOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>Total budget</Text>
        <TextField label="Amount" value={budgetInput} onChangeText={setBudgetInput} keyboardType="decimal-pad" />
        <Button
          label="Save"
          fullWidth
          style={{ marginBottom: spacing.lg }}
          onPress={() => {
            setTotalBudget(parseFloat(budgetInput) || 0);
            setEditBudgetOpen(false);
          }}
        />
      </BottomSheet>
    </SafeAreaView>
  );
}
