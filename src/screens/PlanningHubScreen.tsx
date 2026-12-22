import React from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HubHeader } from '../components/HubHeader';
import { QuickNav } from '../components/QuickNav';
import { SectionHeader } from '../components/SectionHeader';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { useProfile } from '../storage/repositories/useProfile';
import { useCouplePhoto } from '../storage/repositories/useCouplePhoto';
import { useTasks } from '../storage/repositories/useTasks';
import { useVendors } from '../storage/repositories/useVendors';
import { useBridalParty } from '../storage/repositories/useBridalParty';
import { useSeating } from '../storage/repositories/useSeating';
import { useLookbook } from '../storage/repositories/useLookbook';
import { useTimeline } from '../storage/repositories/useTimeline';
import { useEmergencyKit } from '../storage/repositories/useEmergencyKit';
import { daysBetween, todayISO } from '../utils/date';
import { PlanningStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'PlanningHub'>;

export function PlanningHubScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { profile } = useProfile();
  const heroPhoto = useCouplePhoto();
  const { tasks } = useTasks();
  const { vendors } = useVendors();
  const { members } = useBridalParty();
  const { tables, findConflicts } = useSeating();
  const { boards } = useLookbook();
  const { events } = useTimeline();
  const { progress: kitProgress } = useEmergencyKit();

  const names = [profile.partner1Name, profile.partner2Name].filter(Boolean).join(' & ');
  const done = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? done / tasks.length : 0;
  const nextUp = tasks
    .filter((t) => !t.done && t.dueDate)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!))[0];
  const nextDays = nextUp?.dueDate ? daysBetween(todayISO(), nextUp.dueDate) : null;
  const dueText = nextDays === null ? '' : nextDays < 0 ? 'overdue' : nextDays === 0 ? 'due today' : nextDays < 14 ? `due in ${nextDays} day${nextDays === 1 ? '' : 's'}` : `due in ${Math.round(nextDays / 7)} weeks`;
  const conflicts = findConflicts().length;
  const pins = boards.reduce((s, b) => s + b.items.length, 0);
  const briefs = members.filter((m) => m.missionBrief.trim()).length;

  const go = (screen: keyof PlanningStackParamList) => navigation.navigate(screen as any);

  const cards: { key: keyof PlanningStackParamList; value: string; label: string; sub: string }[] = [
    { key: 'Vendors', value: String(vendors.length), label: 'Vendors', sub: `${vendors.filter((v) => v.booked).length} booked` },
    { key: 'BridalParty', value: String(members.length), label: 'Bridal party', sub: `${briefs} mission brief${briefs === 1 ? '' : 's'}` },
    { key: 'Seating', value: String(tables.filter((t) => t.kind === 'table').length), label: 'Seating', sub: `tables · ${conflicts} conflict${conflicts === 1 ? '' : 's'}` },
    { key: 'Lookbook', value: String(boards.length), label: 'Lookbook', sub: `boards · ${pins} pins` },
    { key: 'DayOf', value: String(events.length), label: 'Day-of run sheet', sub: `events · kit ${Math.round(kitProgress * 100)}%` },
    { key: 'PostWedding', value: '—', label: 'Post-wedding', sub: 'thank-yous, name change' },
  ];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xl }}>
        <HubHeader
          eyebrow={names}
          title="Planning"
          avatarName={names || 'You'}
          avatarUri={heroPhoto}
          onAvatarPress={() => (navigation.getParent() as any)?.navigate('SettingsTab', { screen: 'Settings' })}
        />
        <QuickNav
          items={[
            { label: 'Checklist', icon: 'checkbox-outline', onPress: () => go('Checklist') },
            { label: 'Vendors', icon: 'storefront-outline', onPress: () => go('Vendors') },
            { label: 'Seating', icon: 'apps-outline', onPress: () => go('Seating') },
            { label: 'Invites', icon: 'mail-outline', onPress: () => go('InviteGenerator') },
            { label: 'Day-of', icon: 'calendar-outline', onPress: () => go('DayOf') },
          ]}
        />

        <Pressable onPress={() => go('Checklist')} accessibilityRole="button" accessibilityLabel="Open checklist" style={[{ backgroundColor: colors.surface, borderRadius: 24, padding: spacing.lg - 2, marginTop: spacing.xs }, shadows.hero]}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>Planning progress</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 8 }}>
            <Text style={{ fontFamily: fonts.serif, fontSize: 72, lineHeight: 72, letterSpacing: -2, color: colors.textPrimary }}>{done}</Text>
            <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 18, color: colors.textSecondary }}>of {tasks.length} tasks done</Text>
          </View>
          <View style={{ height: 8, borderRadius: 999, backgroundColor: colors.divider, marginTop: 16, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(pct * 100)}%`, height: '100%', backgroundColor: colors.success, borderRadius: 999 }} />
          </View>
          {nextUp ? (
            <Text style={{ fontSize: 12, color: '#5C524B', marginTop: 12 }}>
              Next up: <Text style={{ fontWeight: '700' }}>{nextUp.title}</Text>
              {dueText ? ` · ${dueText}` : ''}
            </Text>
          ) : (
            <Text style={{ fontSize: 12, color: '#5C524B', marginTop: 12 }}>Nothing scheduled — add a task to get going.</Text>
          )}
        </Pressable>

        <SectionHeader label="Everything" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6 }}>
          {cards.map((c) => (
            <Pressable key={c.key} onPress={() => go(c.key)} accessibilityRole="button" accessibilityLabel={c.label} style={[{ width: '47%', backgroundColor: colors.surface, borderRadius: 20, padding: spacing.md }, shadows.card]}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 26, lineHeight: 28, color: c.value === '—' ? colors.textSecondary : colors.textPrimary }}>{c.value}</Text>
              <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary, marginTop: 8 }}>{c.label}</Text>
              <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }} numberOfLines={1}>
                {c.sub}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
