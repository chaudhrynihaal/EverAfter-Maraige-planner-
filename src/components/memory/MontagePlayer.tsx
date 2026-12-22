import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Image, Pressable, Modal, StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, Easing } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useAudioPlayer } from 'expo-audio';
import { Ionicons } from '@expo/vector-icons';
import { MontagePlan, MontageSegment } from '../../storage/types';
import { Image as StillImage, ImageSource } from 'expo-image';
import { MontageTheme } from '../../config/montageThemes';
import { buildFrames } from '../../services/montageTimeline';
import { NORMAL_MUSIC_VOLUME, trackById } from '../../config/montageMusic';
import { fonts, moodColors } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeProvider';
import { moodMeta } from './MoodChips';
import { ClosingFrame, DividerFrame, TitleFrame, VoiceFrame, hexWithAlpha } from './montage/MontageFrames';

// Performs a MontagePlan in-app. The frame order comes from
// services/montageTimeline.ts, which the video exporter (MontageExporter)
// renders from too, so the file and the in-app playback match.

interface MontagePlayerProps {
  visible: boolean;
  plan: MontagePlan;
  theme: MontageTheme;
  names: string;
  date: string;
  onClose: () => void;
  onShare: () => void;
}

const IVORY = '#F6F1EA';

// expo-audio players are native shared objects that can be released before a
// React cleanup runs (unmount ordering, a source swap, the modal closing).
// Touching a released handle throws, so every call goes through here — there
// is nothing useful to do about it either way, the audio is already stopped.
function safeAudio(fn: () => void): void {
  try {
    fn();
  } catch {
    // Player already released.
  }
}

