import React, { useState } from 'react';
import { View, Text, TextInput, Image, Pressable } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../../components/BottomSheet';
import { TextField } from '../../components/TextField';
import { Select } from '../../components/Select';
import { DateField } from '../../components/DateField';
import { Toggle } from '../../components/Toggle';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useBudget } from '../../storage/repositories/useBudget';
import { useProfile } from '../../storage/repositories/useProfile';
import { todayISO } from '../../utils/date';
import { currencySymbol } from '../../utils/currency';

interface AddTransactionSheetProps {
  visible: boolean;
  onClose: () => void;
  defaultCategoryId?: string;
}

export function AddTransactionSheet({ visible, onClose, defaultCategoryId }: AddTransactionSheetProps) {
  const { colors, spacing, radii, shadows } = useTheme();
  const { budgetCategories, addTransaction } = useBudget();
  const { profile } = useProfile();

  // Per the redesign, "Paid by" is derived from the couple's own names
  // instead of a generic "Partner 1/2" placeholder.
  const PAYERS = [profile.partner1Name || 'Partner 1', profile.partner2Name || 'Partner 2', 'Family A', 'Family B'];

  const [categoryId, setCategoryId] = useState(defaultCategoryId ?? budgetCategories[0]?.id ?? '');
  const [vendorName, setVendorName] = useState('');
  // Raw numeric string (no commas) — what actually gets parsed on submit.
  // The TextInput below displays a comma-grouped version of this via
  // displayAmount(), so typing "50000" shows as "50,000" as you type.
  const [amount, setAmount] = useState('');

  const handleAmountChange = (text: string) => {
    let cleaned = text.replace(/[^0-9.]/g, '');
    const firstDot = cleaned.indexOf('.');
    if (firstDot !== -1) {
      cleaned = cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
    }
    setAmount(cleaned);
  };

  const displayAmount = () => {
    if (!amount) return '';
    const [intPart, decPart] = amount.split('.');
    const grouped = intPart ? Number(intPart).toLocaleString('en-US') : '0';
    return decPart !== undefined ? `${grouped}.${decPart}` : grouped;
  };
  const [date, setDate] = useState(todayISO());
  const [paidBy, setPaidBy] = useState(PAYERS[0]);
  const [isReimbursable, setIsReimbursable] = useState(false);
  const [receiptUri, setReceiptUri] = useState<string | null>(null);

  const pickReceipt = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
    if (!result.canceled && result.assets[0]) setReceiptUri(result.assets[0].uri);
  };

  const reset = () => {
    setVendorName('');
    setAmount('');
    setDate(todayISO());
    setPaidBy(PAYERS[0]);
    setIsReimbursable(false);
    setReceiptUri(null);
  };

  const submit = () => {
    const numeric = parseFloat(amount);
    if (!categoryId || isNaN(numeric) || numeric <= 0) return;
    addTransaction({
      categoryId,
      vendorId: null,
      vendorName: vendorName.trim() || null,
      amount: numeric,
      date,
      paidBy,
      isReimbursable,
      reimbursementStatus: isReimbursable ? 'Pending' : null,
      receiptUri,
    });
    reset();
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary }}>
        New transaction
      </Text>

      <View style={{ alignItems: 'center', marginVertical: spacing.md }}>
        <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.textSecondary }}>
          Amount
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
          <Text style={{ fontFamily: fonts.serif, fontSize: 56, lineHeight: 64, color: colors.textPrimary, marginRight: 8 }}>
            {currencySymbol(profile.currencyCode)}
          </Text>
          <TextInput
            value={displayAmount()}
            onChangeText={handleAmountChange}
            placeholder="0"
            placeholderTextColor={colors.textTertiary}
            keyboardType="decimal-pad"
            maxFontSizeMultiplier={1.3}
            // lineHeight must exceed fontSize, or the serif font's tall
            // ascenders/descenders (and the "0" placeholder) get clipped
            // against the tight padding:0 box at this large a size.
            style={{ fontFamily: fonts.serif, fontSize: 56, lineHeight: 64, color: colors.textPrimary, minWidth: 60, padding: 0 }}
          />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <Select label="Category" value={categoryId} options={budgetCategories.map((c) => ({ label: c.name, value: c.id }))} onChange={setCategoryId} />
        </View>
        <View style={{ flex: 1 }}>
          <DateField label="Date" value={date} onChange={setDate} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <TextField label="Vendor" value={vendorName} onChangeText={setVendorName} placeholder="Optional" />
        </View>
        <View style={{ flex: 1 }}>
          <Select label="Paid by" value={paidBy} options={PAYERS.map((p) => ({ label: p, value: p }))} onChange={setPaidBy} />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'stretch', marginBottom: spacing.md }}>
        <View style={{ flex: 1 }}>
          <Toggle
            value={isReimbursable}
            onChange={setIsReimbursable}
            accessibilityLabel="Is reimbursable"
            label="Reimbursable"
            sub="Shows in Reimbursements"
          />
        </View>
        <Pressable
          onPress={pickReceipt}
          accessibilityRole="button"
          accessibilityLabel="Attach receipt"
          style={[
            {
              width: 84,
              borderRadius: radii.md,
              backgroundColor: colors.surface,
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              overflow: 'hidden',
            },
            shadows.card,
          ]}
        >
          {receiptUri ? (
            <Image source={{ uri: receiptUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
          ) : (
            <>
              <Ionicons name="camera-outline" size={20} color={colors.textPrimary} />
              <Text style={{ fontSize: 11, color: colors.textSecondary }}>Receipt</Text>
            </>
          )}
        </Pressable>
      </View>

      <Button label="Add transaction" onPress={submit} fullWidth style={{ marginBottom: spacing.lg }} />
    </BottomSheet>
  );
}
