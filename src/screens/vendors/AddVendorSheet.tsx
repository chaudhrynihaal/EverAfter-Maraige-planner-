import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { BottomSheet } from '../../components/BottomSheet';
import { TextField } from '../../components/TextField';
import { Chip } from '../../components/Chip';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useVendors } from '../../storage/repositories/useVendors';
import { VendorCategory } from '../../storage/types';

const CATEGORIES: VendorCategory[] = ['Venue', 'Photographer', 'Caterer', 'Florist', 'Decor', 'DJ', 'Planner', 'Transport', 'Makeup', 'Other'];

export function AddVendorSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, spacing, typography } = useTheme();
  const { addVendor } = useVendors();
  const [name, setName] = useState('');
  const [categories, setCategories] = useState<VendorCategory[]>([]);
  const [phone, setPhone] = useState('');

  const toggleCategory = (c: VendorCategory) => {
    setCategories((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  };

  // Email and address aren't collected here — they can be filled in later
  // from the vendor's own detail screen.
  const submit = () => {
    if (!name.trim() || categories.length === 0) return;
    addVendor({ name: name.trim(), categories, email: '', phone: phone.trim(), address: '' });
    setName('');
    setCategories([]);
    setPhone('');
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md + 2 }}>New vendor</Text>
      <TextField label="Name" value={name} onChangeText={setName} placeholder="e.g. Bloom & Co. Florals" />

      <Text style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.sm }]}>Categories · pick one or more</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.sm }}>
        {CATEGORIES.map((c) => (
          <Chip key={c} label={c} sheet selected={categories.includes(c)} onPress={() => toggleCategory(c)} />
        ))}
      </View>

      <TextField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Optional" />
      <Button label="Add vendor" onPress={submit} disabled={!name.trim() || categories.length === 0} fullWidth style={{ marginBottom: spacing.lg }} />
    </BottomSheet>
  );
}
