import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, ScrollView, Linking } from 'react-native';
import * as Contacts from 'expo-contacts/legacy';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../../components/BottomSheet';
import { ListRow } from '../../components/ListRow';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';

interface PickedContact {
  id: string;
  name: string;
  email?: string;
  phone?: string;
}

interface ImportContactsSheetProps {
  visible: boolean;
  onClose: () => void;
  onImport: (contacts: { name: string; email?: string; phone?: string }[]) => void;
}

// Lets the couple browse their device contacts and check off exactly who
// they want on the guest list, rather than blindly dumping in a batch of
// contacts — nothing is imported until they explicitly select people and
// confirm.
export function ImportContactsSheet({ visible, onClose, onImport }: ImportContactsSheetProps) {
  const { colors, spacing, radii, shadows } = useTheme();
  const [loading, setLoading] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [contacts, setContacts] = useState<PickedContact[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!visible) return;
    setSelected(new Set());
    setSearch('');
    setContacts([]);
    setPermissionDenied(false);
    (async () => {
      setLoading(true);
      const perm = await Contacts.requestPermissionsAsync();
      if (!perm.granted) {
        setLoading(false);
        setPermissionDenied(true);
        return;
      }
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.Emails, Contacts.Fields.PhoneNumbers],
        sort: Contacts.SortTypes.FirstName,
      });
      setContacts(
        data
          .filter((c) => !!c.id && !!c.name)
          .map((c) => ({
            id: c.id as string,
            name: c.name as string,
            email: c.emails?.[0]?.email,
            phone: c.phoneNumbers?.[0]?.number,
          }))
      );
      setLoading(false);
    })();
  }, [visible]);

  const filtered = useMemo(
    () => contacts.filter((c) => c.name.toLowerCase().includes(search.toLowerCase())),
    [contacts, search]
  );

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const confirm = () => {
    const picked = contacts
      .filter((c) => selected.has(c.id))
      .map(({ name, email, phone }) => ({ name, email, phone }));
    if (picked.length) onImport(picked);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} fixed maxHeightRatio={0.9}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>From your contacts</Text>

      <View
        style={[
          {
            flexDirection: 'row',
            alignItems: 'center',
            height: 44,
            backgroundColor: colors.background,
            borderRadius: radii.pill,
            paddingHorizontal: spacing.md,
            marginBottom: spacing.sm,
          },
        ]}
      >
        <Ionicons name="search" size={18} color={colors.textSecondary} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search contacts"
          placeholderTextColor={colors.textTertiary}
          style={{ flex: 1, marginLeft: spacing.sm, color: colors.textPrimary, fontSize: 14 }}
        />
      </View>

      {permissionDenied ? (
        <View style={{ backgroundColor: colors.warningLight, borderRadius: radii.md, padding: spacing.md }}>
          <Text style={{ color: '#7A5A24', fontSize: 12, lineHeight: 18 }}>
            <Text style={{ fontWeight: '700' }}>The Wedding Journal needs access to your contacts.</Text>{' '}
            <Text style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openSettings()}>
              Open Settings
            </Text>
          </Text>
        </View>
      ) : loading ? (
        <View style={{ gap: spacing.sm }}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.md - 2, padding: spacing.md, gap: spacing.md }, shadows.card]}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.divider }} />
              <View style={{ flex: 1, gap: 6 }}>
                <View style={{ height: 12, borderRadius: 6, backgroundColor: colors.divider, width: '50%' }} />
                <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.divider, width: '35%' }} />
              </View>
            </View>
          ))}
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState icon="people-outline" title="No contacts found" subtitle="Try a different search." />
      ) : (
        <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
          {filtered.map((c, i) => {
            const isSelected = selected.has(c.id);
            return (
              <ListRow
                key={c.id}
                title={c.name}
                subtitle={c.phone || c.email || undefined}
                left={<Avatar name={c.name} size={40} />}
                right={
                  isSelected ? (
                    <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="checkmark" size={12} color={colors.background} />
                    </View>
                  ) : (
                    <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.divider }} />
                  )
                }
                onPress={() => toggle(c.id)}
                last={i === filtered.length - 1}
              />
            );
          })}
        </ScrollView>
      )}

      <Button
        label={selected.size ? `Import ${selected.size} guest${selected.size === 1 ? '' : 's'}` : 'Import selected'}
        onPress={confirm}
        disabled={selected.size === 0}
        fullWidth
        style={{ marginTop: spacing.md, marginBottom: spacing.lg }}
      />
    </BottomSheet>
  );
}
