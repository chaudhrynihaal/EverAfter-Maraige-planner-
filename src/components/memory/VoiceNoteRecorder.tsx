import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
} from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { InlineNotice } from '../InlineNotice';

export const MAX_VOICE_SECONDS = 180; // 3 minutes

interface VoiceNoteRecorderProps {
  onComplete: (uri: string, durationSeconds: number) => void;
  onPermissionDenied: () => void;
}

const BAR_COUNT = 32;

export function VoiceNoteRecorder({ onComplete, onPermissionDenied }: VoiceNoteRecorderProps) {
  const { colors, spacing, shadows } = useTheme();
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const state = useAudioRecorderState(recorder, 120);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [levels, setLevels] = useState<number[]>(() => new Array(BAR_COUNT).fill(0.08));
  const stoppedRef = useRef(false);

  const seconds = Math.floor(state.durationMillis / 1000);
  const remaining = Math.max(0, MAX_VOICE_SECONDS - seconds);

  // Live waveform. Metering is in dBFS (roughly -160 silent → 0 loudest), so
  // it's normalised into a 0-1 bar height; a flat 0 reading still shows a
  // sliver so the waveform never looks frozen/broken while recording.
  useEffect(() => {
    if (!state.isRecording) return;
    const db = typeof state.metering === 'number' ? state.metering : -60;
    const normalised = Math.max(0.08, Math.min(1, (db + 60) / 60));
    setLevels((prev) => [...prev.slice(1), normalised]);
  }, [state.metering, state.durationMillis, state.isRecording]);

  // Hard stop at the cap rather than letting a forgotten recorder run.
  useEffect(() => {
    if (state.isRecording && seconds >= MAX_VOICE_SECONDS) {
      stop();
    }
  }, [seconds, state.isRecording]);

  // If this unmounts mid-recording (sheet dismissed, app killed), the
  // partial file is abandoned rather than saved — the caller only ever gets
  // a uri through onComplete.
  useEffect(() => {
    return () => {
      if (!stoppedRef.current) {
        recorder.stop().catch(() => {});
      }
    };
  }, []);

  const start = async () => {
    setError(null);
    setStarting(true);
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) {
        onPermissionDenied();
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch {
      setError('Could not start recording. Close anything else using the microphone and try again.');
    } finally {
      setStarting(false);
    }
  };

  const stop = async () => {
    if (stoppedRef.current) return;
    stoppedRef.current = true;
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) {
        stoppedRef.current = false;
        setError('That recording did not save. Please try again.');
        return;
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onComplete(uri, Math.max(1, Math.floor(state.durationMillis / 1000)));
    } catch {
      stoppedRef.current = false;
      setError('Could not finish that recording. Please try again.');
    }
  };

  return (
    <View>
      {!!error && <InlineNotice message={error} tone="rose" actions={[{ label: 'Dismiss', onPress: () => setError(null) }]} />}

      <View
        style={[
          {
            backgroundColor: colors.fieldBackground,
            borderRadius: 24,
            paddingVertical: spacing.lg,
            paddingHorizontal: spacing.md,
            alignItems: 'center',
          },
          shadows.card,
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.md }}>
          {state.isRecording && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#E5484D' }} />}
          <Text style={{ fontFamily: fonts.serif, fontSize: 34, color: colors.textPrimary, letterSpacing: -0.5 }}>
            {formatClock(seconds)}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', height: 48, gap: 3, marginBottom: spacing.md }}>
          {levels.map((level, i) => (
            <View
              key={i}
              style={{
                width: 4,
                borderRadius: 2,
                height: Math.max(4, level * 48),
                backgroundColor: state.isRecording ? colors.primary : colors.divider,
                opacity: state.isRecording ? 0.5 + level * 0.5 : 1,
              }}
            />
          ))}
        </View>

        <Text style={{ fontSize: 12, color: colors.textSecondary, marginBottom: spacing.md }}>
          {state.isRecording ? `${formatClock(remaining)} left` : `Up to ${MAX_VOICE_SECONDS / 60} minutes`}
        </Text>

        <Pressable
          onPress={state.isRecording ? stop : start}
          disabled={starting}
          accessibilityRole="button"
          accessibilityLabel={state.isRecording ? 'Stop recording' : 'Start recording'}
          style={{
            width: 72,
            height: 72,
            borderRadius: 36,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 4,
            borderColor: colors.divider,
            opacity: starting ? 0.6 : 1,
          }}
        >
          {state.isRecording ? (
            <View style={{ width: 26, height: 26, borderRadius: 6, backgroundColor: '#E5484D' }} />
          ) : (
            <Ionicons name="mic" size={30} color={colors.primary} />
          )}
        </Pressable>
      </View>
    </View>
  );
}

function formatClock(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}
