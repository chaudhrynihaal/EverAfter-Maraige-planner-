import React, { useState } from 'react';
import { View, Text, Pressable, Modal, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';

interface Option {
  label: string;
  value: string;
}

interface SelectProps {
  label: string;
  value: string | null;
  options: Option[];
  onChange: (value: string) => void;
  placeholder?: string;
}

// Deliberately its own plain Modal rather than reusing the shared
// BottomSheet: Select is very often used inside another BottomSheet (e.g.
// the Category field inside AddTaskSheet), and nesting two nontrivial
// gesture-driven sheets is fragile. A plain native Modal always layers
// correctly on top, nested or not.
export function Select({ label, value, options, onChange, placeholder = 'Select…' }: SelectProps) {
  const { colors, spacing, typography, radii, shadows } = useTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text maxFontSizeMultiplier={1.3} style={[typography.caption, { color: colors.textSecondary, marginBottom: spacing.xs }]}>
        {label}
      </Text>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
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
        ]}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={{ color: selected ? colors.textPrimary : colors.textTertiary, fontSize: typography.body.fontSize }}
        >
          {selected?.label ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color={colors.textSecondary} />
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]}
          onPress={() => setOpen(false)}
          accessibilityLabel="Close"
        />
        <View style={styles.centerWrap} pointerEvents="box-none">
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.surface,
                borderRadius: radii.lg,
                padding: spacing.lg,
              },
              shadows.hero,
            ]}
          >
            <Text maxFontSizeMultiplier={1.3} style={[typography.h3, { color: colors.textPrimary, marginBottom: spacing.md }]}>
              {label}
            </Text>
            <ScrollView showsVerticalScrollIndicator style={{ flexGrow: 0, flexShrink: 1 }}>
              {options.map((opt, i) => (
                <Pressable
                  key={opt.value}
                  onPress={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={opt.label}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: spacing.md,
                    borderBottomWidth: i === options.length - 1 ? 0 : 1,
                    borderBottomColor: colors.divider,
                  }}
                >
                  <Text maxFontSizeMultiplier={1.3} style={{ color: colors.textPrimary, fontSize: typography.body.fontSize }}>
                    {opt.label}
                  </Text>
                  {opt.value === value && <Ionicons name="checkmark" size={20} color={colors.primary} />}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '70%',
  },
});
