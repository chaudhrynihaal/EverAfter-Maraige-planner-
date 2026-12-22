import React, { useState } from 'react';
import { Text } from 'react-native';
import { BottomSheet } from '../../components/BottomSheet';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useGuests } from '../../storage/repositories/useGuests';

export function AddGuestSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, spacing } = useTheme();
  const { addGuest } = useGuests();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const submit = () => {
    if (!name.trim()) return;
    addGuest({ fullName: name.trim(), email: email.trim(), phone: phone.trim() });
    setName('');
    setEmail('');
    setPhone('');
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: 6 }}>New guest</Text>
      <Text style={{ fontSize: 13, color: colors.textSecondary, marginBottom: spacing.md }}>RSVP, meal and seating come later in their profile.</Text>
      <TextField label="Full name" value={name} onChangeText={setName} placeholder="e.g. Taylor Reed" />
      <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" placeholder="Optional" />
      <TextField label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Optional" />
      <Button label="Add guest" onPress={submit} disabled={!name.trim()} fullWidth style={{ marginBottom: spacing.lg }} />
    </BottomSheet>
  );
}
