import React from 'react';
import { View, Text, Pressable, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts, moodColors } from '../../theme/tokens';
import { Memory } from '../../storage/types';
import { moodMeta } from './MoodChips';
import { MemoryStatus, ReviewPill } from './MemoryStatus';
import { TIMELINE_BARS } from './montage/MontageFrames';

// A tile in the timeline mosaic. The first memory of each day runs full width
// as a "hero" so a day reads as a day rather than an undifferentiated grid.

interface MemoryTileProps {
  memory: Memory;
  hero?: boolean;
  onPress: () => void;
}

export function MemoryTile({ memory, hero, onPress }: MemoryTileProps) {
  const { colors, shadows, isDark } = useTheme();
  const height = hero ? 230 : 160;
  const uri = memory.localUri ?? memory.remoteUrl;
  const mood = moodMeta(memory.mood);
  const moodColor = memory.mood ? moodColors[memory.mood] : null;
  const isGuest = memory.source === 'guest';

  if (memory.type === 'voice') {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={memory.caption || 'Voice note'}
        style={[
          { height, borderRadius: 20, backgroundColor: colors.surface, padding: 12, justifyContent: 'space-between' },
          shadows.card,
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          {!!mood && moodColor ? (
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: moodColor, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 14 }}>{mood.emoji}</Text>
            </View>
          ) : (
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.divider }} />
          )}
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 11, color: colors.textSecondary }}>
            {formatDuration(memory.durationSeconds)}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3, flex: 1 }}>
          {TIMELINE_BARS.map((barHeight, i) => (
            <View
              key={i}
              style={{ width: 3, height: barHeight, borderRadius: 2, backgroundColor: isDark ? '#D08C7A' : colors.primary }}
            />
          ))}
        </View>

        {!!memory.transcript && (
          <Text style={{ fontFamily: fonts.serifItalic, fontSize: 13, lineHeight: 17, color: colors.textPrimary }} numberOfLines={2}>
            {memory.transcript}
          </Text>
        )}
        <View style={{ marginTop: 6 }}>
          <MemoryStatus memory={memory} />
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={memory.caption || `${memory.type} memory`}
      style={[{ height, borderRadius: 20, overflow: 'hidden', backgroundColor: colors.divider }, shadows.card]}
    >
      {!!uri && <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />}

      {/* Only the hero tile carries a caption, so the grid doesn't turn into
          a wall of competing text. */}
      {hero && (!!memory.caption || isGuest) && (
        <LinearGradient
          colors={['rgba(26,21,18,0)', 'rgba(26,21,18,0.70)']}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%', justifyContent: 'flex-end', padding: 16 }}
        >
          {!!memory.caption && (
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, lineHeight: 20, color: '#F6F1EA' }} numberOfLines={2}>
              {memory.caption}
            </Text>
          )}
          <Text style={{ fontFamily: fonts.sans, fontSize: 11, lineHeight: 14, color: 'rgba(246,241,234,0.75)', marginTop: 4 }}>
            {isGuest ? `from ${memory.guestName || 'a guest'}` : formatTime(memory.capturedAt)}
          </Text>
        </LinearGradient>
      )}

      {!!mood && moodColor && (
        <View
          style={{
            position: 'absolute',
            top: hero ? 12 : 10,
            left: hero ? 12 : 10,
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

      {memory.type === 'video' && (
        <View
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            height: 24,
            paddingHorizontal: 8,
            borderRadius: 12,
            backgroundColor: 'rgba(26,21,18,0.55)',
            flexDirection: 'row',
            alignItems: 'center',
            gap: 5,
          }}
        >
          <Ionicons name="play" size={9} color="#F6F1EA" />
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 11, color: '#F6F1EA' }}>
            {formatDuration(memory.durationSeconds)}
          </Text>
        </View>
      )}

      {isGuest && memory.moderationStatus === 'pending' && (
        <View style={{ position: 'absolute', top: 10, left: 10 }}>
          <ReviewPill />
        </View>
      )}

      {!isGuest && (
        <View style={{ position: 'absolute', bottom: 10, left: 12 }}>
          <MemoryStatus memory={memory} onMedia />
        </View>
      )}
    </Pressable>
  );
}

export function formatDuration(seconds: number | null): string {
  if (!seconds) return '0:00';
  return `${Math.floor(seconds / 60)}:${String(Math.round(seconds % 60)).padStart(2, '0')}`;
}

export function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
}
