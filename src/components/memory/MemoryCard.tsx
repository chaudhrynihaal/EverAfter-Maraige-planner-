import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, moodColors } from '../../theme/tokens';
import { Memory } from '../../storage/types';
import { moodMeta } from './MoodChips';
import { MemoryStatus } from './MemoryStatus';
import { formatDuration } from './MemoryTile';
import { TIMELINE_BARS } from './montage/MontageFrames';

// The full-width memory card — media on top, then caption, meta and
// attribution. Used where a memory needs to be read rather than scanned
// (guest review), as opposed to the compact mosaic tiles in the timeline.

interface MemoryCardProps {
  memory: Memory;
  onPress?: () => void;
}

export function MemoryCard({ memory, onPress }: MemoryCardProps) {
  const { colors, shadows, isDark } = useTheme();
  const uri = memory.localUri ?? memory.remoteUrl;
  const mood = moodMeta(memory.mood);
  const moodColor = memory.mood ? moodColors[memory.mood] : null;
  const isGuest = memory.source === 'guest';

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={memory.caption || `${memory.type} memory`}
      style={[{ borderRadius: 20, backgroundColor: colors.surface, overflow: 'hidden' }, shadows.card]}
    >
      <View style={{ height: 210, backgroundColor: colors.divider }}>
        {memory.type === 'voice' ? (
          <View
            style={{
              flex: 1,
              backgroundColor: colors.fieldBackground,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 16,
              paddingHorizontal: 24,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: isDark ? '#F6F1EA' : '#2A211C',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="play" size={18} color={isDark ? '#2A211C' : '#F6F1EA'} style={{ marginLeft: 2 }} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 40 }}>
                {TIMELINE_BARS.concat(TIMELINE_BARS.slice(0, 6)).map((height, i) => (
                  <View
                    key={i}
                    style={{ flex: 1, height, borderRadius: 2, backgroundColor: isDark ? '#D08C7A' : colors.primary }}
                  />
                ))}
              </View>
              {!!memory.transcript && (
                <Text
                  style={{ fontFamily: fonts.serifItalic, fontSize: 17, lineHeight: 23, color: colors.textPrimary, marginTop: 18, textAlign: 'center' }}
                  numberOfLines={2}
                >
                  {memory.transcript}
                </Text>
              )}
            </View>
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 12, color: colors.textSecondary }}>
              {formatDuration(memory.durationSeconds)}
            </Text>
          </View>
        ) : (
          <>
            {!!uri && <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />}
            {memory.type === 'video' && (
              <>
                <View
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    marginLeft: -26,
                    marginTop: -26,
                    width: 52,
                    height: 52,
                    borderRadius: 26,
                    backgroundColor: 'rgba(246,241,234,0.92)',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="play" size={20} color="#2A211C" style={{ marginLeft: 3 }} />
                </View>
                <View
                  style={{
                    position: 'absolute',
                    right: 12,
                    bottom: 12,
                    height: 24,
                    paddingHorizontal: 8,
                    borderRadius: 12,
                    backgroundColor: 'rgba(26,21,18,0.55)',
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontFamily: fonts.sansMedium, fontSize: 11, color: '#F6F1EA' }}>
                    {formatDuration(memory.durationSeconds)}
                  </Text>
                </View>
              </>
            )}
          </>
        )}

        {!!mood && moodColor && (
          <View
            style={{
              position: 'absolute',
              left: 12,
              bottom: 12,
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: moodColor,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ fontSize: 14 }}>{mood.emoji}</Text>
          </View>
        )}
      </View>

      <View style={{ paddingTop: 14, paddingHorizontal: 16, paddingBottom: 16 }}>
        {!!memory.caption && (
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 20, color: colors.textPrimary }}>
            {memory.caption}
          </Text>
        )}

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <Text style={{ fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, color: colors.textSecondary }}>
            {formatWhen(memory.capturedAt)}
          </Text>
          {!!memory.eventTag && (
            <View style={{ height: 22, paddingHorizontal: 8, borderRadius: 11, backgroundColor: colors.fieldBackground, justifyContent: 'center' }}>
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 12, color: colors.textPrimary }}>{memory.eventTag}</Text>
            </View>
          )}
          {!!mood && (
            <Text style={{ fontFamily: fonts.sans, fontSize: 12, color: colors.textSecondary }}>{mood.label}</Text>
          )}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                backgroundColor: isDark ? '#3A2B27' : colors.primaryLight,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: fonts.serif, fontSize: 11, color: isDark ? '#D08C7A' : colors.primary }}>
                {initialsOf(isGuest ? memory.guestName || 'Guest' : memory.capturedBy || 'Us')}
              </Text>
            </View>
            <Text style={{ fontFamily: fonts.sans, fontSize: 12, color: colors.textSecondary }}>
              {isGuest ? `${memory.guestName || 'A guest'} · guest` : memory.capturedBy || 'You'}
            </Text>
          </View>
          <MemoryStatus memory={memory} />
        </View>
      </View>
    </Pressable>
  );
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return (
    date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }) +
    ' · ' +
    date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
  );
}
