import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Chip } from '../../components/Chip';
import { GuestRow } from '../../components/GuestRow';
import { EmptyState } from '../../components/EmptyState';
import { Fab } from '../../components/Fab';
import { Avatar } from '../../components/Avatar';
import { QuickNav } from '../../components/QuickNav';
import { SectionHeader } from '../../components/SectionHeader';
import { SyncBadge } from '../../components/SyncBadge';
import { InlineNotice } from '../../components/InlineNotice';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, rsvpColors } from '../../theme/tokens';
import { useGuests } from '../../storage/repositories/useGuests';
import { useProfile } from '../../storage/repositories/useProfile';
import { useCouplePhoto } from '../../storage/repositories/useCouplePhoto';
import { RsvpStatus } from '../../storage/types';
import { AddGuestSheet } from './AddGuestSheet';
import { ImportContactsSheet } from './ImportContactsSheet';
import { GuestsStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<GuestsStackParamList, 'GuestList'>;

const FILTERS: (RsvpStatus | 'All')[] = ['All', 'Accepted', 'Pending', 'Declined', 'Waiting'];
const STATUSES: RsvpStatus[] = ['Accepted', 'Pending', 'Declined', 'Waiting'];

export function GuestListScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { guests, importGuests, deleteGuest, rsvpCounts } = useGuests();
  const { profile } = useProfile();
  const heroPhoto = useCouplePhoto();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RsvpStatus | 'All'>('All');
  const [addOpen, setAddOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmingBulk, setConfirmingBulk] = useState(false);

  const filtered = useMemo(
    () =>
      guests
        .filter((g) => (filter === 'All' ? true : g.rsvpStatus === filter))
        .filter((g) => g.fullName.toLowerCase().includes(search.toLowerCase())),
    [guests, search, filter]
  );

  const confirmDelete = (id: string, name: string) => {
    Alert.alert('Remove guest?', `${name} will be removed permanently.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => deleteGuest(id) },
    ]);
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelectedIds(new Set());
    setConfirmingBulk(false);
  };

  const toggleSelected = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const deleteSelected = () => {
    selectedIds.forEach((id) => deleteGuest(id));
    exitSelectMode();
  };

  const count = selectedIds.size;
  const coupleName = [profile.partner1Name, profile.partner2Name].filter(Boolean).join(' ');
  const tabs = navigation.getParent() as any;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 130 }}>
        {selectMode ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 56, marginTop: spacing.xs }}>
            <Pressable
              onPress={exitSelectMode}
              accessibilityRole="button"
              accessibilityLabel="Exit select mode"
              style={[{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, shadows.card]}
            >
              <Ionicons name="chevron-back" size={20} color={colors.textPrimary} />
            </Pressable>
            <Text style={{ flex: 1, fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>{count} selected</Text>
            <Pressable
              onPress={() => count > 0 && setConfirmingBulk(true)}
              disabled={count === 0}
              accessibilityRole="button"
              accessibilityLabel="Delete selected guests"
              style={{ height: 44, paddingHorizontal: 18, borderRadius: 999, backgroundColor: count === 0 ? colors.disabled : colors.secondary, flexDirection: 'row', alignItems: 'center', gap: 8 }}
            >
              <Ionicons name="trash-outline" size={16} color={colors.background} />
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.background }}>Delete</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, height: 56, marginTop: spacing.xs }}>
            <View style={[{ flex: 1, height: 44, borderRadius: 999, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.md }, shadows.card]}>
              <Ionicons name="search" size={18} color={colors.textSecondary} />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search guests"
                placeholderTextColor={colors.textTertiary}
                style={{ flex: 1, fontSize: 14, color: colors.textPrimary }}
              />
            </View>
            <Pressable
              onPress={() => tabs?.navigate('SettingsTab', { screen: 'Settings' })}
              accessibilityRole="button"
              accessibilityLabel="Open settings"
              style={[{ borderRadius: 22 }, shadows.card]}
            >
              <Avatar name={coupleName || 'You'} photoUri={heroPhoto} size={44} />
            </Pressable>
          </View>
        )}

        <QuickNav
          items={[
            { label: 'Invitations', icon: 'mail-outline', onPress: () => navigation.navigate('InviteGenerator', undefined) },
            { label: 'Import', icon: 'person-add-outline', onPress: () => setImportOpen(true) },
            { label: 'Select', icon: 'checkmark-circle-outline', active: selectMode, onPress: () => (selectMode ? exitSelectMode() : setSelectMode(true)) },
            { label: 'Seating', icon: 'apps-outline', onPress: () => tabs?.navigate('PlanningTab', { screen: 'Seating' }) },
          ]}
        />

        {confirmingBulk && (
          <InlineNotice
            message={`Remove ${count} guest${count === 1 ? '' : 's'}? They'll be removed permanently.`}
            actions={[
              { label: 'Cancel', onPress: () => setConfirmingBulk(false) },
              { label: 'Remove', onPress: deleteSelected },
            ]}
          />
        )}

        <View style={[{ backgroundColor: colors.surface, borderRadius: 24, paddingTop: spacing.lg, paddingHorizontal: spacing.lg - 2, paddingBottom: spacing.lg - 4 }, shadows.hero]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <View>
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>Guest list</Text>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
                <Text style={{ fontFamily: fonts.serif, fontSize: 72, lineHeight: 72, letterSpacing: -2, color: colors.textPrimary }}>{guests.length}</Text>
                <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 18, color: colors.textSecondary }}>invited</Text>
              </View>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 30, lineHeight: 30, color: colors.success }}>{rsvpCounts.Accepted}</Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 4 }}>accepted</Text>
              <SyncBadge />
            </View>
          </View>
          <View style={{ flexDirection: 'row', height: 8, borderRadius: 999, overflow: 'hidden', marginTop: 18, gap: 2 }}>
            {STATUSES.map((s) => (rsvpCounts[s] > 0 ? <View key={s} style={{ flex: rsvpCounts[s], backgroundColor: rsvpColors[s] }} /> : null))}
            {guests.length === 0 && <View style={{ flex: 1, backgroundColor: colors.divider }} />}
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12 }}>
            {STATUSES.map((s) => (
              <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: rsvpColors[s] }} />
                <Text style={{ fontSize: 11, color: '#5C524B' }}>
                  {s} {rsvpCounts[s]}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.lg - 2, marginHorizontal: -spacing.lg, paddingLeft: spacing.lg, flexGrow: 0 }} contentContainerStyle={{ paddingRight: spacing.lg }}>
          {FILTERS.map((f) => (
            <Chip key={f} label={`${f}  ${f === 'All' ? guests.length : rsvpCounts[f]}`} selected={filter === f} onPress={() => setFilter(f)} />
          ))}
        </ScrollView>

        <SectionHeader label={filter === 'All' ? 'Guests' : filter} meta={selectMode ? 'tap to select' : 'hold to remove'} />
        {filtered.length === 0 ? (
          <EmptyState icon="people-outline" title="No guests here yet" subtitle="Try another filter or add a guest." />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6 }}>
            {filtered.map((g) => (
              <View key={g.id} style={{ width: '47%' }}>
                <GuestRow
                  guest={g}
                  selectable={selectMode}
                  selected={selectedIds.has(g.id)}
                  onPress={() => (selectMode ? toggleSelected(g.id) : navigation.navigate('GuestDetail', { guestId: g.id }))}
                  onLongPress={() => !selectMode && confirmDelete(g.id, g.fullName)}
                />
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {!selectMode && <Fab onPress={() => setAddOpen(true)} accessibilityLabel="Add guest" label="Add guest" />}
      <AddGuestSheet visible={addOpen} onClose={() => setAddOpen(false)} />
      <ImportContactsSheet visible={importOpen} onClose={() => setImportOpen(false)} onImport={importGuests} />
    </SafeAreaView>
  );
}
