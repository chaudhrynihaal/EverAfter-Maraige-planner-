import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Pressable, ActivityIndicator, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { EmptyState } from '../../components/EmptyState';
import { InlineNotice } from '../../components/InlineNotice';
import { SectionHeader } from '../../components/SectionHeader';
import { MontagePlayer } from '../../components/memory/MontagePlayer';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useMemories } from '../../storage/repositories/useMemories';
import { useProfile } from '../../storage/repositories/useProfile';
import { Memory, MontagePlan, MontageScope } from '../../storage/types';
import { MONTAGE_THEMES, DEFAULT_CLOSING_MESSAGE, themeById } from '../../config/montageThemes';
import * as DocumentPicker from 'expo-document-picker';
import { availableTracks, customTrackId, trackById } from '../../config/montageMusic';
import { buildMontagePlan, exportCapability, exportableMemories, formatPlanDuration } from '../../services/montage';
import { CurationPick, curateHighlights } from '../../services/memoryCuration';
import { formatDateLong } from '../../utils/date';
import { MoreStackParamList } from '../../navigation/types';

// Required only when the native recorder exists: the module imports
// react-native-view-recorder, whose native view isn't in Expo Go.
const MontageExporter: typeof import('../../components/memory/MontageExporter').MontageExporter | null = exportCapability().canEncode
  ? require('../../components/memory/MontageExporter').MontageExporter
  : null;

type Props = NativeStackScreenProps<MoreStackParamList, 'Montage'>;

const CURATION_LIMIT = 12;

