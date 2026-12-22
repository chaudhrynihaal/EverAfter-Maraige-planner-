import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Chip } from '../../components/Chip';
import { ProgressRing } from '../../components/ProgressRing';
import { SectionHeader } from '../../components/SectionHeader';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useNameChange } from '../../storage/repositories/useNameChange';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'NameChange'>;

const COUNTRIES: { value: string; label: string }[] = [
  { value: 'US', label: 'United States' },
  { value: 'UK', label: 'United Kingdom' },
  { value: 'Canada', label: 'Canada' },
];

export function NameChangeScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { steps, toggleStep, progress } = useNameChange();
  const [country, setCountry] = useState('US');
  const done = steps.filter((s) => s.completed).length;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Name change" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {COUNTRIES.map((c) => (
            <Chip key={c.value} label={c.label} selected={country === c.value} onPress={() => setCountry(c.value)} />
          ))}
        </View>

        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 20, padding: spacing.lg - 2, marginTop: spacing.sm }}>
          <ProgressRing progress={progress} size={110} strokeWidth={10}>
            <Text style={{ fontFamily: fonts.serif, fontSize: 32, color: colors.textPrimary }}>{Math.round(progress * 100)}%</Text>
          </ProgressRing>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>Progress</Text>
            <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginTop: 6 }}>
              {done} of {steps.length} steps
            </Text>
            <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>Tap a step to mark it done</Text>
          </View>
        </Card>

        <SectionHeader label="Steps" />
        <Card style={{ paddingVertical: 6, paddingHorizontal: spacing.md }}>
          {steps.map((s, i) => (
            <Pressable
              key={s.id}
              onPress={() => toggleStep(s.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: s.completed }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.divider }}
            >
              <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: s.completed ? colors.success : 'transparent', borderWidth: s.completed ? 0 : 1.5, borderColor: colors.disabled, alignItems: 'center', justifyContent: 'center' }}>
                {s.completed && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
              </View>
              <Text style={{ flex: 1, fontSize: 14, color: s.completed ? colors.textSecondary : colors.textPrimary, textDecorationLine: s.completed ? 'line-through' : 'none' }}>{s.label}</Text>
            </Pressable>
          ))}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
