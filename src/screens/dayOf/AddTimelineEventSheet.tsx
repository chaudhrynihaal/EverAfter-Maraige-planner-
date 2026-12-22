import React, { useState } from 'react';
import { View, Text, Pressable, Platform } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../../components/BottomSheet';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useTimeline } from '../../storage/repositories/useTimeline';

const pad = (n: number) => String(n).padStart(2, '0');

function parseTime(hhmm: string): Date {
  const [h, m] = hhmm.split(':').map((s) => parseInt(s, 10));
  const d = new Date();
  d.setHours(Number.isFinite(h) ? h : 14, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
}

// Same box treatment as DateField, but a native time picker behind it —
// the run sheet stores 'HH:mm' strings, so the picked Date is formatted
// back into that shape.
function TimeField({ label, value, onChange }: { label: string; value: string; onChange: (hhmm: string) => void }) {
  const { colors, spacing, radii, typography, shadows, isDark } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text maxFontSizeMultiplier={1.3} style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.xs }]}>
        {label}
      </Text>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value || 'not set'}`}
        style={[
          { borderRadius: radii.md, backgroundColor: colors.surface, minHeight: 50, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
          shadows.card,
          open && { borderWidth: 1.5, borderColor: colors.primary },
        ]}
      >
        <Text maxFontSizeMultiplier={1.3} style={{ color: value ? colors.textPrimary : colors.textTertiary, fontSize: typography.body.fontSize }}>
          {value || 'Pick a time'}
        </Text>
        <Ionicons name="time-outline" size={16} color={colors.textSecondary} />
      </Pressable>
      {open && (
        <DateTimePicker
          value={parseTime(value)}
          mode="time"
          is24Hour
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          themeVariant={isDark ? 'dark' : 'light'}
          onChange={(event: DateTimePickerEvent, selected?: Date) => {
            if (Platform.OS === 'android') setOpen(false);
            if (event.type === 'dismissed') return;
            if (selected) onChange(`${pad(selected.getHours())}:${pad(selected.getMinutes())}`);
          }}
        />
      )}
    </View>
  );
}

export function AddTimelineEventSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors, spacing } = useTheme();
  const { addEvent } = useTimeline();
  const [time, setTime] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [responsiblePerson, setResponsiblePerson] = useState('');

  const submit = () => {
    if (!title.trim() || !time.trim()) return;
    addEvent({ time: time.trim(), title: title.trim(), description, location, responsiblePerson });
    setTime('');
    setTitle('');
    setDescription('');
    setLocation('');
    setResponsiblePerson('');
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md + 2 }}>New event</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
        <View style={{ flex: 1 }}>
          <TimeField label="Time" value={time} onChange={setTime} />
        </View>
        <View style={{ flex: 2 }}>
          <TextField label="Title" value={title} onChangeText={setTitle} placeholder="Ceremony begins" />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
        <View style={{ flex: 1 }}>
          <TextField label="Location" value={location} onChangeText={setLocation} placeholder="Optional" />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Who's on it" value={responsiblePerson} onChangeText={setResponsiblePerson} placeholder="Optional" />
        </View>
      </View>
      <TextField label="Notes" value={description} onChangeText={setDescription} multiline placeholder="Optional" style={{ minHeight: 40 }} />
      <Button label="Add event" onPress={submit} disabled={!title.trim() || !time.trim()} fullWidth style={{ marginBottom: spacing.lg }} />
    </BottomSheet>
  );
}
