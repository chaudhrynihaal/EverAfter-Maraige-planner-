import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { Guest, SeatingTable } from '../../storage/types';
import { seatWeightOf, seatedWeight, occupancyOf, Occupancy } from '../../storage/seatingUtils';

interface SeatingModePanelProps {
  table: SeatingTable | null;
  seatedGuests: Guest[];
  unseatedCount: number;
  onUnassign: (guestId: string) => void;
  onOpenPicker: () => void;
}

function occupancyColors(occupancy: Occupancy, colors: ReturnType<typeof useTheme>['colors']) {
  switch (occupancy) {
    case 'full':
      return { fg: colors.success, bg: colors.successLight };
    case 'over':
      return { fg: '#A83A2F', bg: '#F7E3E0' };
    case 'partial':
      return { fg: colors.warning, bg: colors.warningLight };
    default:
      return { fg: colors.textTertiary, bg: colors.divider };
  }
}

// The Seating-mode counterpart to the Layout-mode canvas + add-element
// chips — this is where guest assignment actually lives now, focused on
// one table at a time instead of a giant flat list. See GuestPickerSheet
// for the searchable "assign more" flow this opens into.
export function SeatingModePanel({ table, seatedGuests, unseatedCount, onUnassign, onOpenPicker }: SeatingModePanelProps) {
  const { colors, spacing } = useTheme();

  if (!table) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl }}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.textPrimary, textAlign: 'center' }}>
          Tap a table to manage its guests
        </Text>
        {unseatedCount > 0 && (
          <View style={{ backgroundColor: colors.warningLight, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, marginTop: spacing.md }}>
            <Text style={{ fontSize: 12.5, color: '#7A5A24', fontFamily: fonts.sansMedium }}>
              {unseatedCount} guest{unseatedCount === 1 ? '' : 's'} unassigned
            </Text>
          </View>
        )}
      </View>
    );
  }

  const capacity = table.capacity ?? 0;
  const seated = seatedWeight(seatedGuests);
  const occupancy = occupancyOf(seated, capacity);
  const { fg, bg } = occupancyColors(occupancy, colors);
  const pct = capacity > 0 ? Math.min(1, seated / capacity) : seated > 0 ? 1 : 0;
  const free = Math.max(0, capacity - seated);

  return (
    <View style={{ flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 21, color: colors.textPrimary }}>{table.label}</Text>
        <View style={{ backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}>
          <Text style={{ fontSize: 11.5, fontFamily: fonts.sansMedium, color: fg }}>
            {seated} / {capacity}
          </Text>
        </View>
      </View>

      <View style={{ height: 6, borderRadius: 999, backgroundColor: colors.divider, marginTop: 10, marginBottom: spacing.md, overflow: 'hidden' }}>
        <View style={{ width: `${pct * 100}%`, height: '100%', backgroundColor: fg }} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 4 }}>
        {seatedGuests.length === 0 ? (
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>No one seated here yet.</Text>
        ) : (
          seatedGuests.map((g) => (
            <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6 }}>
              <Text style={{ flex: 1, fontSize: 14, color: colors.textPrimary }}>
                {g.fullName}
                {g.hasPlusOne && g.plusOneName ? ` + ${g.plusOneName}` : ''}
              </Text>
              <Pressable onPress={() => onUnassign(g.id)} accessibilityRole="button" accessibilityLabel={`Remove ${g.fullName} from this table`} hitSlop={8}>
                <Ionicons name="close" size={16} color={colors.textTertiary} />
              </Pressable>
            </View>
          ))
        )}
      </ScrollView>

      <View style={{ paddingVertical: spacing.md }}>
        <Pressable
          onPress={onOpenPicker}
          accessibilityRole="button"
          accessibilityLabel="Assign guests to this table"
          style={{ height: 48, borderRadius: 999, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.background }}>
            {free > 0 ? `Assign ${free} more guest${free === 1 ? '' : 's'}` : 'Manage guests'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
