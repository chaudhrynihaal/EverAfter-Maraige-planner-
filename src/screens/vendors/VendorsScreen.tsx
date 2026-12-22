import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Header } from '../../components/Header';
import { Chip } from '../../components/Chip';
import { EmptyState } from '../../components/EmptyState';
import { Fab } from '../../components/Fab';
import { SectionHeader } from '../../components/SectionHeader';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useVendors } from '../../storage/repositories/useVendors';
import { VendorCategory } from '../../storage/types';
import { AddVendorSheet } from './AddVendorSheet';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'Vendors'>;

const CATEGORIES: (VendorCategory | 'All')[] = ['All', 'Venue', 'Photographer', 'Caterer', 'Florist', 'Decor', 'DJ', 'Planner', 'Transport', 'Makeup', 'Other'];

export const VENDOR_CATEGORY_COLOR: Record<VendorCategory, string> = {
  Venue: '#B9695E',
  Photographer: '#5E8AA8',
  Caterer: '#C79E5F',
  Florist: '#7F8F76',
  Decor: '#8C7AA8',
  DJ: '#D08C7A',
  Planner: '#857870',
  Transport: '#A88C6B',
  Makeup: '#B9695E',
  Other: '#B8B0A8',
};

export function VendorsScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { vendors, deleteVendor } = useVendors();
  const [category, setCategory] = useState<VendorCategory | 'All'>('All');
  const [sheetOpen, setSheetOpen] = useState(false);

  const filtered = useMemo(
    () => (category === 'All' ? vendors : vendors.filter((v) => v.categories.includes(category))),
    [vendors, category]
  );
  const booked = vendors.filter((v) => v.booked).length;
  const hero = vendors.find((v) => v.booked && v.categories.includes('Venue')) ?? vendors.find((v) => v.booked);

  const confirmDelete = (id: string, name: string) => {
    Alert.alert('Remove vendor?', `${name} will be removed permanently.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteVendor(id) },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Vendors" subtitle={`${vendors.length} vendor${vendors.length === 1 ? '' : 's'} · ${booked} booked`} onBack={() => navigation.goBack()} />

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 130 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.sm, marginHorizontal: -spacing.lg, paddingLeft: spacing.lg, flexGrow: 0 }} contentContainerStyle={{ paddingRight: spacing.lg }}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={c} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </ScrollView>

        {hero && (
          <Pressable
            onPress={() => navigation.navigate('VendorDetail', { vendorId: hero.id })}
            accessibilityRole="button"
            accessibilityLabel={hero.name}
            style={[{ backgroundColor: colors.secondary, borderRadius: 24, height: 200, justifyContent: 'flex-end', padding: spacing.md, marginTop: spacing.sm }, shadows.hero]}
          >
            <Text style={{ fontFamily: fonts.script, fontSize: 34, color: 'rgba(246,241,234,0.35)', position: 'absolute', top: 18, left: 20 }}>booked</Text>
            <View style={{ backgroundColor: colors.surface, borderRadius: 18, paddingVertical: 14, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.textPrimary }} numberOfLines={1}>
                  {hero.name}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }} numberOfLines={1}>
                  {hero.categories[0]} · Booked · {hero.payments.filter((p) => !p.paid).length} payment{hero.payments.filter((p) => !p.paid).length === 1 ? '' : 's'} left
                </Text>
              </View>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success }} />
            </View>
          </Pressable>
        )}

        <SectionHeader label={category === 'All' ? 'All vendors' : category} meta="hold to remove" />
        {filtered.length === 0 ? (
          <EmptyState icon="storefront-outline" title="No vendors yet" subtitle="Tap + to add one." />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6 }}>
            {filtered.map((v) => {
              const cat = v.categories[0];
              const color = cat ? VENDOR_CATEGORY_COLOR[cat] : colors.primary;
              const sub = v.booked
                ? v.contractUri
                  ? 'Booked · contract on file'
                  : `Booked · ${v.quotes.length} quote${v.quotes.length === 1 ? '' : 's'}`
                : v.quotes.length
                ? `Not booked · ${v.quotes.length} quote${v.quotes.length === 1 ? '' : 's'}`
                : 'Not booked';
              return (
                <Pressable
                  key={v.id}
                  onPress={() => navigation.navigate('VendorDetail', { vendorId: v.id })}
                  onLongPress={() => confirmDelete(v.id, v.name)}
                  accessibilityRole="button"
                  accessibilityLabel={v.name}
                  style={[{ width: '47%', backgroundColor: colors.surface, borderRadius: 20, padding: spacing.md }, shadows.card]}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase', color }} numberOfLines={1}>
                      {v.categories.join(' · ')}
                    </Text>
                    <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: v.booked ? colors.success : colors.disabled }} />
                  </View>
                  <Text style={{ fontSize: 15, fontWeight: '500', color: colors.textPrimary, marginTop: 12 }} numberOfLines={2}>
                    {v.name}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 3 }} numberOfLines={1}>
                    {sub}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Fab onPress={() => setSheetOpen(true)} accessibilityLabel="Add vendor" label="Add vendor" />
      <AddVendorSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </SafeAreaView>
  );
}
