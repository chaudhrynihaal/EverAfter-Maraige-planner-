import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, Share, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { EmptyState } from '../../components/EmptyState';
import { ProgressRing } from '../../components/ProgressRing';
import { Fab } from '../../components/Fab';
import { SectionHeader } from '../../components/SectionHeader';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useTimeline } from '../../storage/repositories/useTimeline';
import { useEmergencyKit } from '../../storage/repositories/useEmergencyKit';
import { useProfile } from '../../storage/repositories/useProfile';
import { formatDateLong } from '../../utils/date';
import { AddTimelineEventSheet } from './AddTimelineEventSheet';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'DayOf'>;

export function DayOfScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { events, reorder, deleteEvent } = useTimeline();
  const { items, toggleItem, addCustomItem, progress } = useEmergencyKit();
  const { profile } = useProfile();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [kitOpen, setKitOpen] = useState(false);
  const [customItem, setCustomItem] = useState('');

  const packed = items.filter((i) => i.checked).length;
  const unpacked = items.filter((i) => !i.checked).slice(0, 4).map((i) => i.label);

  const exportRunSheet = async () => {
    const text = events.map((e) => `${e.time} — ${e.title}${e.location ? ` (${e.location})` : ''}`).join('\n');
    await Share.share({ message: `Wedding Day Run Sheet\n\n${text}` });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="The day" subtitle={profile.weddingDate ? formatDateLong(profile.weddingDate) : 'Run sheet'} onBack={() => navigation.goBack()} rightLabel="Share" onRightPress={exportRunSheet} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: 130 }}>
        <Pressable
          onPress={() => setKitOpen((o) => !o)}
          accessibilityRole="button"
          accessibilityLabel="Emergency kit"
          accessibilityState={{ expanded: kitOpen }}
          style={[{ backgroundColor: colors.surface, borderRadius: 24, padding: spacing.lg - 2 }, shadows.hero]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
            <ProgressRing progress={progress} size={84} strokeWidth={8}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>{Math.round(progress * 100)}%</Text>
            </ProgressRing>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>Emergency kit</Text>
              <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, marginTop: 6 }}>
                {packed} of {items.length} packed
              </Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }} numberOfLines={1}>
                {unpacked.length ? unpacked.join(' · ') : 'All packed'}
              </Text>
            </View>
            <Ionicons name={kitOpen ? 'chevron-up' : 'chevron-forward'} size={18} color={colors.textTertiary} />
          </View>
          {kitOpen && (
            <View style={{ marginTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 6 }}>
              {items.map((item) => (
                <Pressable key={item.id} onPress={() => toggleItem(item.id)} accessibilityRole="checkbox" accessibilityState={{ checked: item.checked }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
                  <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: item.checked ? colors.success : 'transparent', borderWidth: item.checked ? 0 : 1.5, borderColor: colors.disabled, alignItems: 'center', justifyContent: 'center' }}>
                    {item.checked && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
                  </View>
                  <Text style={{ fontSize: 14, color: item.checked ? colors.textSecondary : colors.textPrimary, textDecorationLine: item.checked ? 'line-through' : 'none' }}>{item.label}</Text>
                </Pressable>
              ))}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
                <View style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="add" size={16} color={colors.textTertiary} />
                </View>
                <TextInput
                  value={customItem}
                  onChangeText={setCustomItem}
                  placeholder="Add custom item"
                  placeholderTextColor={colors.textTertiary}
                  style={{ flex: 1, fontSize: 14, color: colors.textPrimary, padding: 0 }}
                  onSubmitEditing={() => {
                    if (customItem.trim()) {
                      addCustomItem(customItem.trim());
                      setCustomItem('');
                    }
                  }}
                  returnKeyType="done"
                />
              </View>
            </View>
          )}
        </Pressable>

        <SectionHeader label="Timeline" meta={events.length ? `${events.length} event${events.length === 1 ? '' : 's'} · arrows to reorder` : undefined} />
        {events.length === 0 ? (
          <EmptyState icon="time-outline" title="No events yet" subtitle="Tap + to build your run sheet." />
        ) : (
          <View style={{ gap: 10 }}>
            {events.map((e, i) => (
              <View key={e.id} style={{ flexDirection: 'row', gap: 14, alignItems: 'stretch' }}>
                <Text style={{ width: 44, textAlign: 'right', fontFamily: fonts.serif, fontSize: 16, color: colors.textPrimary, paddingTop: 16 }}>{e.time}</Text>
                <View style={[{ flex: 1, backgroundColor: colors.surface, borderRadius: 18, paddingVertical: 14, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 10 }, shadows.card]}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '500', color: colors.textPrimary }}>{e.title}</Text>
                    {(!!e.location || !!e.responsiblePerson) && (
                      <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }} numberOfLines={1}>
                        {[e.location, e.responsiblePerson].filter(Boolean).join(' · ')}
                      </Text>
                    )}
                  </View>
                  <View style={{ alignItems: 'center' }}>
                    <Pressable disabled={i === 0} onPress={() => reorder(i, i - 1)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Move "${e.title}" earlier`}>
                      <Ionicons name="chevron-up" size={16} color={i === 0 ? colors.divider : colors.textTertiary} />
                    </Pressable>
                    <Pressable disabled={i === events.length - 1} onPress={() => reorder(i, i + 1)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Move "${e.title}" later`}>
                      <Ionicons name="chevron-down" size={16} color={i === events.length - 1 ? colors.divider : colors.textTertiary} />
                    </Pressable>
                  </View>
                  <Pressable onPress={() => deleteEvent(e.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove "${e.title}" from the timeline`}>
                    <Ionicons name="close" size={16} color={colors.textTertiary} />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <Fab onPress={() => setSheetOpen(true)} accessibilityLabel="Add timeline event" label="Add event" />
      <AddTimelineEventSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </SafeAreaView>
  );
}
