import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, Modal, StyleSheet, useWindowDimensions, ActivityIndicator, Alert } from 'react-native';
import { RecordingView, useViewRecorder, AbortError } from 'react-native-view-recorder';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Sharing from 'expo-sharing';
import { VideoThumbnail } from 'expo-video';
import { MontagePlan } from '../../storage/types';
import { MontageTheme } from '../../config/montageThemes';
import { moodColors, fonts } from '../../theme/tokens';
import { useTheme } from '../../theme/ThemeProvider';
import { Button } from '../Button';
import { MediaSlide, formatClock } from './MontagePlayer';
import { ClosingFrame, DividerFrame, TitleFrame, VoiceFrame } from './montage/MontageFrames';
import { EXPORT_FPS, Frame, buildFrames, entranceAt, exportFrameCount, frameAt, toNativePath, videoThumbIndex } from '../../services/montageTimeline';
import { exportOutputUri, musicPathFor, prefetchPhotos, prepareVideoStills } from '../../services/montageExport';
import { saveMediaToLibrary } from '../../services/mediaDownload';

// Renders a MontagePlan into an MP4 on the device.
//
// The montage is drawn full-size inside react-native-view-recorder's
// RecordingView, and time is stepped by hand: for output frame N the view
// shows the journal at exactly N / fps seconds, waits for it to paint, and
// the recorder captures it. So the file is frame-exact no matter how slow
// the phone is — a slow phone just takes longer. The progress overlay sits
// outside the RecordingView and never ends up in the file.
//
// Only mounted when exportCapability().canEncode — the RecordingView native
// component doesn't exist in Expo Go (see montageExport.recorderAvailable).

const OUTPUT_WIDTH = 1080;
const OUTPUT_HEIGHT = 1920;
// Extra settle time on the first frame of each new slide, so a photo is
// decoded before it's captured rather than the slide starting blank.
const NEW_SLIDE_SETTLE_MS = 150;

type Phase =
  | { kind: 'preparing'; detail: string }
  | { kind: 'recording'; done: number; total: number }
  | { kind: 'done'; uri: string }
  | { kind: 'failed'; message: string };

interface MontageExporterProps {
  visible: boolean;
  plan: MontagePlan;
  theme: MontageTheme;
  names: string;
  date: string;
  onClose: () => void;
}

const nextPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function MontageExporter({ visible, plan, theme, names, date, onClose }: MontageExporterProps) {
  const { colors, spacing, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const height = Math.round((width * OUTPUT_HEIGHT) / OUTPUT_WIDTH);
  const recorder = useViewRecorder();
  const frames = useMemo(() => buildFrames(plan), [plan]);
  const [timeMs, setTimeMs] = useState(0);
  const [stills, setStills] = useState<Map<string, VideoThumbnail[]>>(new Map());
  const [phase, setPhase] = useState<Phase>({ kind: 'preparing', detail: 'Getting ready…' });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!visible) return;
    const abort = new AbortController();
    abortRef.current = abort;
    let lastIndex = -1;

    (async () => {
      activateKeepAwakeAsync('montage-export').catch(() => {});
      try {
        setTimeMs(0);
        setPhase({ kind: 'preparing', detail: 'Getting ready…' });
        await prefetchPhotos(plan);
        setStills(
          await prepareVideoStills(plan, (done, total) =>
            setPhase({ kind: 'preparing', detail: `Preparing videos ${done} of ${total}…` })
          )
        );
        const musicPath = await musicPathFor(plan);
        const outputPath = toNativePath(exportOutputUri());
        if (!outputPath) throw new Error('Couldn’t find somewhere to save the video.');
        if (abort.signal.aborted) return;

        const totalFrames = exportFrameCount(frames);
        setPhase({ kind: 'recording', done: 0, total: totalFrames });
        const savedPath = await recorder.record({
          output: outputPath,
          fps: EXPORT_FPS,
          totalFrames,
          width: OUTPUT_WIDTH,
          height: OUTPUT_HEIGHT,
          // H.264 rather than the library's HEVC default: it plays everywhere
          // a couple might send it, including older phones and WhatsApp.
          codec: 'h264',
          signal: abort.signal,
          ...(musicPath ? { audioFile: { path: musicPath } } : {}),
          onFrame: async ({ frameIndex }) => {
            const t = (frameIndex * 1000) / EXPORT_FPS;
            setTimeMs(t);
            await nextPaint();
            const { index } = frameAt(frames, t);
            if (index !== lastIndex) {
              lastIndex = index;
              await wait(NEW_SLIDE_SETTLE_MS);
            }
          },
          onProgress: ({ framesEncoded }) => setPhase({ kind: 'recording', done: framesEncoded, total: totalFrames }),
        });
        setPhase({ kind: 'done', uri: savedPath.startsWith('file://') ? savedPath : `file://${savedPath}` });
      } catch (e: any) {
        if (e instanceof AbortError || abort.signal.aborted) return;
        setPhase({ kind: 'failed', message: e?.message ?? 'Something went wrong while saving the video.' });
      } finally {
        deactivateKeepAwake('montage-export');
      }
    })();

    return () => abort.abort();
  }, [visible, plan]);

  const cancel = () => {
    abortRef.current?.abort();
    onClose();
  };

  const saveToPhotos = async (uri: string) => {
    try {
      await saveMediaToLibrary(uri, 'wedding-journal.mp4');
      Alert.alert('Saved', 'Your wedding journal is in your photo library.');
    } catch (e: any) {
      Alert.alert('Couldn’t save', e?.message ?? 'Try again.');
    }
  };

  const share = async (uri: string) => {
    if (!(await Sharing.isAvailableAsync())) return;
    await Sharing.shareAsync(uri, { mimeType: 'video/mp4', UTI: 'public.mpeg-4', dialogTitle: 'Share your wedding journal' }).catch(() => {});
  };

  if (!visible) return null;

  const { index, elapsedMs } = frameAt(frames, timeMs);
  const frame = frames[index];
  const recording = phase.kind === 'recording' || phase.kind === 'preparing';

  return (
    <Modal visible animationType="fade" onRequestClose={recording ? cancel : onClose} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: '#1A1512', justifyContent: 'center' }}>
        <RecordingView sessionId={recorder.sessionId} style={{ width, height }}>
          {frame && (
            <ExportFrame
              frame={frame}
              elapsedMs={elapsedMs}
              width={width}
              plan={plan}
              theme={theme}
              isDark={isDark}
              names={names}
              date={date}
              stills={stills}
            />
          )}
        </RecordingView>

        {/* Outside the RecordingView, so never captured. */}
        <View
          style={{
            position: 'absolute',
            left: spacing.md,
            right: spacing.md,
            bottom: spacing.xl,
            padding: spacing.md,
            borderRadius: 20,
            backgroundColor: colors.surface,
          }}
        >
          {phase.kind === 'preparing' && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <ActivityIndicator color={colors.primary} />
              <Text style={{ fontSize: 14, color: colors.textPrimary }}>{phase.detail}</Text>
            </View>
          )}
          {phase.kind === 'recording' && (
            <>
              <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.textPrimary }}>
                Saving your journal · {Math.floor((phase.done / Math.max(1, phase.total)) * 100)}%
              </Text>
              <View style={{ height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: spacing.sm, overflow: 'hidden' }}>
                <View style={{ height: 4, width: `${(phase.done / Math.max(1, phase.total)) * 100}%`, backgroundColor: colors.primary }} />
              </View>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: spacing.sm, lineHeight: 17 }}>
                Keep the app open until it’s done. A long journal can take a few minutes.
              </Text>
            </>
          )}
          {phase.kind === 'done' && (
            <>
              <Text style={{ fontFamily: fonts.serif, fontSize: 20, color: colors.textPrimary, marginBottom: spacing.sm }}>Your video is ready</Text>
              <Button label="Save to Photos" onPress={() => saveToPhotos(phase.uri)} fullWidth />
              <Button label="Share" variant="secondary" onPress={() => share(phase.uri)} fullWidth style={{ marginTop: spacing.sm }} />
            </>
          )}
          {phase.kind === 'failed' && (
            <Text style={{ fontSize: 14, color: colors.textPrimary, lineHeight: 20 }}>{phase.message}</Text>
          )}
          <Button
            label={recording ? 'Cancel' : 'Done'}
            variant="tertiary"
            onPress={recording ? cancel : onClose}
            style={{ alignSelf: 'center', marginTop: spacing.sm }}
          />
        </View>
      </View>
    </Modal>
  );
}

interface ExportFrameProps {
  frame: Frame;
  elapsedMs: number;
  width: number;
  plan: MontagePlan;
  theme: MontageTheme;
  isDark: boolean;
  names: string;
  date: string;
  stills: Map<string, VideoThumbnail[]>;
}

// One instant of the journal, drawn the way MontagePlayer draws it minus the
// on-screen chrome (progress ticks, close button, hints, closing-card
// buttons), which has no place in a video file.
function ExportFrame({ frame, elapsedMs, width, plan, theme, isDark, names, date, stills }: ExportFrameProps) {
  const { opacity, translateXPercent } = entranceAt(frame, theme, elapsedMs);

  let body: React.ReactNode = null;
  if (frame.kind === 'title') body = <TitleFrame theme={theme} isDark={isDark} names={names} date={date} />;
  if (frame.kind === 'divider') {
    body = (
      <DividerFrame theme={theme} isDark={isDark} eventTag={frame.eventTag} index={frame.index} sub={frame.sub} moodColor={frame.moodColor} />
    );
  }
  if (frame.kind === 'closing') {
    body = <ClosingFrame theme={theme} isDark={isDark} message={plan.closingCard.message} names={names} date={date} />;
  }
  if (frame.kind === 'segment') {
    const { segment } = frame;
    if (segment.type === 'voice') {
      body = (
        <VoiceFrame
          theme={theme}
          isDark={isDark}
          lead={segment.caption || 'A voice note'}
          transcript={segment.subtitle}
          durationLabel={formatClock(segment.durationMs)}
          moodColor={segment.mood ? moodColors[segment.mood] : '#C79E5F'}
        />
      );
    } else {
      const clip = stills.get(segment.memoryId);
      const still = segment.type === 'video' ? (clip?.length ? clip[videoThumbIndex(elapsedMs, clip.length)] : null) : { uri: segment.uri };
      body = <MediaSlide segment={segment} theme={theme} still={still} />;
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: isDark ? '#1A1512' : '#F6F1EA' }}>
      <View style={[StyleSheet.absoluteFill, { opacity, transform: [{ translateX: (translateXPercent / 100) * width }] }]}>{body}</View>
    </View>
  );
}