export function MontagePlayer({ visible, plan, theme, names, date, onClose, onShare }: MontagePlayerProps) {
  const { isDark } = useTheme();
  const frames = useMemo(() => buildFrames(plan), [plan]);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const opacity = useSharedValue(0);
  const translateX = useSharedValue(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const track = trackById(plan.trackId);
  // A bundled track or a song picked from the phone. Memoised: a fresh
  // { uri } object every render would make the hook rebuild the player.
  const trackUri = track?.uri;
  const musicSource = useMemo(() => track?.module ?? (trackUri ? { uri: trackUri } : null), [track?.module, trackUri]);
  const music = useAudioPlayer(musicSource);

  const frame = frames[index];
  const isVoiceFrame = frame?.kind === 'segment' && frame.segment.type === 'voice';
  const voiceUri = isVoiceFrame ? frame.segment.uri : null;
  // Created once with no source and re-pointed with replace() as frames
  // change. Passing a changing source to the hook instead tears down and
  // recreates the native player every slide, and any call that lands on the
  // released handle throws "Unable to find the native shared object".
  const voice = useAudioPlayer(null);

  useEffect(() => {
    if (!visible) return;
    setIndex(0);
    setPaused(false);
    if (musicSource) {
      // Loops to cover a montage longer than the track, and simply ends early
      // for a short one — no trimming needed either way.
      safeAudio(() => {
        music.loop = true;
        music.volume = NORMAL_MUSIC_VOLUME;
        music.play();
      });
    }
    return () => {
      safeAudio(() => music.pause());
      safeAudio(() => voice.pause());
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [visible]);

  // The voice note is the audio for its own slide: the music ducks under it
  // rather than both playing at full volume.
  useEffect(() => {
    if (!visible || !frame) return;
    const duck = frame.kind === 'segment' ? frame.segment.duckMusicToVolume : null;
    safeAudio(() => {
      music.volume = duck ?? NORMAL_MUSIC_VOLUME;
    });

    if (voiceUri) {
      safeAudio(() => {
        voice.replace({ uri: voiceUri });
        if (!paused) voice.play();
      });
    } else {
      safeAudio(() => voice.pause());
    }
  }, [index, visible, voiceUri, paused]);

  // Transition in. Media→media follows the theme; type cards always fade so a
  // slide-in doesn't fling a title card across the screen.
  useEffect(() => {
    if (!visible || !frame) return;
    const isCard = frame.kind !== 'segment';
    const slide = theme.transition === 'slide' && !isCard;
    const duration = isCard ? theme.cardFadeMs : theme.transitionMs;

    if (slide) {
      translateX.value = 100;
      translateX.value = withTiming(0, { duration, easing: Easing.out(Easing.quad) });
      opacity.value = 1;
    } else {
      translateX.value = 0;
      opacity.value = 0;
      opacity.value = withTiming(1, { duration });
    }
  }, [index, visible]);

  useEffect(() => {
    if (!visible || paused || !frame) return;
    timerRef.current = setTimeout(() => {
      if (index < frames.length - 1) setIndex((i) => i + 1);
      // The closing card is the last frame and holds — it has its own
      // share/replay actions, so it never auto-dismisses out from under them.
    }, frame.durationMs);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [index, paused, visible, frames.length]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: `${translateX.value}%` }],
  }));

  const togglePause = () => {
    setPaused((p) => {
      const next = !p;
      if (next) {
        safeAudio(() => music.pause());
        safeAudio(() => voice.pause());
      } else {
        if (musicSource) safeAudio(() => music.play());
        if (voiceUri) safeAudio(() => voice.play());
      }
      return next;
    });
  };

  const skip = () => {
    if (index < frames.length - 1) setIndex((i) => i + 1);
  };

  if (!visible || !frame) return null;

  // Ivory chrome reads on scrimmed media and dark cards; the Fun theme has no
  // scrim on photos, so ink is the safer contrast there.
  const chromeOnMedia = theme.id === 'energetic' ? '#2A211C' : IVORY;
  const chromeColor = frame.kind === 'segment' ? chromeOnMedia : isDark ? IVORY : '#2A211C';
  const remainingOpacity = frame.kind === 'segment' ? 0.35 : isDark ? 0.2 : 0.18;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable
        onPress={togglePause}
        onLongPress={skip}
        delayLongPress={280}
        style={{ flex: 1, backgroundColor: isDark ? '#1A1512' : '#F6F1EA' }}
        accessibilityRole="button"
        accessibilityLabel={paused ? 'Resume journal' : 'Pause journal'}
        accessibilityHint="Long press to skip ahead"
      >
        <Animated.View style={[StyleSheet.absoluteFill, animatedStyle]}>
          {frame.kind === 'title' && <TitleFrame theme={theme} isDark={isDark} names={names} date={date} />}
          {frame.kind === 'divider' && (
            <DividerFrame
              theme={theme}
              isDark={isDark}
              eventTag={frame.eventTag}
              index={frame.index}
              sub={frame.sub}
              moodColor={frame.moodColor}
            />
          )}
          {frame.kind === 'closing' && (
            <ClosingFrame
              theme={theme}
              isDark={isDark}
              message={plan.closingCard.message}
              names={names}
              date={date}
              onShare={onShare}
              onReplay={() => setIndex(0)}
            />
          )}
          {frame.kind === 'segment' &&
            (frame.segment.type === 'voice' ? (
              <VoiceFrame
                theme={theme}
                isDark={isDark}
                lead={frame.segment.caption || 'A voice note'}
                transcript={frame.segment.subtitle}
                durationLabel={formatClock(frame.segment.durationMs)}
                moodColor={frame.segment.mood ? moodColors[frame.segment.mood] : '#C79E5F'}
              />
            ) : (
              <MediaSlide segment={frame.segment} theme={theme} />
            ))}
        </Animated.View>

        {/* Segmented progress — one tick per frame. */}
        <View style={{ position: 'absolute', top: 60, left: 16, right: 16, flexDirection: 'row', gap: 4 }}>
          {frames.map((_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                height: 3,
                borderRadius: 2,
                backgroundColor: i <= index ? chromeColor : hexWithAlpha(chromeColor, remainingOpacity),
              }}
            />
          ))}
        </View>

        <Pressable
          onPress={onClose}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close journal"
          style={{
            position: 'absolute',
            ...(theme.id === 'energetic' ? { bottom: 60, right: 20 } : { top: 78, right: 20 }),
            width: theme.id === 'energetic' ? 40 : 36,
            height: theme.id === 'energetic' ? 40 : 36,
            borderRadius: 20,
            backgroundColor:
              theme.id === 'energetic' ? IVORY : theme.id === 'romantic' ? 'rgba(58,43,39,0.40)' : 'rgba(26,21,18,0.35)',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="close" size={16} color={theme.id === 'energetic' ? '#2A211C' : IVORY} />
        </Pressable>

        {frame.kind === 'title' && (
          <Text
            style={{
              position: 'absolute',
              bottom: 44,
              left: 0,
              right: 0,
              textAlign: 'center',
              fontFamily: fonts.sansSemiBold,
              fontSize: 11,
              lineHeight: 11,
              letterSpacing: 1.4,
              textTransform: 'uppercase',
              color: isDark ? '#8A7F76' : '#A39790',
            }}
          >
            Tap to pause · hold to skip
          </Text>
        )}

        {paused && (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
            <View style={{ width: 62, height: 62, borderRadius: 31, backgroundColor: 'rgba(26,21,18,0.45)', alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="play" size={26} color={IVORY} style={{ marginLeft: 3 }} />
            </View>
          </View>
        )}
      </Pressable>
    </Modal>
  );
}

// still: for the video exporter, which can't capture a playing video — it
// passes the clip's frame for this instant (see montageTimeline.ts).
export function MediaSlide({ segment, theme, still }: { segment: MontageSegment; theme: MontageTheme; still?: ImageSource | null }) {
  const mood = moodMeta(segment.mood);
  const moodColor = segment.mood ? moodColors[segment.mood] : '#C79E5F';
  const captionColor = theme.onMediaText;
  const metaColor = hexWithAlpha(theme.onMediaText, 0.72);

  return (
    <View style={{ flex: 1 }}>
      {still ? (
        <StillImage source={still} style={{ flex: 1 }} contentFit="cover" />
      ) : segment.type === 'video' ? (
        <SegmentVideo uri={segment.uri} />
      ) : (
        <Image source={{ uri: segment.uri }} style={{ flex: 1 }} resizeMode="cover" />
      )}

      {/* Wash pulls mismatched phone-camera lighting into one look. */}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.wash }]} />

      {/* Scrim exists so a caption stays legible over a bright photo — the
          design can't rely on whatever happened to be in frame. */}
      {theme.scrim && (
        <LinearGradient
          pointerEvents="none"
          colors={[hexWithAlpha(theme.scrim.color, 0), hexWithAlpha(theme.scrim.color, theme.scrim.toOpacity)]}
          style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${theme.scrim.heightRatio * 100}%` }}
        />
      )}

      {theme.id === 'energetic' ? (
        <>
          {/* Tilted ink plate instead of a scrim. */}
          {!!segment.caption && (
            <View
              style={{
                position: 'absolute',
                top: 160,
                left: 24,
                right: 70,
                backgroundColor: '#2A211C',
                borderRadius: 16,
                paddingVertical: 14,
                paddingHorizontal: 18,
                transform: [{ rotate: '-2deg' }],
                shadowColor: '#2A211C',
                shadowOpacity: 0.2,
                shadowRadius: 26,
                shadowOffset: { width: 0, height: 10 },
                elevation: 6,
              }}
            >
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 20, lineHeight: 26, color: IVORY }} numberOfLines={4}>
                {segment.caption}
              </Text>
            </View>
          )}
          {!!mood && (
            <View
              style={{
                position: 'absolute',
                top: 84,
                right: 20,
                width: 56,
                height: 56,
                borderRadius: 28,
                backgroundColor: moodColor,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ rotate: '8deg' }],
                shadowColor: '#2A211C',
                shadowOpacity: 0.2,
                shadowRadius: 26,
                shadowOffset: { width: 0, height: 10 },
                elevation: 6,
              }}
            >
              <Text style={{ fontSize: 28 }}>{mood.emoji}</Text>
            </View>
          )}
          <View
            style={{
              position: 'absolute',
              bottom: 64,
              left: 24,
              height: 32,
              paddingHorizontal: 12,
              borderRadius: 999,
              backgroundColor: IVORY,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: moodColor }} />
            <Text style={{ fontFamily: fonts.sansMedium, fontSize: 12, color: '#2A211C' }}>{metaLine(segment)}</Text>
          </View>
        </>
      ) : (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: theme.caption.insetX,
            right: theme.caption.insetX,
            bottom: theme.caption.bottom,
            alignItems: theme.caption.align === 'center' ? 'center' : 'flex-start',
          }}
        >
          {theme.moodBadge === 'disc-above-caption' && !!mood && (
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: 'rgba(246,241,234,0.92)',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: 16,
              }}
            >
              <Text style={{ fontSize: 20 }}>{mood.emoji}</Text>
            </View>
          )}

          {theme.showEyebrow && (
            <Text
              style={{
                fontFamily: fonts.sansSemiBold,
                fontSize: 11,
                lineHeight: 11,
                letterSpacing: 1.4,
                textTransform: 'uppercase',
                color: metaColor,
                marginBottom: 12,
                textAlign: theme.caption.align,
              }}
            >
              {eyebrowLine(segment)}
            </Text>
          )}

          {!!segment.caption && (
            <Text
              style={{
                fontFamily: theme.caption.fontFamily,
                fontSize: theme.caption.fontSize,
                lineHeight: theme.caption.lineHeight,
                color: captionColor,
                textAlign: theme.caption.align,
              }}
              numberOfLines={4}
            >
              {segment.caption}
            </Text>
          )}

          <Text
            style={{
              fontFamily: fonts.sans,
              fontSize: 12,
              lineHeight: 16,
              color: metaColor,
              marginTop: 14,
              textAlign: theme.caption.align,
            }}
          >
            {metaLine(segment)}
          </Text>
        </View>
      )}
    </View>
  );
}

function SegmentVideo({ uri }: { uri: string }) {
  const player = useVideoPlayer({ uri }, (p) => {
    p.muted = false;
    p.play();
  });
  return <VideoView player={player} style={{ flex: 1 }} contentFit="cover" nativeControls={false} />;
}

function eyebrowLine(segment: MontageSegment): string {
  const mood = moodMeta(segment.mood);
  return [mood?.label, segment.eventTag].filter(Boolean).join(' · ') || 'A moment';
}

function metaLine(segment: MontageSegment): string {
  return [segment.eventTag, segment.capturedBy ? `Captured by ${segment.capturedBy}` : null, segment.whenLabel]
    .filter(Boolean)
    .join(' · ');
}

export function formatClock(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
