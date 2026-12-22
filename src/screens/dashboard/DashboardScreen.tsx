import React, { useState } from 'react';
import { View, Text, Pressable, Image, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { EmptyState } from '../../components/EmptyState';
import { CountdownWidget } from '../../components/CountdownWidget';
import { CriticalTaskCard } from '../../components/CriticalTaskCard';
import { HubHeader } from '../../components/HubHeader';
import { QuickNav } from '../../components/QuickNav';
import { SectionHeader } from '../../components/SectionHeader';
import { InlineNotice } from '../../components/InlineNotice';
import { useTheme } from '../../theme/ThemeProvider';
import { useProfile } from '../../storage/repositories/useProfile';
import { useTasks } from '../../storage/repositories/useTasks';
import { useCouplePhoto } from '../../storage/repositories/useCouplePhoto';
import { useVendors } from '../../storage/repositories/useVendors';
import { greetingForTime, formatDateLong } from '../../utils/date';
import { DashboardStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<DashboardStackParamList, 'DashboardHome'>;

export function DashboardScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { profile } = useProfile();
  const { criticalPath, tryToggleDone } = useTasks();
  const heroPhoto = useCouplePhoto();
  const { vendors } = useVendors();
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);

  const names = [profile.partner1Name, profile.partner2Name].filter(Boolean).join(' & ') || 'there';
  const venue = vendors.find((v) => v.categories.includes('Venue'))?.name;
  const subtitle = profile.weddingDate ? [formatDateLong(profile.weddingDate), venue].filter(Boolean).join(' · ') : undefined;

  const tabs = navigation.getParent() as any;
  const go = (tab: string, screen: string) => tabs?.navigate(tab, { screen });

  const handleMarkDone = (id: string) => {
    const result = tryToggleDone(id);
    if (!result.ok) {
      setBlockedMsg(`Blocked until “${result.blockedBy.map((t) => t.title).join('” and “')}” is done.`);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }}>
        <View style={{ paddingHorizontal: spacing.lg }}>
          <HubHeader
            eyebrow={`${greetingForTime()},`}
            title={names}
            avatarName={names}
            avatarUri={heroPhoto}
            onAvatarPress={() => go('SettingsTab', 'Settings')}
          />
          <QuickNav
            items={[
              { label: 'Checklist', icon: 'checkbox-outline', onPress: () => go('PlanningTab', 'Checklist') },
              { label: 'Guests', icon: 'people-outline', onPress: () => go('GuestsTab', 'GuestList') },
              { label: 'Budget', icon: 'card-outline', onPress: () => go('BudgetTab', 'BudgetOverview') },
              { label: 'Vendors', icon: 'storefront-outline', onPress: () => go('PlanningTab', 'Vendors') },
              { label: 'Seating', icon: 'apps-outline', onPress: () => go('PlanningTab', 'Seating') },
            ]}
          />
        </View>

        <View style={{ marginTop: spacing.sm }}>
          <View style={{ height: 250, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
            {heroPhoto ? (
              <Image source={{ uri: heroPhoto }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            ) : (
              <Ionicons name="heart-outline" size={40} color={colors.primary} style={{ marginBottom: 60 }} />
            )}
          </View>
          <View style={{ marginTop: -78, marginHorizontal: spacing.lg }}>
            <CountdownWidget weddingDate={profile.weddingDate} subtitle={subtitle} />
          </View>
        </View>

        <View style={{ paddingHorizontal: spacing.lg }}>
          <SectionHeader label="Today's tasks" action="See all" onAction={() => go('PlanningTab', 'Checklist')} />
          {!!blockedMsg && <InlineNotice message={blockedMsg} actions={[{ label: 'OK', onPress: () => setBlockedMsg(null) }]} />}
          {criticalPath.length === 0 ? (
            <EmptyState icon="checkmark-done-outline" title="Nothing urgent" subtitle="Critical-path tasks will surface here." />
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6 }}>
              {criticalPath.map((task) => (
                <View key={task.id} style={{ width: '47%' }}>
                  <CriticalTaskCard task={task} onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })} onMarkDone={() => handleMarkDone(task.id)} />
                </View>
              ))}
            </View>
          )}

          <Pressable
            onPress={() => navigation.navigate('ZenMode')}
            accessibilityRole="button"
            accessibilityLabel="Switch to Zen Mode"
            style={{ marginTop: spacing.lg, backgroundColor: colors.successLight, borderRadius: 20, paddingVertical: spacing.md, paddingHorizontal: spacing.md + 2, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}
          >
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="leaf-outline" size={20} color={colors.success} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary }}>Need a breather?</Text>
              <Text style={{ fontSize: 12, color: '#5C524B' }}>Switch to Zen Mode</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.success} />
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