export function MontageScreen({ navigation }: Props) {
  const { colors, spacing, shadows, isDark } = useTheme();
  const { visibleMemories } = useMemories();
  const { profile } = useProfile();

  const [scope, setScope] = useState<MontageScope>('curated');
  const [themeId, setThemeId] = useState(MONTAGE_THEMES[1].id);
  const [trackId, setTrackId] = useState<string | null>(null);
  // Kept apart from trackId so switching to a bundled track and back doesn't
  // mean picking the file again.
  const [customSongId, setCustomSongId] = useState<string | null>(null);
  const [closingMessage, setClosingMessage] = useState(DEFAULT_CLOSING_MESSAGE);
  const [picks, setPicks] = useState<CurationPick[] | null>(null);
  const [usedAI, setUsedAI] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [curating, setCurating] = useState(false);
  const [plan, setPlan] = useState<MontagePlan | null>(null);
  const [playing, setPlaying] = useState(false);

  // Private memories never reach any of this — the filter is applied once,
  // here, and everything downstream works from the result.
  const eligible = useMemo(() => exportableMemories(visibleMemories), [visibleMemories]);
  const privateCount = visibleMemories.length - eligible.length;
  const tracks = availableTracks();
  const capability = exportCapability();
  const [exporting, setExporting] = useState(false);

  const runCuration = async () => {
    setCurating(true);
    const result = await curateHighlights(eligible, CURATION_LIMIT);
    setPicks(result.picks);
    setUsedAI(result.usedAI);
    setSelectedIds(new Set(result.picks.map((p) => p.memoryId)));
    setCurating(false);
  };

  const togglePick = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // The closing card's Share: a quick text summary. The video file itself
  // comes from "Save as video" (MontageExporter), which takes a while to
  // render, so it isn't triggered from inside playback.
  const shareJournal = async () => {
    if (!plan) return;
    const names = plan.titleCard.names;
    try {
      await Share.share({
        message: `${names} — our wedding journal: ${plan.segments.length} moments, ${formatPlanDuration(plan.totalDurationMs)}.`,
      });
    } catch {
      // User dismissed the sheet, or sharing is unavailable — nothing to do.
    }
  };

  const generate = () => {
    const chosen: Memory[] =
      scope === 'all' ? eligible : eligible.filter((m) => selectedIds.has(m.id));
    const built = buildMontagePlan({
      memories: chosen,
      theme: themeById(themeId),
      trackId,
      scope,
      names: [profile.partner1Name, profile.partner2Name].filter(Boolean).join(' & ') || 'Us',
      weddingDate: profile.weddingDate ? formatDateLong(profile.weddingDate) : '',
      closingMessage,
    });
    setPlan(built);
  };

  if (eligible.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
        <Header title="Wedding journal" onBack={() => navigation.goBack()} />
        <View style={{ paddingHorizontal: spacing.lg }}>
          <EmptyState
            icon="film-outline"
            iconCircle
            title="Nothing to make a journal from yet"
            subtitle={
              privateCount > 0
                ? 'Every memory you have is marked private. Switch one to shareable to include it here.'
                : 'Capture a few moments first and they will turn into your journal.'
            }
          />
        </View>
      </SafeAreaView>
    );
  }

  // The picker copies the file into the app's cache, which is what keeps
  // the URI readable after the picker closes.
  const pickSong = async () => {
    const result = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
    if (result.canceled || !result.assets[0]) return;
    const id = customTrackId(result.assets[0].uri);
    setCustomSongId(id);
    setTrackId(id);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Wedding journal" subtitle={`${eligible.length} shareable moments`} onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 160 }}>
        {privateCount > 0 && (
          <InlineNotice
            message={`${privateCount} private ${privateCount === 1 ? 'memory is' : 'memories are'} excluded from every journal.`}
            tone="sage"
          />
        )}

        <SectionHeader label="What goes in" />
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
          <ScopeCard
            selected={scope === 'curated'}
            title="Highlights"
            hint="Vera picks the moments that land hardest"
            onPress={() => setScope('curated')}
          />
          <ScopeCard
            selected={scope === 'all'}
            title="Everything"
            hint="Your whole timeline, in order"
            onPress={() => setScope('all')}
          />
        </View>

        {scope === 'curated' && (
          <View style={{ marginBottom: spacing.md }}>
            {picks === null ? (
              <Button
                label={curating ? 'Choosing highlights…' : 'Auto-curate highlights'}
                onPress={runCuration}
                disabled={curating}
                fullWidth
              />
            ) : (
              <>
                <InlineNotice
                  message={
                    usedAI
                      ? 'Vera ranked these from your captions, moods and events. Only that text was sent — never your photos or audio.'
                      : 'Picked on this device from your mood tags — the AI step was unavailable, so nothing was sent anywhere.'
                  }
                  tone={usedAI ? 'sage' : 'honey'}
                  actions={[{ label: 'Redo', onPress: runCuration }]}
                />
                <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: spacing.sm }}>
                  {selectedIds.size} of {picks.length} selected — tap any to add or remove it.
                </Text>
                <View style={{ gap: spacing.sm }}>
                  {picks.map((pick) => {
                    const memory = eligible.find((m) => m.id === pick.memoryId);
                    if (!memory) return null;
                    const checked = selectedIds.has(pick.memoryId);
                    return (
                      <Pressable
                        key={pick.memoryId}
                        onPress={() => togglePick(pick.memoryId)}
                        accessibilityRole="checkbox"
                        accessibilityState={{ checked }}
                        accessibilityLabel={memory.caption || 'Memory'}
                        style={[
                          {
                            flexDirection: 'row',
                            gap: spacing.sm + 2,
                            padding: spacing.md,
                            borderRadius: 16,
                            backgroundColor: colors.surface,
                            opacity: checked ? 1 : 0.55,
                          },
                          shadows.card,
                        ]}
                      >
                        <Ionicons
                          name={checked ? 'checkmark-circle' : 'ellipse-outline'}
                          size={20}
                          color={checked ? colors.success : colors.textTertiary}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary }} numberOfLines={1}>
                            {memory.caption || memory.transcript || `${memory.type} memory`}
                          </Text>
                          <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 3, lineHeight: 17 }}>
                            {pick.reason}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        )}

        <SectionHeader label="Look" />
        <View style={{ gap: spacing.sm, marginBottom: spacing.md }}>
          {MONTAGE_THEMES.map((theme) => {
            const selected = themeId === theme.id;
            return (
              <Pressable
                key={theme.id}
                onPress={() => setThemeId(theme.id)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={theme.label}
                style={[
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    padding: spacing.md,
                    borderRadius: 18,
                    backgroundColor: selected ? colors.secondary : colors.surface,
                  },
                  shadows.card,
                ]}
              >
                <View
                  style={{
                    width: 44,
                    height: 56,
                    borderRadius: 10,
                    overflow: 'hidden',
                    backgroundColor: isDark ? theme.cardBackground.dark : theme.cardBackground.light,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontFamily: swatchFont(theme.id), fontSize: 17, color: isDark ? theme.accent.dark : theme.accent.light }}>
                    Aa
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '500', color: selected ? colors.background : colors.textPrimary }}>
                    {theme.label}
                  </Text>
                  <Text
                    style={{
                      fontSize: 12,
                      marginTop: 3,
                      lineHeight: 17,
                      color: selected ? colors.background : colors.textSecondary,
                      opacity: selected ? 0.8 : 1,
                    }}
                  >
                    {theme.description}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <SectionHeader label="Music" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -spacing.lg, marginBottom: spacing.md }}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, gap: spacing.sm }}
        >
          <TrackChip label="No music" selected={trackId === null} onPress={() => setTrackId(null)} />
          {customSongId && (
            <TrackChip
              label={`Your song · ${trackById(customSongId)?.label ?? ''}`}
              selected={trackId === customSongId}
              onPress={() => setTrackId(customSongId)}
            />
          )}
          <TrackChip label={customSongId ? 'Pick another song…' : 'Pick a song from your phone…'} selected={false} onPress={pickSong} />
          {tracks.map((track) => (
            <TrackChip
              key={track.id}
              label={`${track.label} · ${track.genre}`}
              selected={trackId === track.id}
              onPress={() => setTrackId(track.id)}
            />
          ))}
        </ScrollView>

        <SectionHeader label="Closing card" />
        <TextField label="Last words" value={closingMessage} onChangeText={setClosingMessage} multiline />

        {plan && (
          <View style={[{ padding: spacing.md, borderRadius: 18, backgroundColor: colors.surface, marginBottom: spacing.md }, shadows.card]}>
            <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.textPrimary }}>
              {plan.segments.length} moments · {formatPlanDuration(plan.totalDurationMs)}
            </Text>
            {plan.skipped.length > 0 && (
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 6, lineHeight: 17 }}>
                {plan.skipped.length} skipped — {summariseSkipped(plan)}. The rest still plays.
              </Text>
            )}
            <Button label="Play journal" onPress={() => setPlaying(true)} fullWidth style={{ marginTop: spacing.sm }} />
            {capability.canEncode && (
              <Button label="Save as video" variant="secondary" onPress={() => setExporting(true)} fullWidth style={{ marginTop: spacing.sm }} />
            )}
            <InlineNotice message={capability.reason} tone="honey" />
          </View>
        )}

        <Button
          label={plan ? 'Rebuild with these settings' : 'Create journal'}
          onPress={generate}
          disabled={scope === 'curated' && selectedIds.size === 0}
          fullWidth
          style={{ marginBottom: spacing.lg }}
        />
        {curating && <ActivityIndicator color={colors.primary} style={{ marginBottom: spacing.lg }} />}
      </ScrollView>

      {plan && (
        <MontagePlayer
          visible={playing}
          plan={plan}
          theme={themeById(plan.themeId)}
          names={plan.titleCard.names}
          date={plan.titleCard.date}
          onClose={() => setPlaying(false)}
          onShare={shareJournal}
        />
      )}
      {plan && exporting && MontageExporter && (
        <MontageExporter
          visible
          plan={plan}
          theme={themeById(plan.themeId)}
          names={plan.titleCard.names}
          date={plan.titleCard.date}
          onClose={() => setExporting(false)}
        />
      )}
    </SafeAreaView>
  );
}

