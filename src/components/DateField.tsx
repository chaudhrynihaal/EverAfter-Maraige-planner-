import React, { useState } from 'react';
import { View, Text, Pressable, Platform } from 'react-native';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { formatDateLong, localISODate } from '../utils/date';
import { ISODate } from '../storage/types';

interface DateFieldProps {
  label: string;
  value: ISODate | null;
  onChange: (date: ISODate) => void;
  minimumDate?: Date;
}

export function DateField({ label, value, onChange, minimumDate }: DateFieldProps) {
  const { colors, spacing, radii, typography, isDark, shadows } = useTheme();
  const [open, setOpen] = useState(false);

  const dateValue = value ? new Date(value + 'T00:00:00') : new Date();

  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text maxFontSizeMultiplier={1.3} style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.xs }]}>
        {label}
      </Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${formatDateLong(value)}`}
        style={[
          {
            borderRadius: radii.md,
            backgroundColor: colors.fieldBackground,
            minHeight: 50,
            paddingHorizontal: spacing.md,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          },
          shadows.card,
          open && { borderWidth: 1.5, borderColor: colors.primary },
        ]}
      >
        <Text maxFontSizeMultiplier={1.3} style={{ color: colors.textPrimary, fontSize: typography.body.fontSize }}>
          {formatDateLong(value)}
        </Text>
        <Ionicons name="calendar-outline" size={16} color={colors.textSecondary} />
      </Pressable>
      {open && (
        <DateTimePicker
          value={dateValue}
          mode="date"
          display={Platform.OS === 'ios' ? 'inline' : 'default'}
          // Without this, the picker follows the OS's own light/dark setting
          // instead of this app's theme — when they disagree (e.g. app theme
          // set to Dark while the device itself is in Light mode) iOS can
          // render the calendar's date text in white on a light background,
          // making every date invisible. themeVariant forces it to match.
          themeVariant={isDark ? 'dark' : 'light'}
          textColor={colors.textPrimary}
          minimumDate={minimumDate}
          onChange={(event: DateTimePickerEvent, selected?: Date) => {
            if (Platform.OS === 'android') setOpen(false);
            if (event.type === 'dismissed') return;
            if (selected) {
              // The day the person tapped, in their timezone (see localISODate).
              onChange(localISODate(selected));
              // iOS's inline calendar has no dialog to dismiss on its own —
              // close it the moment a date is tapped, same as Android's
              // native picker already does, instead of leaving it expanded.
              setOpen(false);
            }
          }}
        />
      )}
    </View>
  );
}
