import React, { useEffect, useRef, useState } from 'react';
import { View, Text, ScrollView, Pressable, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useEvent } from 'expo';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { TextField } from '../../components/TextField';
import { Button } from '../../components/Button';
import { BottomSheet } from '../../components/BottomSheet';
import { EmptyState } from '../../components/EmptyState';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useVideoGuestbook } from '../../storage/repositories/useVideoGuestbook';
import { useProfile } from '../../storage/repositories/useProfile';
import { VideoGuestbookEntry } from '../../storage/types';
import { MoreStackParamList } from '../../navigation/types';
import { supabase, supabaseConfigured } from '../../services/supabase';
import { guestRecordUrl } from '../../config/guestGuestbook';
import { saveMediaToLibrary } from '../../services/mediaDownload';

type Props = NativeStackScreenProps<MoreStackParamList, 'VideoGuestbook'>;

const MAX_DURATION = 15;

// Mounted only while a video is being viewed — useVideoPlayer needs to be
// created fresh per source, and unmounting releases the player cleanly.
//
// `mirror` reflects the guest's own "Flip View" choice on the recording
// page (stored per-submission), not a guess — whether a phone's front
// camera saves mirrored or true-orientation footage is inconsistent across
// devices, so the guest is the only one who can actually judge which looks
// right for their own recording.
//
// Custom play/pause overlay instead of nativeControls: mirroring is applied
// as a transform on the VideoView itself, and with native controls that
// transform flips the OS's own playback chrome right along with the video
// (play triangle pointing the wrong way, skip buttons swapped) since
// they're rendered as one native view. Disabling nativeControls and
// building a minimal custom control outside the transformed view keeps the
// video mirrored without ever touching the controls.
function GuestbookVideoPlayer({ uri, mirror }: { uri: string; mirror?: boolean }) {
  const player = useVideoPlayer(uri, (p) => {
    p.play();
  });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });

  return (
    <Pressable
      onPress={() => (isPlaying ? player.pause() : player.play())}
      accessibilityRole="button"
      accessibilityLabel={isPlaying ? 'Pause video' : 'Play video'}
      style={{ width: '100%', height: 400, borderRadius: 16, overflow: 'hidden', backgroundColor: '#000' }}
    >
      <VideoView
        player={player}
        style={{ flex: 1, transform: mirror ? [{ scaleX: -1 }] : undefined }}
        nativeControls={false}
        contentFit="contain"
      />
      {!isPlaying && (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="play" size={26} color="#FFFFFF" style={{ marginLeft: 3 }} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

export function VideoGuestbookScreen({ route, navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { entries, addEntry, deleteEntry, syncFromCloud } = useVideoGuestbook();
  const { profile } = useProfile();
  const [cameraPerm, requestCameraPerm] = useCameraPermissions();
  const [micPerm, requestMicPerm] = useMicrophonePermissions();
  const [recording, setRecording] = useState(false);
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [elapsed, setElapsed] = useState(0);
  const [recordOpen, setRecordOpen] = useState(false);
  const [pendingUri, setPendingUri] = useState<string | null>(null);
  const [guestName, setGuestName] = useState('');
  const [startedAt, setStartedAt] = useState(0);
  const [kiosk, setKiosk] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [playingEntry, setPlayingEntry] = useState<VideoGuestbookEntry | null>(null);
  const [downloading, setDownloading] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  // Deep link from the guestbook QR (everafter://guestbook/record) lands here
  // with mode=record — jump straight into kiosk recording, skipping the list.
  useEffect(() => {
    if (route.params?.mode === 'record') {
      setKiosk(true);
      setRecordOpen(true);
    }
  }, [route.params?.mode]);

  // Pulls in videos guests submitted from their own phone (recorded on the
  // separate web page, uploaded to Supabase) — once on open/focus, then live
  // via Realtime for the rest of the time this screen stays mounted, so new
  // guest messages show up during the reception without re-opening anything.
  useEffect(() => {
    if (!supabaseConfigured) return;
    syncFromCloud().catch(() => {});
    const unsubscribeFocus = navigation.addListener('focus', () => {
      syncFromCloud().catch(() => {});
    });
    const channel = supabase
      .channel('guestbook_submissions_changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'guestbook_submissions' }, () => {
        syncFromCloud().catch(() => {});
      })
      .subscribe();
    return () => {
      unsubscribeFocus();
      supabase.removeChannel(channel);
    };
  }, [navigation]);

  // Live "0:07 / 0:15" readout while the camera is recording.
  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setElapsed(Math.min(MAX_DURATION, Math.round((Date.now() - startedAt) / 1000))), 250);
    return () => clearInterval(id);
  }, [recording, startedAt]);

  const startKioskMode = () => {
    setKiosk(true);
    setJustSaved(false);
    setFacing('front');
    setRecordOpen(true);
  };

  const flipCamera = () => setFacing((f) => (f === 'front' ? 'back' : 'front'));

  const exitKioskMode = () => {
    setKiosk(false);
    setJustSaved(false);
    setRecordOpen(false);
    setPendingUri(null);
    setGuestName('');
  };

  const startRecording = async () => {
    if (!cameraPerm?.granted) await requestCameraPerm();
    if (!micPerm?.granted) await requestMicPerm();
    if (!cameraRef.current) return;
    setRecording(true);
    setElapsed(0);
    setStartedAt(Date.now());
    const video = await cameraRef.current.recordAsync({ maxDuration: MAX_DURATION });
    if (video) setPendingUri(video.uri);
  };

  const stopRecording = () => {
    cameraRef.current?.stopRecording();
    setRecording(false);
  };

  const saveEntry = () => {
    if (!pendingUri) return;
    const duration = Math.round((Date.now() - startedAt) / 1000);
    addEntry(guestName.trim() || 'A guest', pendingUri, duration);
    setPendingUri(null);
    setGuestName('');
    if (kiosk) {
      setJustSaved(true);
    } else {
      setRecordOpen(false);
    }
  };

  const recordAnother = () => {
    setJustSaved(false);
  };

  const downloadVideo = async (entry: VideoGuestbookEntry) => {
    if (downloading) return;
    setDownloading(true);
    try {
      const ext = entry.cloudVideoPath?.includes('.') ? entry.cloudVideoPath.split('.').pop() : 'mp4';
      await saveMediaToLibrary(entry.uri, `${entry.id}.${ext}`);
      Alert.alert('Saved', 'Video saved to your photo library.');
    } catch (err: any) {
      Alert.alert('Could not save', err?.message ?? 'Something went wrong saving this video.');
    } finally {
      setDownloading(false);
    }
  };

  const confirmDelete = (entry: VideoGuestbookEntry) => {
    const message = entry.source === 'cloud'
      ? `${entry.guestName}'s video will be permanently removed, including from Supabase storage.`
      : `${entry.guestName}'s video will be permanently removed.`;
    Alert.alert('Delete this message?', message, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const result = await deleteEntry(entry.id);
          if (result.ok) {
            setPlayingEntry(null);
          } else {
            Alert.alert('Could not delete', 'Check your connection and try again.');
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header
        title="Video guestbook"
        subtitle={`${entries.length} message${entries.length === 1 ? '' : 's'}`}
        onBack={kiosk ? undefined : () => navigation.goBack()}
        rightLabel={kiosk ? 'Exit kiosk' : undefined}
        onRightPress={kiosk ? exitKioskMode : undefined}
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl }}>
        {supabaseConfigured && (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md }}>
            <View style={{ width: 90, alignItems: 'center', justifyContent: 'center' }}>
              <QRCode value={guestRecordUrl(profile.weddingId, profile.weddingSecret)} size={90} color={colors.textPrimary} backgroundColor={colors.surface} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>
                Guests scan to record
              </Text>
              <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, marginTop: 4 }}>Leave us a message</Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4, lineHeight: 17 }}>
                Up to {MAX_DURATION} seconds from their own phone — no app needed.
              </Text>
            </View>
          </Card>
        )}

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <Button label="Start kiosk mode" onPress={startKioskMode} style={{ flex: 1 }} />
          <Button label="Record now" onPress={() => setRecordOpen(true)} variant="secondary" style={{ flex: 1 }} />
        </View>

        {entries.length === 0 ? (
          <EmptyState icon="videocam-outline" title="No messages yet" subtitle="Recordings will appear here." />
        ) : (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: spacing.lg, marginBottom: spacing.sm }}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>Messages</Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>hold to delete</Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 2 }}>
              {entries.map((e) => (
                <Pressable
                  key={e.id}
                  onPress={() => setPlayingEntry(e)}
                  onLongPress={() => confirmDelete(e)}
                  style={[{ width: '47%', backgroundColor: colors.surface, borderRadius: 20, padding: 10 }, shadows.card]}
                >
                  <View style={{ height: 110, borderRadius: 14, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
                    <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' }}>
                      <Ionicons name="play" size={16} color={colors.textPrimary} />
                    </View>
                  </View>
                  <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary, marginTop: 10 }} numberOfLines={1}>
                    {e.guestName}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>
                    0:{String(e.durationSeconds).padStart(2, '0')} · {e.source === 'cloud' ? 'from their phone' : 'kiosk'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <BottomSheet visible={recordOpen} onClose={kiosk ? () => {} : () => setRecordOpen(false)} maxHeightRatio={0.95}>
        {justSaved ? (
          <View style={{ alignItems: 'center', paddingVertical: spacing.lg }}>
            <Text style={{ fontSize: 40, marginBottom: spacing.sm }}>🎉</Text>
            <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.xs, textAlign: 'center' }}>Thank you!</Text>
            <Text style={{ color: colors.textSecondary, marginBottom: spacing.lg, textAlign: 'center' }}>Your message has been saved to the guestbook.</Text>
            <Button label="Record another message" onPress={recordAnother} fullWidth style={{ marginBottom: spacing.sm }} />
            <Button label="Exit kiosk mode" onPress={exitKioskMode} variant="secondary" fullWidth />
          </View>
        ) : (
          <>
            <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>Record a message</Text>
            {!pendingUri ? (
              <View style={{ height: 400, borderRadius: 20, overflow: 'hidden', marginBottom: spacing.md }}>
                <CameraView ref={cameraRef} style={{ flex: 1 }} facing={facing} mode="video" />
                {!recording && (
                  <Pressable
                    onPress={flipCamera}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Switch camera"
                    style={{
                      position: 'absolute',
                      top: 16,
                      right: 16,
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      backgroundColor: 'rgba(0,0,0,0.45)',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="camera-reverse-outline" size={22} color="#FFFFFF" />
                  </Pressable>
                )}
                {recording && (
                  <View
                    style={{
                      position: 'absolute',
                      top: 16,
                      alignSelf: 'center',
                      height: 34,
                      paddingHorizontal: 12,
                      borderRadius: 999,
                      backgroundColor: 'rgba(0,0,0,0.45)',
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#E5484D' }} />
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '500' }}>
                      0:{String(elapsed).padStart(2, '0')} / 0:{String(MAX_DURATION).padStart(2, '0')}
                    </Text>
                  </View>
                )}
                <Pressable
                  onPress={recording ? stopRecording : startRecording}
                  style={{
                    position: 'absolute',
                    bottom: 16,
                    alignSelf: 'center',
                    width: 76,
                    height: 76,
                    borderRadius: 38,
                    alignItems: 'center',
                    justifyContent: 'center',
                    shadowColor: '#000',
                    shadowOpacity: 0.35,
                    shadowRadius: 14,
                    borderWidth: 5,
                    borderColor: '#FFFFFF',
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={recording ? 'Stop recording' : 'Start recording'}
                >
                  <View style={{ width: 30, height: 30, borderRadius: recording ? 7 : 15, backgroundColor: '#E5484D' }} />
                </Pressable>
              </View>
            ) : (
              <View>
                <Text style={{ color: colors.textPrimary, marginBottom: spacing.md }}>Message recorded! Who is it from?</Text>
                <TextField label="Guest name" value={guestName} onChangeText={setGuestName} />
                <Button label="Save to guestbook" onPress={saveEntry} fullWidth style={{ marginBottom: spacing.lg }} />
              </View>
            )}
          </>
        )}
      </BottomSheet>

      <BottomSheet visible={!!playingEntry} onClose={() => setPlayingEntry(null)} fixed maxHeightRatio={0.7}>
        {playingEntry && (
          <>
            <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.xs }}>{playingEntry.guestName}</Text>
            <Text style={{ color: colors.textSecondary, marginBottom: spacing.md }}>{playingEntry.durationSeconds}s message</Text>
            <GuestbookVideoPlayer uri={playingEntry.uri} mirror={!!playingEntry.mirrored} />
            <Button
              label={downloading ? 'Saving…' : 'Download video'}
              onPress={() => downloadVideo(playingEntry)}
              disabled={downloading}
              variant="secondary"
              fullWidth
              style={{ marginTop: spacing.md }}
            />
            <Button label="Delete message" onPress={() => confirmDelete(playingEntry)} variant="tertiary" fullWidth style={{ marginTop: spacing.sm, marginBottom: spacing.lg }} />
          </>
        )}
      </BottomSheet>
    </SafeAreaView>
  );
}
