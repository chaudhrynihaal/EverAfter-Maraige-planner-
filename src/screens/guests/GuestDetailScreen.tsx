import React, { useState } from 'react';
import { View, Text, Pressable, Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { TextField } from '../../components/TextField';
import { Chip } from '../../components/Chip';
import { Avatar } from '../../components/Avatar';
import { RsvpDot } from '../../components/RsvpDot';
import { Toggle } from '../../components/Toggle';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, rsvpColors } from '../../theme/tokens';
import { useGuests } from '../../storage/repositories/useGuests';
import { useSeating } from '../../storage/repositories/useSeating';
import { RsvpStatus, MealChoice } from '../../storage/types';
import { GuestsStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<GuestsStackParamList, 'GuestDetail'>;

const RSVP_OPTIONS: RsvpStatus[] = ['Accepted', 'Pending', 'Declined', 'Waiting'];
const MEAL_OPTIONS: Exclude<MealChoice, null>[] = ['Beef', 'Chicken', 'Vegan', 'Gluten-Free', 'Kids Meal'];

export function GuestDetailScreen({ route, navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { guests, updateGuest, deleteGuest, claimAvailablePlusOne, availablePlusOnes } = useGuests();
  const { tables } = useSeating();
  const [conflictSheetOpen, setConflictSheetOpen] = useState(false);

  const guest = guests.find((g) => g.id === route.params.guestId);
  if (!guest) {
    return (
      <Screen>
        <Header title="Guest" onBack={() => navigation.goBack()} />
        <Text style={{ color: colors.textSecondary }}>This guest was removed.</Text>
      </Screen>
    );
  }

  const table = tables.find((t) => t.id === guest.tableId);
  const claimablePlusOnes = availablePlusOnes.filter((g) => g.id !== guest.id);
  const otherGuests = guests.filter((g) => g.id !== guest.id);

  const confirmDelete = () => {
    Alert.alert('Remove guest?', `${guest.fullName} will be removed permanently.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          deleteGuest(guest.id);
          navigation.goBack();
        },
      },
    ]);
  };

  const metaBits = [table?.label ? `Table ${table.label}` : null, guest.mealChoice, guest.hasPlusOne ? 'Plus-one' : null].filter(Boolean);

  return (
    <Screen>
      <Header title="Guest" subtitle="Saved automatically" onBack={() => navigation.goBack()} rightLabel="Delete" rightDanger onRightPress={confirmDelete} />

      <Card style={{ alignItems: 'center', paddingTop: spacing.lg + 2, marginBottom: spacing.lg }}>
        <View style={{ position: 'relative' }}>
          <Avatar name={guest.fullName} size={88} />
          <View style={{ position: 'absolute', right: 2, bottom: 2 }}>
            <View style={{ borderRadius: 10, backgroundColor: colors.surface, padding: 2 }}>
              <RsvpDot status={guest.rsvpStatus} size={16} />
            </View>
          </View>
        </View>
        <Text style={{ fontFamily: fonts.serif, fontSize: 28, lineHeight: 30, color: colors.textPrimary, marginTop: spacing.sm + 2 }}>{guest.fullName}</Text>
        {metaBits.length > 0 && <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>{metaBits.join(' · ')}</Text>}
        <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', marginTop: spacing.md, flexWrap: 'wrap' }}>
          {RSVP_OPTIONS.map((s) => {
            const selected = guest.rsvpStatus === s;
            return (
              <Pressable
                key={s}
                onPress={() => updateGuest(guest.id, { rsvpStatus: s })}
                style={{
                  height: 34,
                  paddingHorizontal: 14,
                  borderRadius: 999,
                  backgroundColor: selected ? rsvpColors[s] : colors.background,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: selected ? '#FFFFFF' : colors.textPrimary }}>{s}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <SectionHeader label="Contact" />
      <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
        <View style={{ flex: 1 }}>
          <TextField label="Email" value={guest.email} onChangeText={(v) => updateGuest(guest.id, { email: v })} keyboardType="email-address" autoCapitalize="none" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Phone" value={guest.phone} onChangeText={(v) => updateGuest(guest.id, { phone: v })} keyboardType="phone-pad" />
        </View>
      </View>
      <TextField label="Address" value={guest.address} onChangeText={(v) => updateGuest(guest.id, { address: v })} />

      <SectionHeader label="Meal" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.md }}>
        {MEAL_OPTIONS.map((m) => (
          <Chip key={m} label={m} selected={guest.mealChoice === m} onPress={() => updateGuest(guest.id, { mealChoice: m })} />
        ))}
      </View>

      <Toggle
        value={guest.hasPlusOne}
        onChange={(v) => updateGuest(guest.id, { hasPlusOne: v, plusOneName: v ? guest.plusOneName : null })}
        accessibilityLabel="Has plus one"
        label="Plus-one"
        sub="Turning off clears the name"
      />
      {guest.hasPlusOne && (
        <View style={{ marginTop: spacing.md }}>
          <TextField label="Plus-one name" value={guest.plusOneName ?? ''} onChangeText={(v) => updateGuest(guest.id, { plusOneName: v })} />
        </View>
      )}

      {!guest.hasPlusOne && claimablePlusOnes.length > 0 && (
        <View style={{ backgroundColor: colors.successLight, borderRadius: 20, padding: spacing.md, marginTop: spacing.md }}>
          {claimablePlusOnes.map((g) => (
            <Pressable key={g.id} onPress={() => claimAvailablePlusOne(g.id, guest.id)}>
              <Text style={{ color: '#4E5C47', fontSize: 13, lineHeight: 19 }}>
                <Text style={{ fontWeight: '700' }}>Available plus-one:</Text> {g.plusOneName} hasn't named theirs — <Text style={{ textDecorationLine: 'underline' }}>claim it</Text>.
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      <SectionHeader label="Gift" />
      <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
        <View style={{ flex: 1 }}>
          <TextField label="Item" value={guest.giftItem} onChangeText={(v) => updateGuest(guest.id, { giftItem: v })} />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label="Value"
            value={guest.giftValue != null ? String(guest.giftValue) : ''}
            onChangeText={(v) => updateGuest(guest.id, { giftValue: v ? parseFloat(v) : null })}
            keyboardType="decimal-pad"
          />
        </View>
      </View>
      <Toggle value={guest.thankYouSent} onChange={(v) => updateGuest(guest.id, { thankYouSent: v })} accessibilityLabel="Thank you sent" label="Thank-you note sent" />

      <SectionHeader label="Seating" />
      <View style={{ flexDirection: 'row', gap: spacing.sm + 2, marginBottom: spacing.lg }}>
        <Card style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.textSecondary }}>Assigned</Text>
          <Text style={{ fontFamily: fonts.serif, fontSize: 26, color: colors.textPrimary, marginTop: 10 }}>{table ? table.label : 'None'}</Text>
          <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>read-only · set in Seating</Text>
        </Card>
        <Pressable style={{ flex: 1 }} onPress={() => setConflictSheetOpen(true)} accessibilityRole="button" accessibilityLabel="Edit do-not-seat-with list">
          <Card>
            <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: colors.textSecondary }}>
              Do not seat with
            </Text>
            <Text style={{ fontFamily: fonts.serif, fontSize: 26, color: colors.textPrimary, marginTop: 10 }}>{guest.doNotSeatWith.length}</Text>
            <Text style={{ fontSize: 11, color: colors.primary, fontWeight: '600', marginTop: 4 }}>Edit list →</Text>
          </Card>
        </Pressable>
      </View>

      <Button label="Send save-the-date" onPress={() => navigation.navigate('InviteGenerator', { guestId: guest.id })} fullWidth style={{ marginBottom: spacing.lg }} />

      <BottomSheet visible={conflictSheetOpen} onClose={() => setConflictSheetOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>Do Not Seat With</Text>
        {otherGuests.map((g) => {
          const selected = guest.doNotSeatWith.includes(g.id);
          return (
            <Pressable
              key={g.id}
              onPress={() => {
                const next = selected ? guest.doNotSeatWith.filter((id) => id !== g.id) : [...guest.doNotSeatWith, g.id];
                updateGuest(guest.id, { doNotSeatWith: next });
              }}
              style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: spacing.sm }}
            >
              <Text style={{ color: colors.textPrimary }}>{g.fullName}</Text>
              <Ionicons name={selected ? 'checkbox' : 'square-outline'} size={20} color={colors.primary} />
            </Pressable>
          );
        })}
      </BottomSheet>
    </Screen>
  );
}

function SectionHeader({ label }: { label: string }) {
  const { colors, spacing } = useTheme();
  return (
    <View style={{ paddingTop: spacing.md, paddingBottom: spacing.sm }}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>{label}</Text>
    </View>
  );
}
