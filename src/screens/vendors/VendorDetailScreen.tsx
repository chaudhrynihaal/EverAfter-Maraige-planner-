import React, { useState } from 'react';
import { View, Text, Pressable, Alert, Image } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { WebView } from 'react-native-webview';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { TextField } from '../../components/TextField';
import { Toggle } from '../../components/Toggle';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/BottomSheet';
import { DateField } from '../../components/DateField';
import { ListRow } from '../../components/ListRow';
import { SectionHeader } from '../../components/SectionHeader';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useVendors } from '../../storage/repositories/useVendors';
import { useProfile } from '../../storage/repositories/useProfile';
import { PlanningStackParamList } from '../../navigation/types';
import { formatDateShort, todayISO } from '../../utils/date';
import { formatCurrency } from '../../utils/currency';
import { schedulePaymentReminders } from '../../services/notifications';

type Props = NativeStackScreenProps<PlanningStackParamList, 'VendorDetail'>;

const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.heic'];

function isImageUri(uri: string): boolean {
  const lower = uri.toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => lower.includes(ext));
}

function fileNameFromUri(uri: string): string {
  const last = uri.split('/').pop() ?? 'Document';
  return decodeURIComponent(last.split('?')[0]);
}

export function VendorDetailScreen({ route, navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { vendors, updateVendor, deleteVendor, addQuote, addPayment, togglePayment } = useVendors();
  const { profile } = useProfile();
  const vendor = vendors.find((v) => v.id === route.params.vendorId);

  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quotePrice, setQuotePrice] = useState('');
  const [quoteDesc, setQuoteDesc] = useState('');
  const [quoteIncludes, setQuoteIncludes] = useState('');

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(todayISO());
  const [isAdvance, setIsAdvance] = useState(false);
  const [paymentTotal, setPaymentTotal] = useState('');
  const [paymentAdvance, setPaymentAdvance] = useState('');

  const closePaymentSheet = () => {
    setPaymentOpen(false);
    setPaymentAmount('');
    setPaymentTotal('');
    setPaymentAdvance('');
    setIsAdvance(false);
  };

  // Total minus what's already been agreed/paid as the advance — the
  // balance this payment entry is actually for, not the advance itself.
  const payableNow = Math.max(0, (parseFloat(paymentTotal) || 0) - (parseFloat(paymentAdvance) || 0));

  if (!vendor) {
    return (
      <Screen>
        <Header title="Vendor" onBack={() => navigation.goBack()} />
        <Text style={{ color: colors.textSecondary }}>This vendor was removed.</Text>
      </Screen>
    );
  }

  const cur = (n: number) => formatCurrency(n, profile.currencyCode);

  const confirmDelete = () => {
    Alert.alert('Delete vendor?', `${vendor.name} will be removed permanently.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { deleteVendor(vendor.id); navigation.goBack(); } },
    ]);
  };

  const pickContract = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'] });
    if (!result.canceled && result.assets[0]) updateVendor(vendor.id, { contractUri: result.assets[0].uri });
  };

  const previewContract = async () => {
    if (!vendor.contractUri) return;
    if (!(await Sharing.isAvailableAsync())) return;
    try {
      await Sharing.shareAsync(vendor.contractUri);
    } catch {
      // Contracts sync as a path to the file on the phone that added it,
      // so on the partner's phone there's nothing to open.
      Alert.alert('Contract not on this phone', 'It was added on your partner’s phone. Ask them to send it to you, or upload a copy here.');
    }
  };

  return (
    <Screen>
      <Header title={vendor.name} subtitle={vendor.categories.join(' · ')} onBack={() => navigation.goBack()} rightLabel="Delete" rightDanger onRightPress={confirmDelete} />

      <View style={{ flexDirection: 'row', gap: spacing.sm + 2, marginTop: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <TextField label="Name" value={vendor.name} onChangeText={(v) => updateVendor(vendor.id, { name: v })} />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Phone" value={vendor.phone} onChangeText={(v) => updateVendor(vendor.id, { phone: v })} keyboardType="phone-pad" />
        </View>
      </View>
      <Toggle value={vendor.booked} onChange={(v) => updateVendor(vendor.id, { booked: v })} accessibilityLabel="Booked" label="Booked" sub="Payments and reminders unlock once booked" />

      <SectionHeader label="Quotes" action="+ Add quote" onAction={() => setQuoteOpen(true)} />
      {vendor.quotes.length === 0 ? (
        <Text style={{ fontSize: 13, color: colors.textSecondary }}>No quotes yet.</Text>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6 }}>
          {vendor.quotes.map((q) => (
            <View key={q.id} style={[{ width: '47%', backgroundColor: colors.surface, borderRadius: 20, padding: spacing.md }, shadows.card]}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 26, lineHeight: 28, color: colors.textPrimary }}>{cur(q.price)}</Text>
              {!!q.description && (
                <Text style={{ fontSize: 13, fontWeight: '500', color: colors.textPrimary, marginTop: 8 }} numberOfLines={2}>
                  {q.description}
                </Text>
              )}
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 3, lineHeight: 15 }} numberOfLines={2}>
                {q.includes.length ? q.includes.join(' · ') : `Received ${formatDateShort(q.dateReceived)}`}
              </Text>
            </View>
          ))}
        </View>
      )}

      <SectionHeader label="Payment schedule" action="+ Add" onAction={() => setPaymentOpen(true)} />
      {vendor.payments.length === 0 ? (
        <Text style={{ fontSize: 13, color: colors.textSecondary }}>No payments scheduled.</Text>
      ) : (
        vendor.payments.map((p, i) => (
          <ListRow
            key={p.id}
            title={p.paid ? 'Paid' : 'Due'}
            subtitle={`${p.paid ? 'Paid' : 'Due'} ${formatDateShort(p.dueDate)} · tap to ${p.paid ? 'undo' : 'mark paid'}`}
            left={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: p.paid ? colors.success : colors.warning }} />}
            right={<Text style={{ fontFamily: fonts.serif, fontSize: 16, color: colors.textPrimary }}>{cur(p.amount)}</Text>}
            onPress={() => togglePayment(vendor.id, p.id)}
            last={i === vendor.payments.length - 1}
          />
        ))
      )}

      <SectionHeader label="Contract" action={vendor.contractUri ? 'Replace' : 'Upload'} onAction={pickContract} />
      {vendor.contractUri ? (
        <>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm }}>
            <View style={{ width: 64, height: 80, borderRadius: 10, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
              {isImageUri(vendor.contractUri) ? (
                <Image source={{ uri: vendor.contractUri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              ) : (
                <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, color: colors.textSecondary }}>PDF</Text>
              )}
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary }} numberOfLines={1}>
                {fileNameFromUri(vendor.contractUri)}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 3 }}>Preview below</Text>
            </View>
            <Pressable onPress={previewContract} accessibilityRole="button" accessibilityLabel="Open in another app" style={{ height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.textPrimary }}>Open in…</Text>
            </Pressable>
          </Card>
          {!isImageUri(vendor.contractUri) && (
            <View style={[{ height: 320, borderRadius: 20, overflow: 'hidden', backgroundColor: colors.surface, marginBottom: spacing.md }, shadows.card]}>
              <WebView source={{ uri: vendor.contractUri }} style={{ flex: 1 }} originWhitelist={['*']} />
            </View>
          )}
        </>
      ) : (
        <Pressable onPress={pickContract} accessibilityRole="button" accessibilityLabel="Upload contract" style={[{ backgroundColor: colors.surface, borderRadius: 20, padding: spacing.md, alignItems: 'center', marginBottom: spacing.md }, shadows.card]}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary }}>Upload a PDF or image</Text>
        </Pressable>
      )}

      <BottomSheet visible={quoteOpen} onClose={() => setQuoteOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>Add quote</Text>
        <TextField label="Price" value={quotePrice} onChangeText={setQuotePrice} keyboardType="decimal-pad" />
        <TextField label="Description" value={quoteDesc} onChangeText={setQuoteDesc} multiline style={{ minHeight: 40 }} />
        <TextField label="Includes (comma separated)" value={quoteIncludes} onChangeText={setQuoteIncludes} placeholder="8 hours coverage, 500 photos" />
        <Button
          label="Add quote"
          fullWidth
          style={{ marginBottom: spacing.lg }}
          onPress={() => {
            const price = parseFloat(quotePrice) || 0;
            addQuote(vendor.id, {
              price,
              description: quoteDesc,
              dateReceived: todayISO(),
              includes: quoteIncludes.split(',').map((s) => s.trim()).filter(Boolean),
            });
            setQuotePrice('');
            setQuoteDesc('');
            setQuoteIncludes('');
            setQuoteOpen(false);
          }}
        />
      </BottomSheet>

      <BottomSheet visible={paymentOpen} onClose={closePaymentSheet}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>Add payment</Text>

        <Toggle
          value={isAdvance}
          onChange={setIsAdvance}
          accessibilityLabel="Advance payment"
          label="Advance already agreed"
          sub="Enter the total and what's been paid as advance — we'll work out the balance"
        />

        {isAdvance ? (
          <>
            <TextField label="Total amount" value={paymentTotal} onChangeText={setPaymentTotal} keyboardType="decimal-pad" />
            <TextField label="Advance amount" value={paymentAdvance} onChangeText={setPaymentAdvance} keyboardType="decimal-pad" />
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                backgroundColor: colors.background,
                borderRadius: 14,
                paddingVertical: spacing.sm + 2,
                paddingHorizontal: spacing.md,
                marginBottom: spacing.md,
              }}
            >
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.textSecondary }}>Balance due</Text>
              <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>{cur(payableNow)}</Text>
            </View>
            <Text style={{ fontSize: 11.5, color: colors.textTertiary, marginTop: -spacing.sm, marginBottom: spacing.md, lineHeight: 16 }}>
              The advance is logged to Budget today, already paid. The balance below is scheduled for the due date you pick.
            </Text>
          </>
        ) : (
          <TextField label="Amount" value={paymentAmount} onChangeText={setPaymentAmount} keyboardType="decimal-pad" />
        )}

        <DateField label={isAdvance ? 'Balance due date' : 'Due date'} value={paymentDate} onChange={setPaymentDate} />
        <Button
          label="Add payment"
          fullWidth
          style={{ marginBottom: spacing.lg }}
          onPress={() => {
            if (isAdvance) {
              const advance = parseFloat(paymentAdvance) || 0;
              if (advance > 0) {
                addPayment(vendor.id, { amount: advance, dueDate: todayISO(), paid: true });
              }
              if (payableNow > 0) {
                const balance = addPayment(vendor.id, { amount: payableNow, dueDate: paymentDate, paid: false });
                schedulePaymentReminders(balance.id, paymentDate, `${vendor.name} payment of ${cur(payableNow)}`);
              }
            } else {
              const amount = parseFloat(paymentAmount) || 0;
              const payment = addPayment(vendor.id, { amount, dueDate: paymentDate, paid: false });
              schedulePaymentReminders(payment.id, paymentDate, `${vendor.name} payment of ${cur(amount)}`);
            }
            closePaymentSheet();
          }}
        />
      </BottomSheet>
    </Screen>
  );
}
