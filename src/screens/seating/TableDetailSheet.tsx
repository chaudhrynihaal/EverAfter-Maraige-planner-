import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../../components/BottomSheet';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { SeatingTable, SeatingShape } from '../../storage/types';

interface TableDetailSheetProps {
  visible: boolean;
  onClose: () => void;
  table: SeatingTable | null;
  onRename: (label: string) => void;
  onSetShape: (shape: SeatingShape) => void;
  onResize: (width: number, height: number) => void;
  onRotateBy: (deltaDeg: number) => void;
  onSetCapacity: (capacity: number) => void;
  onDelete: () => void;
}

const KIND_LABEL: Record<string, string> = { table: 'Table', stage: 'Stage', sofa: 'Sofa' };
const SHAPES: { value: SeatingShape; label: string }[] = [
  { value: 'round', label: 'Round' },
  { value: 'square', label: 'Square' },
  { value: 'rectangle', label: 'Rect' },
];

function RotatePill({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel: string }) {
  const { colors } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={accessibilityLabel} style={{ flex: 1, height: 44, borderRadius: 999, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.textPrimary }}>{label}</Text>
    </Pressable>
  );
}

// Everything less common than "check who's here" — rename, shape, precise
// size, rotation, delete. Guest assignment isn't here at all anymore; see
// Seating mode (SeatingModePanel/GuestPickerSheet) for that, which is
// exactly the part that used to be an unfiltered, unsearchable checklist of
// every accepted guest crammed into this same sheet.
export function TableDetailSheet({ visible, onClose, table, onRename, onSetShape, onResize, onRotateBy, onSetCapacity, onDelete }: TableDetailSheetProps) {
  const { colors, spacing } = useTheme();
  if (!table) return null;

  const canSeatGuests = table.kind !== 'stage';
  const capacity = table.capacity ?? 0;
  const step = (delta: number) => onSetCapacity(Math.max(0, capacity + delta));

  return (
    <BottomSheet visible={visible} onClose={onClose} fixed maxHeightRatio={0.85}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md }}>
        <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary }}>
          {KIND_LABEL[table.kind] ?? 'Table'} · {table.label}
        </Text>
        <Pressable onPress={onDelete} accessibilityRole="button" accessibilityLabel="Delete" hitSlop={8} style={{ height: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary }}>Delete</Text>
        </Pressable>
      </View>

      <TextField label="Label" value={table.label} onChangeText={onRename} />

      {table.kind === 'table' && (
        <View style={{ marginBottom: spacing.md }}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.3, textTransform: 'uppercase', color: colors.textSecondary, marginBottom: spacing.sm }}>
            Shape
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {SHAPES.map((s) => {
              const selected = table.shape === s.value;
              return (
                <Pressable
                  key={s.value}
                  onPress={() => onSetShape(s.value)}
                  accessibilityRole="button"
                  accessibilityLabel={`Shape ${s.label}`}
                  accessibilityState={{ selected }}
                  style={{
                    flex: 1,
                    height: 44,
                    borderRadius: 12,
                    backgroundColor: selected ? colors.secondary : colors.background,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontFamily: fonts.sansMedium, fontSize: 12.5, color: selected ? colors.background : colors.textPrimary }}>{s.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {canSeatGuests && (
        <View style={{ marginBottom: spacing.md }}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.3, textTransform: 'uppercase', color: colors.textSecondary, marginBottom: spacing.sm }}>
            Seats
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', height: 44, borderRadius: 12, backgroundColor: colors.background, paddingHorizontal: 6, paddingLeft: 14, justifyContent: 'space-between' }}>
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.textPrimary }}>{capacity}</Text>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              <Pressable onPress={() => step(-1)} accessibilityRole="button" accessibilityLabel="Decrease capacity" style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="remove" size={16} color={colors.textPrimary} />
              </Pressable>
              <Pressable onPress={() => step(1)} accessibilityRole="button" accessibilityLabel="Increase capacity" style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="add" size={16} color={colors.textPrimary} />
              </Pressable>
            </View>
          </View>
        </View>
      )}

      <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.3, textTransform: 'uppercase', color: colors.textSecondary, marginBottom: spacing.sm }}>
        Rotation · {Math.round(table.rotation ?? 0)}°
      </Text>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: spacing.md }}>
        <RotatePill label="↺ −15°" onPress={() => onRotateBy(-15)} accessibilityLabel="Rotate left 15 degrees" />
        <RotatePill label="Reset" onPress={() => onRotateBy(-(table.rotation ?? 0))} accessibilityLabel="Reset rotation" />
        <RotatePill label="↻ +15°" onPress={() => onRotateBy(15)} accessibilityLabel="Rotate right 15 degrees" />
      </View>

      <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.3, textTransform: 'uppercase', color: colors.textSecondary, marginBottom: spacing.sm }}>
        Size · or pinch the table with two fingers
      </Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
        <View style={{ flex: 1 }}>
          <TextField label="Width" value={String(Math.round(table.width))} onChangeText={(v) => onResize(parseInt(v) || table.width, table.height)} keyboardType="number-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Height" value={String(Math.round(table.height))} onChangeText={(v) => onResize(table.width, parseInt(v) || table.height)} keyboardType="number-pad" />
        </View>
      </View>

      <Button label="Done" onPress={onClose} fullWidth style={{ marginBottom: spacing.sm }} />
    </BottomSheet>
  );
}
