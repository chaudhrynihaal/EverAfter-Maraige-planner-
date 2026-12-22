import React, { useState } from 'react';
import { View, Text, Pressable, Image, LayoutAnimation, Platform, UIManager } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { Memory } from '../../storage/types';
import { formatDuration, formatTime } from './MemoryTile';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// Several memories from one spot collapse into a single row — at a venue you'd
// otherwise scroll past twenty near-identical tiles to get anywhere.

interface LocationClusterRowProps {
  memories: Memory[];
  onOpen: (memoryId: string) => void;
}

const PREVIEW_THUMBS = 2;
const EXPANDED_COLUMNS = 3;
const MAX_EXPANDED_TILES = 8;

export function LocationClusterRow({ memories, onOpen }: LocationClusterRowProps) {
  const { colors, spacing, shadows, isDark } = useTheme();
  const [expanded, setExpanded] = useState(false);

  const sorted = [...memories].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt));
  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const thumbs = sorted.filter((m) => m.type !== 'voice' && (m.localUri || m.remoteUrl)).slice(0, PREVIEW_THUMBS);
  const extra = sorted.length - thumbs.length;

  const visibleTiles = sorted.slice(0, MAX_EXPANDED_TILES);
  const overflowCount = sorted.length - visibleTiles.length;

  const toggle = () => {
    LayoutAnimation.configureNext(LayoutAnimation.create(220, LayoutAnimation.Types.easeOut, LayoutAnimation.Properties.opacity));
    setExpanded((e) => !e);
  };

  return (
    <View style={[{ borderRadius: 20, backgroundColor: colors.surface, padding: 12, paddingHorizontal: 14, marginTop: 12 }, shadows.card]}>
      <Pressable
        onPress={toggle}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${sorted.length} memories from one place`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
      >
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="location-outline" size={18} color={colors.primary} />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: 18, color: colors.textPrimary }} numberOfLines={1}>
            One place
          </Text>
          <Text style={{ fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, color: colors.textSecondary }} numberOfLines={1}>
            {sorted.length} memories · {formatTime(first.capturedAt)} – {formatTime(last.capturedAt)}
          </Text>
        </View>

        {/* Overlapping thumb stack, so the row previews what's inside it. */}
        {!expanded && (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {thumbs.map((memory, i) => (
              <Image
                key={memory.id}
                source={{ uri: (memory.localUri ?? memory.remoteUrl) as string }}
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  marginLeft: i === 0 ? 0 : -10,
                  borderWidth: 2,
                  borderColor: colors.surface,
                }}
              />
            ))}
            {extra > 0 && (
              <View
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  marginLeft: thumbs.length ? -10 : 0,
                  borderWidth: 2,
                  borderColor: colors.surface,
                  backgroundColor: colors.background,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, color: colors.textSecondary }}>+{extra}</Text>
              </View>
            )}
          </View>
        )}

        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textTertiary} />
      </Pressable>

      {expanded && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          {visibleTiles.map((memory) => (
            <Pressable
              key={memory.id}
              onPress={() => onOpen(memory.id)}
              accessibilityRole="button"
              accessibilityLabel={memory.caption || `${memory.type} memory`}
              style={{
                width: `${100 / EXPANDED_COLUMNS}%`,
                aspectRatio: 1,
                borderRadius: 12,
                overflow: 'hidden',
                backgroundColor: colors.fieldBackground,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {memory.type === 'voice' ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  {[10, 16, 22, 14, 8].map((height, i) => (
                    <View key={i} style={{ width: 2, height, borderRadius: 1, backgroundColor: isDark ? '#D08C7A' : colors.primary }} />
                  ))}
                </View>
              ) : (
                <>
                  <Image
                    source={{ uri: (memory.localUri ?? memory.remoteUrl) as string }}
                    style={{ width: '100%', height: '100%' }}
                    resizeMode="cover"
                  />
                  {memory.type === 'video' && (
                    <View
                      style={{
                        position: 'absolute',
                        bottom: 6,
                        right: 6,
                        height: 18,
                        paddingHorizontal: 6,
                        borderRadius: 9,
                        backgroundColor: 'rgba(26,21,18,0.55)',
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 9, color: '#F6F1EA' }}>
                        {formatDuration(memory.durationSeconds)}
                      </Text>
                    </View>
                  )}
                </>
              )}
            </Pressable>
          ))}
          {overflowCount > 0 && (
            <View
              style={{
                width: `${100 / EXPANDED_COLUMNS}%`,
                aspectRatio: 1,
                borderRadius: 12,
                backgroundColor: colors.fieldBackground,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 14, color: colors.textSecondary }}>+{overflowCount}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
