import React, { useMemo, useState } from 'react';
import { View, Text, FlatList, Pressable, ScrollView, ActivityIndicator, TextInput, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { InlineNotice } from '../../components/InlineNotice';
import { MemoryTile } from '../../components/memory/MemoryTile';
import { LocationClusterRow } from '../../components/memory/LocationClusterRow';
import { MemoryEmptyState } from '../../components/memory/MemoryEmptyState';
import { MOOD_OPTIONS } from '../../components/memory/MoodChips';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, moodColors } from '../../theme/tokens';
import { useMemories } from '../../storage/repositories/useMemories';
import { useMemorySync } from '../../storage/repositories/useMemorySync';
import { useProfile } from '../../storage/repositories/useProfile';
import { Memory, MemoryMood, MemorySource, MemoryType } from '../../storage/types';
import { locationClusterKey } from '../../utils/memoryPermissions';
import { guestMomentUrl } from '../../config/guestMoments';
import { supabaseConfigured } from '../../services/supabase';
import { MoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'MemoryTimeline'>;

// Rendered in pages so a couple with a thousand captures doesn't build a
// thousand tiles on first paint.
const PAGE_SIZE = 12;

type DateRangeFilter = 'all' | '7d' | '30d';

// A cluster only earns its own row once it's actually saving the reader
// scrolling — below this they're just shown as normal tiles.
const CLUSTER_MIN = 4;

interface DayRow {
  kind: 'day';
  key: string;
  label: string;
  eventTag: string | null;
  count: number;
  memories: Memory[];
  clusters: Memory[][];
}

export function MemoryTimelineScreen({ navigation }: Props) {
  const { colors, spacing, shadows, isDark } = useTheme();
  const { visibleMemories, pendingGuestMemories, retryFailed } = useMemories();
  const { pump, pullRemote } = useMemorySync();
  const { profile } = useProfile();

  const [type, setType] = useState<MemoryType | 'all'>('all');
  const [mood, setMood] = useState<MemoryMood | 'all'>('all');
  const [eventTag, setEventTag] = useState<string | 'all'>('all');
  const [source, setSource] = useState<MemorySource | 'all'>('all');
  const [range, setRange] = useState<DateRangeFilter>('all');
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [page, setPage] = useState(1);
  const [refreshing, setRefreshing] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const eventTags = useMemo(
    () => [...new Set(visibleMemories.map((m) => m.eventTag).filter((t): t is string => !!t))],
    [visibleMemories]
  );

  const typeCounts = useMemo(
    () => ({
      photo: visibleMemories.filter((m) => m.type === 'photo').length,
      video: visibleMemories.filter((m) => m.type === 'video').length,
      voice: visibleMemories.filter((m) => m.type === 'voice').length,
    }),
    [visibleMemories]
  );

  // All filters combine — each narrows what the previous left. Search matches
  // captions and voice-note transcripts, which is the payoff for transcribing.
  const filtered = useMemo(() => {
    const cutoff = range === 'all' ? null : Date.now() - (range === '7d' ? 7 : 30) * 24 * 60 * 60 * 1000;
    const needle = search.trim().toLowerCase();
    return visibleMemories.filter((m) => {
      if (type !== 'all' && m.type !== type) return false;
      if (mood !== 'all' && m.mood !== mood) return false;
      if (eventTag !== 'all' && m.eventTag !== eventTag) return false;
      if (source !== 'all' && m.source !== source) return false;
      if (cutoff !== null && new Date(m.capturedAt).getTime() < cutoff) return false;
      if (needle) {
        const haystack = `${m.caption} ${m.transcript ?? ''} ${m.guestName ?? ''} ${m.eventTag ?? ''}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      return true;
    });
  }, [visibleMemories, type, mood, eventTag, source, range, search]);

  // Grouped by day, then each day's memories split into location clusters and
  // loose tiles.
  const days = useMemo<DayRow[]>(() => {
    const byDay = new Map<string, Memory[]>();
    for (const memory of filtered) {
      const key = memory.capturedAt.slice(0, 10);
      const bucket = byDay.get(key);
      if (bucket) bucket.push(memory);
      else byDay.set(key, [memory]);
    }

    return [...byDay.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, dayMemories]) => {
        const ordered = [...dayMemories].sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
        const byPlace = new Map<string, Memory[]>();
        const loose: Memory[] = [];
        for (const memory of ordered) {
          const placeKey = locationClusterKey(memory.latitude, memory.longitude);
          if (!placeKey) {
            loose.push(memory);
            continue;
          }
          const bucket = byPlace.get(placeKey);
          if (bucket) bucket.push(memory);
          else byPlace.set(placeKey, [memory]);
        }

        const clusters: Memory[][] = [];
        byPlace.forEach((group) => {
          if (group.length >= CLUSTER_MIN) clusters.push(group);
          else loose.push(...group);
        });

        return {
          kind: 'day' as const,
          key,
          label: formatDayLabel(key),
          eventTag: ordered.find((m) => m.eventTag)?.eventTag ?? null,
          count: ordered.length,
          memories: loose.sort((a, b) => b.capturedAt.localeCompare(a.capturedAt)),
          clusters,
        };
      });
  }, [filtered]);

  const visibleDays = days.slice(0, page);
  const failedCount = visibleMemories.filter((m) => m.syncStatus === 'failed').length;
  const hasAnyMemories = visibleMemories.length > 0;

  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([pullRemote(), pump()]);
    setRefreshing(false);
  };

  const openDetail = (id: string) => navigation.navigate('MemoryDetail', { memoryId: id });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <FlatList
        data={visibleDays}
        keyExtractor={(day) => day.key}
        refreshing={refreshing}
        onRefresh={refresh}
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (visibleDays.length < days.length) setPage((p) => p + 1);
        }}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 160 }}
        ListHeaderComponent={
          <View>
            {/* Header */}
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: spacing.sm, marginBottom: 16 }}>
              <Pressable
                onPress={() => navigation.goBack()}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Go back"
                style={{ paddingTop: 4 }}
              >
                <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
              </Pressable>

              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, lineHeight: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.textSecondary }}>
                  Memory capture
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 6 }}>
                  <Text style={{ fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, color: colors.textPrimary }}>Memories</Text>
                  <Text style={{ fontFamily: fonts.serifRegularItalic, fontSize: 18, color: colors.textSecondary }}>
                    {visibleMemories.length}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={() => setSearching((s) => !s)}
                accessibilityRole="button"
                accessibilityLabel="Search memories"
                style={[{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, shadows.card]}
              >
                <Ionicons name="search" size={18} color={colors.textPrimary} />
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate('Montage')}
                accessibilityRole="button"
                accessibilityLabel="Create wedding journal"
                style={[
                  { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.secondary, alignItems: 'center', justifyContent: 'center' },
                  shadows.fab,
                ]}
              >
                <Ionicons name="film-outline" size={18} color={colors.background} />
              </Pressable>
            </View>

            {searching && (
              <View style={[{ height: 46, borderRadius: 999, backgroundColor: colors.fieldBackground, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, marginBottom: 12 }, shadows.card]}>
                <Ionicons name="search" size={16} color={colors.textSecondary} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search captions and voice notes"
                  placeholderTextColor={colors.textTertiary}
                  autoFocus
                  style={{ flex: 1, fontFamily: fonts.sans, fontSize: 14, color: colors.textPrimary, padding: 0 }}
                />
                {!!search && (
                  <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Clear search">
                    <Ionicons name="close" size={16} color={colors.textSecondary} />
                  </Pressable>
                )}
              </View>
            )}

            {pendingGuestMemories.length > 0 && (
              <InlineNotice
                message={`${pendingGuestMemories.length} guest ${pendingGuestMemories.length === 1 ? 'submission needs' : 'submissions need'} your review.`}
                tone="honey"
                actions={[{ label: 'Review', onPress: () => navigation.navigate('GuestSubmissions') }]}
              />
            )}
            {failedCount > 0 && (
              <InlineNotice
                message={`${failedCount} ${failedCount === 1 ? 'memory' : 'memories'} couldn't back up. They're still safe on this device.`}
                tone="rose"
                actions={[{ label: 'Try again', onPress: retryFailed }]}
              />
            )}

            {hasAnyMemories && (
              <>
                <ChipRow>
                  <TypeChip label="All" count={visibleMemories.length} selected={type === 'all'} onPress={() => setType('all')} />
                  <TypeChip icon="images-outline" label="Photos" count={typeCounts.photo} selected={type === 'photo'} onPress={() => setType('photo')} />
                  <TypeChip icon="videocam-outline" label="Video" count={typeCounts.video} selected={type === 'video'} onPress={() => setType('video')} />
                  <TypeChip icon="mic-outline" label="Voice" count={typeCounts.voice} selected={type === 'voice'} onPress={() => setType('voice')} />
                </ChipRow>

                <ChipRow>
                  <MoodChip label="Any mood" selected={mood === 'all'} onPress={() => setMood('all')} />
                  {MOOD_OPTIONS.map((option) => (
                    <MoodChip
                      key={option.mood}
                      label={option.label}
                      emoji={option.emoji}
                      tint={moodColors[option.mood]}
                      selected={mood === option.mood}
                      onPress={() => setMood(mood === option.mood ? 'all' : option.mood)}
                    />
                  ))}
                </ChipRow>

                <ChipRow>
                  {eventTags.map((tag) => (
                    <SmallChip key={tag} label={tag} selected={eventTag === tag} onPress={() => setEventTag(eventTag === tag ? 'all' : tag)} />
                  ))}
                  <SmallChip label="Just us" selected={source === 'couple'} onPress={() => setSource(source === 'couple' ? 'all' : 'couple')} />
                  <SmallChip label="Guests" selected={source === 'guest'} onPress={() => setSource(source === 'guest' ? 'all' : 'guest')} />
                  <SmallChip label={rangeLabel(range)} selected={range !== 'all'} trailingIcon="chevron-down" onPress={() => setRange(nextRange(range))} />
                </ChipRow>
              </>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 26, marginBottom: 12 }}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>{item.label}</Text>
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.textSecondary }}>
                {[item.eventTag, item.count].filter(Boolean).join(' · ')}
              </Text>
            </View>

            {/* Two-column mosaic; the day's first memory runs full width. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
              {item.memories.map((memory, i) => (
                <View key={memory.id} style={{ width: i === 0 ? '100%' : '47.5%' }}>
                  <MemoryTile memory={memory} hero={i === 0} onPress={() => openDetail(memory.id)} />
                </View>
              ))}
            </View>

            {item.clusters.map((cluster) => (
              <LocationClusterRow key={cluster[0].id} memories={cluster} onOpen={openDetail} />
            ))}
          </View>
        )}
        ListEmptyComponent={
          hasAnyMemories ? (
            <View style={{ paddingVertical: 60, alignItems: 'center' }}>
              <Text style={{ fontFamily: fonts.serifItalic, fontSize: 22, color: colors.textPrimary, textAlign: 'center' }}>
                Nothing matches those filters
              </Text>
              <Text style={{ fontFamily: fonts.sans, fontSize: 13, color: colors.textSecondary, marginTop: 8 }}>
                Try clearing one of them.
              </Text>
            </View>
          ) : (
            <MemoryEmptyState
              onCapture={() => navigation.goBack()}
              onShowGuestQr={supabaseConfigured ? () => setShowQr(true) : undefined}
            />
          )
        }
        ListFooterComponent={
          visibleDays.length < days.length ? <ActivityIndicator color={colors.primary} style={{ marginVertical: spacing.lg }} /> : null
        }
      />

      <Modal visible={showQr} transparent animationType="fade" onRequestClose={() => setShowQr(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' }}
          onPress={() => setShowQr(false)}
          accessibilityLabel="Close"
        >
          <View style={[{ backgroundColor: colors.surface, borderRadius: 28, padding: spacing.lg, alignItems: 'center', gap: spacing.md }, shadows.hero]}>
            <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>Guests scan to share</Text>
            <QRCode value={guestMomentUrl(profile.weddingId, profile.weddingSecret)} size={200} color={colors.textPrimary} backgroundColor={colors.surface} />
            <Text style={{ fontFamily: fonts.sans, fontSize: 12, color: colors.textSecondary, textAlign: 'center', maxWidth: 240, lineHeight: 17 }}>
              Everything they send waits for your approval first.
            </Text>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

function ChipRow({ children }: { children: React.ReactNode }) {
  const { spacing } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ marginHorizontal: -spacing.lg, marginBottom: 8 }}
      contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: 8 }}
    >
      {children}
    </ScrollView>
  );
}

function TypeChip({
  icon,
  label,
  count,
  selected,
  onPress,
}: {
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  count: number;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, shadows } = useTheme();
  const fg = selected ? colors.background : colors.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label}, ${count}`}
      style={[
        {
          height: 34,
          paddingHorizontal: 14,
          borderRadius: 999,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          backgroundColor: selected ? colors.secondary : colors.surface,
        },
        shadows.card,
      ]}
    >
      {!!icon && <Ionicons name={icon} size={14} color={fg} />}
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: fg }}>
        {label} {count}
      </Text>
    </Pressable>
  );
}

function MoodChip({
  label,
  emoji,
  tint,
  selected,
  onPress,
}: {
  label: string;
  emoji?: string;
  tint?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, shadows } = useTheme();
  const fg = selected ? colors.background : colors.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[
        {
          height: 34,
          paddingLeft: emoji ? 6 : 12,
          paddingRight: 12,
          borderRadius: 999,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 7,
          backgroundColor: selected ? colors.secondary : colors.surface,
        },
        shadows.card,
      ]}
    >
      {!!emoji && (
        <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 12 }}>{emoji}</Text>
        </View>
      )}
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: fg }}>{label}</Text>
    </Pressable>
  );
}

