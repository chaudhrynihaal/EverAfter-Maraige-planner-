import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { SeatingTable } from '../../storage/types';

interface TablePeekSheetProps {
  visible: boolean;
  onClose: () => void;
  table: SeatingTable | null;
  seatedCount: number;
  onSetCapacity: (capacity: number) => void;
  onOpenDetails: () => void;
  onRotate: () => void;
  onDuplicate: () => void;
  onManageGuests: () => void;
}

const KIND_LABEL: Record<string, string> = { table: 'Table', stage: 'Stage', sofa: 'Sofa' };

function QuickAction({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{ flex: 1, height: 44, borderRadius: 999, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}
    >
      <Ionicons name={icon} size={15} color={colors.textPrimary} />
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.textPrimary }}>{label}</Text>
    </Pressable>
  );
}

// The sheet that appears the instant you tap any table in Layout mode —
// identity, a quick capacity stepper, and the three actions people repeat
// (rotate, duplicate, manage who's seated here). Guest assignment itself
// lives in Seating mode now, not in a sheet like this one — a couple with
// 300 guests shouldn't re-scroll a flat checklist for every table (see
// "Manage guests" below, which jumps straight there for this table).
// Anything less common (rename, shape, precise resize, delete) is one tap
// further, behind "Edit details".
export function TablePeekSheet({
  visible,
  onClose,
  table,
  seatedCount,
  onSetCapacity,
  onOpenDetails,
  onRotate,
  onDuplicate,
  onManageGuests,
}: TablePeekSheetProps) {
  const { colors, spacing } = useTheme();
  if (!table) return null;

  const capacity = table.capacity ?? 0;
  const canSeatGuests = table.kind !== 'stage';
  const step = (delta: number) => onSetCapacity(Math.max(0, capacity + delta));
  const free = Math.max(0, capacity - seatedCount);
  const overBy = seatedCount - capacity;

  return (
    <BottomSheet visible={visible} onClose={onClose} fixed maxHeightRatio={0.6}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary }}>
          {table.kind === 'table' ? table.label : `${KIND_LABEL[table.kind] ?? 'Table'} · ${table.label}`}
        </Text>
        <Pressable onPress={onOpenDetails} accessibilityRole="button" accessibilityLabel="Edit table details" hitSlop={8}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary }}>Edit details</Text>
        </Pressable>
      </View>

      {canSeatGuests && (
        <>
          <View style={{ alignItems: 'center', marginTop: spacing.lg, marginBottom: spacing.sm }}>
            <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.textSecondary }}>Seats</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 26, marginTop: 12 }}>
              <Pressable
                onPress={() => step(-1)}
                accessibilityRole="button"
                accessibilityLabel="Decrease capacity"
                style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="remove" size={24} color={colors.textPrimary} />
              </Pressable>
              <Text style={{ fontFamily: fonts.serif, fontSize: 72, lineHeight: 76, letterSpacing: -2, color: colors.textPrimary, minWidth: 80, textAlign: 'center' }}>{capacity}</Text>
              <Pressable
                onPress={() => step(1)}
                accessibilityRole="button"
                accessibilityLabel="Increase capacity"
                style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' }}
              >
                <Ionicons name="add" size={24} color={colors.background} />
              </Pressable>
            </View>
            <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 10 }}>
              {seatedCount} seated · {free} free
            </Text>
          </View>

          {overBy > 0 && (
            <View style={{ backgroundColor: '#F7E3E0', borderRadius: 12, padding: 14, flexDirection: 'row', gap: 10, marginBottom: spacing.md }}>
              <Ionicons name="warning" size={16} color="#A83A2F" />
              <Text style={{ flex: 1, fontSize: 12.5, color: '#8A2E25', lineHeight: 17 }}>
                {seatedCount} guests seated at a {capacity}-seat table.
              </Text>
            </View>
          )}

          <View style={{ flexDirection: 'row', gap: 8, marginBottom: spacing.md }}>
            <QuickAction icon="reload-outline" label="Rotate" onPress={onRotate} />
            <QuickAction icon="copy-outline" label="Duplicate" onPress={onDuplicate} />
          </View>
          <Pressable
            onPress={onManageGuests}
            accessibilityRole="button"
            accessibilityLabel="Manage guests at this table"
            style={{ height: 48, borderRadius: 999, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, marginBottom: spacing.sm }}
          >
            <Ionicons name="people-outline" size={16} color={colors.background} />
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.background }}>Manage guests</Text>
          </Pressable>
        </>
      )}

      {!canSeatGuests && (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: spacing.lg, marginBottom: spacing.sm }}>
          <QuickAction icon="reload-outline" label="Rotate" onPress={onRotate} />
          <QuickAction icon="copy-outline" label="Duplicate" onPress={onDuplicate} />
        </View>
      )}

      <Button label="Done" onPress={onClose} fullWidth style={{ marginBottom: spacing.sm }} />
    </BottomSheet>
  );
}
