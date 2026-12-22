import React, { useMemo, useState } from 'react';
import { View, Text, Image, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { InlineNotice } from '../../components/InlineNotice';
import { MoodChips, moodMeta } from '../../components/memory/MoodChips';
import { formatWhen } from '../../components/memory/MemoryCard';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useMemories } from '../../storage/repositories/useMemories';
import { Memory, MemoryPrivacy } from '../../storage/types';
import { formatCoordinates } from '../../utils/memoryPermissions';
import { MoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'MemoryDetail'>;

export function MemoryDetailScreen({ route, navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { memories, updateMemory, deleteMemory } = useMemories();
  const memory = memories.find((m) => m.id === route.params.memoryId);
  const [error, setError] = useState<string | null>(null);

  if (!memory) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
        <Header title="Memory" onBack={() => navigation.goBack()} />
        <View style={{ padding: spacing.lg }}>
          <Text style={{ color: colors.textSecondary }}>This memory is no longer available.</Text>
        </View>
      </SafeAreaView>
    );
  }

  const uri = memory.localUri ?? memory.remoteUrl;
  const mood = moodMeta(memory.mood);
  const coordinates = formatCoordinates(memory.latitude, memory.longitude);

  const confirmDelete = () => {
    Alert.alert('Delete this memory?', 'It will be removed from this device and from your backup.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const result = await deleteMemory(memory.id);
          if (result.ok) navigation.goBack();
          else setError('Could not delete that memory. Check your connection and try again.');
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header
        title={memory.type === 'voice' ? 'Voice note' : memory.type === 'video' ? 'Video' : 'Photo'}
        subtitle={formatWhen(memory.capturedAt)}
        onBack={() => navigation.goBack()}
        rightLabel="Delete"
        rightDanger
        onRightPress={confirmDelete}
      />

      <View style={{ flex: 1, paddingHorizontal: spacing.lg }}>
        {!!error && <InlineNotice message={error} tone="rose" actions={[{ label: 'Dismiss', onPress: () => setError(null) }]} />}

        <View style={{ borderRadius: 24, overflow: 'hidden', backgroundColor: '#000', marginBottom: spacing.md }}>
          {memory.type === 'photo' && uri && (
            <Image source={{ uri }} style={{ width: '100%', height: 360 }} resizeMode="contain" />
          )}
          {memory.type === 'video' && uri && <DetailVideo uri={uri} />}
          {memory.type === 'voice' && uri && <VoicePlayer uri={uri} durationSeconds={memory.durationSeconds} />}
        </View>

        {memory.source === 'guest' ? (
          <GuestMeta memory={memory} />
        ) : (
          <EditableMeta
            memory={memory}
            onCaption={(caption) => updateMemory(memory.id, { caption })}
            onMood={(next) => updateMemory(memory.id, { mood: next })}
            onPrivacy={(privacy) => updateMemory(memory.id, { privacy })}
          />
        )}

        <View style={{ gap: 6, marginTop: spacing.md }}>
          {!!memory.eventTag && <MetaRow icon="calendar-outline" text={memory.eventTag} />}
          {!!coordinates && <MetaRow icon="location-outline" text={coordinates} />}
          <MetaRow
            icon="person-outline"
            text={memory.source === 'guest' ? `Shared by ${memory.guestName || 'a guest'}` : `Captured by ${memory.capturedBy || 'you'}`}
          />
          {!!mood && <MetaRow icon="heart-outline" text={`${mood.emoji} ${mood.label}`} />}
          {!!memory.transcript && (
            <View style={[{ padding: spacing.md, borderRadius: 16, backgroundColor: colors.surface, marginTop: 6 }, shadows.card]}>
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.textTertiary, marginBottom: 6 }}>
                Transcript
              </Text>
              <Text style={{ fontSize: 14, lineHeight: 20, color: colors.textPrimary }}>{memory.transcript}</Text>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

function DetailVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });
  return <VideoView player={player} style={{ width: '100%', height: 360 }} contentFit="contain" nativeControls />;
}

function VoicePlayer({ uri, durationSeconds }: { uri: string; durationSeconds: number | null }) {
  const { colors } = useTheme();
  // Memoised: a fresh object literal each render reads as a changed source,
  // which tears down and recreates the native player every time state
  // updates — and any call landing on the released handle throws.
  const source = useMemo(() => ({ uri }), [uri]);
  const player = useAudioPlayer(source);
  const status = useAudioPlayerStatus(player);
  const playing = status.playing;

  return (
    <View style={{ height: 200, alignItems: 'center', justifyContent: 'center', gap: 14, backgroundColor: colors.secondary }}>
      <Pressable
        onPress={() => {
          try {
            if (playing) {
              player.pause();
            } else {
              // Replay from the top once it has run to the end, otherwise play
              // resumes at the end and looks like nothing happened.
              if (status.currentTime >= (status.duration || 0) - 0.15) player.seekTo(0);
              player.play();
            }
          } catch {
            // Native player already released (screen tearing down).
          }
        }}
        accessibilityRole="button"
        accessibilityLabel={playing ? 'Pause voice note' : 'Play voice note'}
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: 'rgba(255,255,255,0.14)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Ionicons name={playing ? 'pause' : 'play'} size={26} color="#FFFFFF" style={{ marginLeft: playing ? 0 : 3 }} />
      </Pressable>
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: '#FFFFFF', opacity: 0.85 }}>
        {formatSeconds(status.currentTime)} / {formatSeconds(status.duration || durationSeconds || 0)}
      </Text>
    </View>
  );
}

function EditableMeta({
  memory,
  onCaption,
  onMood,
  onPrivacy,
}: {
  memory: Memory;
  onCaption: (caption: string) => void;
  onMood: (mood: Memory['mood']) => void;
  onPrivacy: (privacy: MemoryPrivacy) => void;
}) {
  const { colors, spacing } = useTheme();
  const isPrivate = memory.privacy === 'private';
  return (
    <View>
      <TextField label="Caption" value={memory.caption} onChangeText={onCaption} placeholder="Add a caption" multiline />
      <View style={{ marginHorizontal: -spacing.lg, paddingLeft: spacing.lg, marginBottom: spacing.sm }}>
        <MoodChips value={memory.mood} onChange={onMood} />
      </View>
      <Button
        label={isPrivate ? 'Private — not in your journal' : 'Shareable — included in your journal'}
        variant="secondary"
        onPress={() => onPrivacy(isPrivate ? 'shareable' : 'private')}
        fullWidth
      />
      <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 6 }}>
        Tap to switch. Private memories are never included in an exported journal.
      </Text>
    </View>
  );
}

function GuestMeta({ memory }: { memory: Memory }) {
  const { colors, spacing, shadows } = useTheme();
  return (
    <View style={[{ padding: spacing.md, borderRadius: 18, backgroundColor: colors.surface }, shadows.card]}>
      <Text style={{ fontSize: 15, color: colors.textPrimary, lineHeight: 21 }}>
        {memory.caption || 'No message left with this one.'}
      </Text>
    </View>
  );
}

function MetaRow({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Ionicons name={icon} size={14} color={colors.textTertiary} />
      <Text style={{ fontSize: 12, color: colors.textSecondary }}>{text}</Text>
    </View>
  );
}

function formatSeconds(value: number): string {
  const total = Math.max(0, Math.round(value));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