function SmallChip({
  label,
  selected,
  trailingIcon,
  onPress,
}: {
  label: string;
  selected: boolean;
  trailingIcon?: React.ComponentProps<typeof Ionicons>['name'];
  onPress: () => void;
}) {
  const { colors, isDark } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={{
        height: 30,
        paddingHorizontal: 12,
        borderRadius: 999,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: selected ? colors.secondary : isDark ? 'rgba(255,255,255,0.08)' : 'rgba(42,33,28,0.06)',
      }}
    >
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 12, color: selected ? colors.background : colors.textPrimary }}>
        {label}
      </Text>
      {!!trailingIcon && <Ionicons name={trailingIcon} size={12} color={selected ? colors.background : colors.textSecondary} />}
    </Pressable>
  );
}

function rangeLabel(range: DateRangeFilter): string {
  if (range === '7d') return 'Last 7 days';
  if (range === '30d') return 'Last 30 days';
  return 'Any time';
}

function nextRange(range: DateRangeFilter): DateRangeFilter {
  if (range === 'all') return '7d';
  if (range === '7d') return '30d';
  return 'all';
}

function formatDayLabel(key: string): string {
  const date = new Date(`${key}T00:00:00`);
  if (Number.isNaN(date.getTime())) return key;

  const today = new Date();
  const isSameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  if (isSameDay(date, today)) return 'Today';
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (isSameDay(date, yesterday)) return 'Yesterday';

  return date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' });
}
