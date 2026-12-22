import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, Alert, Platform, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Contacts from 'expo-contacts/legacy';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Avatar } from '../../components/Avatar';
import { EmptyState } from '../../components/EmptyState';
import { Fab } from '../../components/Fab';
import { BottomSheet } from '../../components/BottomSheet';
import { TextField } from '../../components/TextField';
import { Select } from '../../components/Select';
import { Button } from '../../components/Button';
import { SectionHeader } from '../../components/SectionHeader';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useBridalParty } from '../../storage/repositories/useBridalParty';
import { BridalPartyMember, BridalPartyRole } from '../../storage/types';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'BridalParty'>;

const ROLES: BridalPartyRole[] = ['Maid of Honor', 'Best Man', 'Bridesmaid', 'Groomsman', 'Mother', 'Father', 'Flower Girl', 'Ring Bearer'];

export function BridalPartyScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { members, addMember, updateMember, deleteMember } = useBridalParty();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [role, setRole] = useState<BridalPartyRole>('Bridesmaid');
  const [brief, setBrief] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [phone, setPhone] = useState('');

  const openAdd = () => {
    setEditingId(null);
    setName('');
    setRole('Bridesmaid');
    setBrief('');
    setPhotoUri(null);
    setPhone('');
    setSheetOpen(true);
  };

  const openEdit = (id: string) => {
    const m = members.find((mm) => mm.id === id);
    if (!m) return;
    setEditingId(id);
    setName(m.name);
    setRole(m.role);
    setBrief(m.missionBrief);
    setPhotoUri(m.photoUri);
    setPhone(m.phone);
    setSheetOpen(true);
  };

  const submit = () => {
    if (!name.trim()) return;
    if (editingId) {
      updateMember(editingId, { name: name.trim(), role, missionBrief: brief, photoUri, phone: phone.trim() });
    } else {
      addMember(name.trim(), role, brief, photoUri, phone.trim());
    }
    setSheetOpen(false);
  };

  const pickPhotoFromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6, allowsEditing: true, aspect: [1, 1] });
    if (!result.canceled && result.assets[0]) setPhotoUri(result.assets[0].uri);
  };

  const importFromContacts = async () => {
    try {
      if (Platform.OS === 'android') {
        const perm = await Contacts.requestPermissionsAsync();
        if (!perm.granted) return;
      }
      const picked = await Contacts.presentContactPickerAsync();
      if (!picked) return;
      // The picker itself sometimes returns a bare-bones contact (no image,
      // occasionally no formatted name) — re-fetch by id with explicit
      // fields so the photo/name reliably come through on both platforms.
      const full = await Contacts.getContactByIdAsync(picked.id, [
        Contacts.Fields.Name,
        Contacts.Fields.FirstName,
        Contacts.Fields.LastName,
        Contacts.Fields.Image,
        Contacts.Fields.PhoneNumbers,
      ]);
      const contact = full ?? picked;
      const resolvedName = contact.name || [contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'Unknown';
      setName(resolvedName);
      setPhotoUri(contact.image?.uri ?? null);
      setPhone(contact.phoneNumbers?.[0]?.number ?? '');
      setSheetOpen(true);
    } catch {
      Alert.alert('Could not import contact', 'Please try again or add this person manually.');
    }
  };

  const sendMissionBriefOnWhatsApp = async (member: BridalPartyMember) => {
    const digits = member.phone.replace(/\D/g, '');
    if (!digits) {
      Alert.alert('No phone number', `Add a phone number for ${member.name} to open their WhatsApp chat directly.`);
      return;
    }
    const text = member.missionBrief.trim()
      ? `Hey ${member.name}! Your mission as ${member.role}: ${member.missionBrief}`
      : `Hey ${member.name}!`;
    // Opens WhatsApp directly to this person's chat, prefilled with the
    // message — phone must be full international digits, no "+", spaces, or dashes.
    const url = `whatsapp://send?phone=${digits}&text=${encodeURIComponent(text)}`;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('WhatsApp not found', 'Install WhatsApp to message this person.');
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Bridal party" subtitle={`${members.length} ${members.length === 1 ? 'person' : 'people'}`} onBack={() => navigation.goBack()} rightLabel="Import contacts" onRightPress={importFromContacts} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 130 }}>
        <SectionHeader label="The party" meta="long-press to remove" />
        {members.length === 0 ? (
          <EmptyState icon="people-outline" title="No one added yet" subtitle="Tap + to build your bridal party roster." />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6 }}>
            {members.map((m) => {
              const hasPhone = !!m.phone.replace(/\D/g, '');
              return (
                <Pressable
                  key={m.id}
                  onPress={() => openEdit(m.id)}
                  onLongPress={() =>
                    Alert.alert('Remove', `Remove ${m.name}?`, [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Remove', style: 'destructive', onPress: () => deleteMember(m.id) },
                    ])
                  }
                  accessibilityRole="button"
                  accessibilityLabel={m.name}
                  style={[{ width: '47%', backgroundColor: colors.surface, borderRadius: 20, paddingTop: spacing.md + 2, paddingHorizontal: spacing.md, paddingBottom: spacing.md, alignItems: 'center' }, shadows.card]}
                >
                  <Pressable
                    onPress={() => sendMissionBriefOnWhatsApp(m)}
                    accessibilityRole="button"
                    accessibilityLabel={`Send ${m.name}'s mission brief on WhatsApp`}
                    hitSlop={8}
                    style={{ position: 'absolute', top: 12, right: 12, width: 28, height: 28, borderRadius: 14, backgroundColor: hasPhone ? colors.successLight : colors.divider, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Ionicons name="chatbubble-ellipses-outline" size={14} color={hasPhone ? '#4E5C47' : colors.textTertiary} />
                  </Pressable>
                  <Avatar name={m.name} photoUri={m.photoUri} size={60} />
                  <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary, marginTop: 10, textAlign: 'center' }} numberOfLines={1}>
                    {m.name}
                  </Text>
                  <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, color: colors.primary, marginTop: 2 }}>{m.role}</Text>
                  <Text style={{ fontSize: 11, color: m.missionBrief.trim() ? colors.textSecondary : colors.textTertiary, marginTop: 8, lineHeight: 15, textAlign: 'center' }} numberOfLines={2}>
                    {m.missionBrief.trim() || `No mission brief yet${hasPhone ? '' : ' · no phone'}`}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
      <Fab onPress={openAdd} accessibilityLabel="Add bridal party member" label="Add member" />

      <BottomSheet visible={sheetOpen} onClose={() => setSheetOpen(false)}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>{editingId ? 'Edit member' : 'New member'}</Text>

        <View style={{ alignItems: 'center', marginBottom: spacing.md }}>
          <Pressable onPress={pickPhotoFromLibrary} accessibilityRole="button" accessibilityLabel="Add photo">
            <Avatar name={name || '?'} photoUri={photoUri} size={72} />
            <View style={{ position: 'absolute', right: -2, bottom: -2, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.surface }}>
              <Ionicons name="camera" size={13} color={colors.background} />
            </View>
          </Pressable>
          <Button label="Import from contacts" variant="tertiary" onPress={importFromContacts} style={{ marginTop: spacing.xs }} />
        </View>

        <TextField label="Name" value={name} onChangeText={setName} />
        <TextField label="Phone (for WhatsApp)" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+1 555 123 4567" />
        <Select label="Role" value={role} options={ROLES.map((r) => ({ label: r, value: r }))} onChange={(v) => setRole(v as BridalPartyRole)} />
        <TextField label="Mission brief" value={brief} onChangeText={setBrief} placeholder="e.g. Organize the bachelor party and hold the rings" multiline />
        <Button label={editingId ? 'Save' : 'Add member'} onPress={submit} disabled={!name.trim()} fullWidth style={{ marginBottom: spacing.lg }} />
      </BottomSheet>
    </SafeAreaView>
  );
}