function ScopeCard({
  selected,
  title,
  hint,
  onPress,
}: {
  selected: boolean;
  title: string;
  hint: string;
  onPress: () => void;
}) {
  const { colors, spacing, shadows } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${hint}`}
      style={[
        {
          flex: 1,
          padding: spacing.md,
          borderRadius: 18,
          gap: 6,
          backgroundColor: selected ? colors.secondary : colors.surface,
        },
        shadows.card,
      ]}
    >
      <Text style={{ fontSize: 15, fontWeight: '500', color: selected ? colors.background : colors.textPrimary }}>{title}</Text>
      <Text
        style={{
          fontSize: 12,
          lineHeight: 17,
          color: selected ? colors.background : colors.textSecondary,
          opacity: selected ? 0.8 : 1,
        }}
      >
        {hint}
      </Text>
    </Pressable>
  );
}

function TrackChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { colors, shadows } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={[
        {
          height: 40,
          paddingHorizontal: 16,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: selected ? colors.secondary : colors.fieldBackground,
        },
        shadows.card,
      ]}
    >
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: selected ? colors.background : colors.textPrimary }}>
        {label}
      </Text>
    </Pressable>
  );
}

function summariseSkipped(plan: MontagePlan): string {
  const reasons = [...new Set(plan.skipped.map((s) => s.reason.toLowerCase()))];
  return reasons.join(', ');
}

// Each theme's swatch is set in the face that theme actually leads with, so
// the picker previews the typography rather than just the palette.
function swatchFont(themeId: string): string {
  if (themeId === 'romantic') return fonts.script;
  if (themeId === 'energetic') return fonts.sansSemiBold;
  return fonts.serif;
}
