import React, { useMemo, useState } from 'react';
import { View, Text, TextInput, Pressable, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../../components/BottomSheet';
import { Chip } from '../../components/Chip';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { Guest, SeatingTable } from '../../storage/types';
import { seatWeightOf } from '../../storage/seatingUtils';

type Filter = 'unseated' | 'all' | 'Accepted' | 'Pending' | 'Declined';

interface GuestPickerSheetProps {
  visible: boolean;
  onClose: () => void;
  table: SeatingTable | null;
  guests: Guest[];
  onToggleAssign: (guestId: string, assign: boolean) => void;
}

// Replaces what used to be a single flat, unfiltered checklist of every
// accepted guest re-rendered inside every table's sheet — the thing that
// made this module fall apart past a couple dozen guests. Search + filter +
// a per-guest seat weight (a plus-one takes two seats, not one) so it still
// works at 300 guests, not just 30.
export function GuestPickerSheet({ visible, onClose, table, guests, onToggleAssign }: GuestPickerSheetProps) {
  const { colors, spacing } = useTheme();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('unseated');

  const eligible = useMemo(() => guests.filter((g) => g.rsvpStatus !== 'Declined' || filter === 'Declined' || filter === 'all'), [guests, filter]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return eligible
      .filter((g) => {
        if (filter === 'unseated') return !g.tableId;
        if (filter === 'all') return true;
        return g.rsvpStatus === filter;
      })
      .filter((g) => !q || g.fullName.toLowerCase().includes(q))
      .sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [eligible, filter, query]);

  if (!table) return null;
  const capacity = table.capacity ?? 0;

  return (
    <BottomSheet visible={visible} onClose={onClose} fixed maxHeightRatio={0.85}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, marginBottom: spacing.md }}>
        Assign guests · {table.label}
      </Text>

      <View style={{ flexDirection: 'row', alignItems: 'center', height: 44, borderRadius: 12, backgroundColor: colors.background, paddingHorizontal: 14, marginBottom: spacing.sm }}>
        <Ionicons name="search" size={16} color={colors.textTertiary} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search guests…"
          placeholderTextColor={colors.textTertiary}
          style={{ flex: 1, marginLeft: 10, fontSize: 14, color: colors.textPrimary, padding: 0 }}
          autoCapitalize="words"
          autoCorrect={false}
        />
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: spacing.xs }}>
        <Chip label="Unseated" selected={filter === 'unseated'} onPress={() => setFilter('unseated')} sheet />
        <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} sheet />
        <Chip label="Accepted" selected={filter === 'Accepted'} onPress={() => setFilter('Accepted')} sheet />
        <Chip label="Pending" selected={filter === 'Pending'} onPress={() => setFilter('Pending')} sheet />
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(g) => g.id}
        style={{ maxHeight: 360 }}
        contentContainerStyle={{ paddingVertical: spacing.xs }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <Text style={{ fontSize: 13, color: colors.textSecondary, paddingVertical: spacing.md, textAlign: 'center' }}>
            {query ? 'No guests match that search.' : 'No guests in this filter.'}
          </Text>
        }
        renderItem={({ item: g }) => {
          const isHere = g.tableId === table.id;
          const weight = seatWeightOf(g);
          return (
            <Pressable
              onPress={() => onToggleAssign(g.id, !isHere)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isHere }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}
            >
              <View
                style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  backgroundColor: isHere ? colors.secondary : 'transparent',
                  borderWidth: isHere ? 0 : 1.5,
                  borderColor: colors.disabled,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {isHere && <Ionicons name="checkmark" size={12} color={colors.background} />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 14, color: colors.textPrimary }}>
                  {g.fullName}
                  {g.hasPlusOne && g.plusOneName ? ` + ${g.plusOneName}` : ''}
                </Text>
                {!isHere && !!g.tableId && <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 1 }}>seated elsewhere</Text>}
              </View>
              {weight > 1 && (
                <Text style={{ fontSize: 11, color: colors.textTertiary, fontFamily: fonts.sansMedium }}>2 seats</Text>
              )}
            </Pressable>
          );
        }}
      />

      <Text style={{ fontSize: 11, color: colors.textTertiary, textAlign: 'center', marginTop: spacing.xs, marginBottom: spacing.sm }}>
        Table capacity {capacity} — plus-ones count as two seats.
      </Text>

      <Button label="Done" onPress={onClose} fullWidth style={{ marginBottom: spacing.sm }} />
    </BottomSheet>
  );
}
