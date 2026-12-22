import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Image, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { BottomSheet } from '../BottomSheet';
import { TextField } from '../TextField';
import { Button } from '../Button';
import { InlineNotice } from '../InlineNotice';
import { MoodChips } from './MoodChips';
import { VoiceNoteRecorder } from './VoiceNoteRecorder';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useMemories } from '../../storage/repositories/useMemories';
import { useProfile } from '../../storage/repositories/useProfile';
import { useTimeline } from '../../storage/repositories/useTimeline';
import { MemoryMood, MemoryPrivacy, MemoryType } from '../../storage/types';
import { matchEventTag } from '../../utils/memoryEvents';
import {
  hasSeenLocationRationale,
  markLocationRationaleSeen,
  openAppSettings,
  tryGetLocation,
} from '../../utils/memoryPermissions';
import { discardCapture, fileSizeBytes, persistCapture } from '../../services/memoryStorage';
import { transcribeVoiceNote } from '../../services/transcription';
import { generateId } from '../../utils/id';

type Step = 'type' | 'voice' | 'details';

interface PendingCapture {
  type: MemoryType;
  uri: string; // already copied into the app's memories folder
  durationSeconds: number | null;
}

interface MemoryCaptureFlowProps {
  visible: boolean;
  onClose: () => void;
  onSaved: (thumbnailUri: string | null) => void;
}

const TYPE_OPTIONS: { type: MemoryType; label: string; hint: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { type: 'photo', label: 'Photo', hint: 'Straight to the shutter', icon: 'camera-outline' },
  { type: 'video', label: 'Video', hint: 'Catch it as it happens', icon: 'videocam-outline' },
  { type: 'voice', label: 'Voice note', hint: 'Say it out loud', icon: 'mic-outline' },
];

export function MemoryCaptureFlow({ visible, onClose, onSaved }: MemoryCaptureFlowProps) {
  const { colors, spacing, shadows } = useTheme();
  const { addMemory, updateMemory } = useMemories();
  const { profile } = useProfile();
  const { events } = useTimeline();

  const [step, setStep] = useState<Step>('type');
  const [pending, setPending] = useState<PendingCapture | null>(null);
  const [caption, setCaption] = useState('');
  const [mood, setMood] = useState<MemoryMood | null>(null);
  const [privacy, setPrivacy] = useState<MemoryPrivacy>('shareable');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ message: string; withSettings: boolean } | null>(null);
  const [locationPrompt, setLocationPrompt] = useState(false);
  const [wantsLocation, setWantsLocation] = useState(true);

  useEffect(() => {
    if (visible) resetState();
  }, [visible]);

  const resetState = () => {
    setStep('type');
    setPending(null);
    setCaption('');
    setMood(null);
    setPrivacy('shareable');
    setBusy(false);
    setNotice(null);
    setLocationPrompt(false);
    setWantsLocation(true);
  };

  // Backing out of the details step throws away the file rather than leaving
  // an orphan in the memories folder that nothing references.
  const cancel = async () => {
    const abandoned = pending?.uri ?? null;
    resetState();
    onClose();
    await discardCapture(abandoned);
  };

  const startCapture = async (type: MemoryType) => {
    setNotice(null);
    if (type === 'voice') {
      setStep('voice');
      return;
    }

    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setNotice({
        message: permission.canAskAgain
          ? 'Camera access is needed to capture a moment.'
          : 'Camera access is off for The Wedding Journal. Turn it on in Settings to capture moments.',
        withSettings: !permission.canAskAgain,
      });
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: type === 'photo' ? ['images'] : ['videos'],
        quality: 0.8,
        videoMaxDuration: 60,
      });
      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      await handleCaptured(type, asset.uri, asset.duration ? Math.round(asset.duration / 1000) : null);
    } catch {
      setNotice({ message: 'Could not open the camera. Please try again.', withSettings: false });
    }
  };

  // Shared by photo/video/voice: copy into permanent storage first, so the
  // details step is already editing something that survives a crash.
  const handleCaptured = async (type: MemoryType, sourceUri: string, durationSeconds: number | null) => {
    setBusy(true);
    const persisted = await persistCapture(sourceUri, generateId(), type);
    setBusy(false);
    if (!persisted.ok || !persisted.uri) {
      setNotice({ message: persisted.error ?? 'Could not save that capture.', withSettings: false });
      setStep('type');
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setPending({ type, uri: persisted.uri, durationSeconds });
    setStep('details');
    hasSeenLocationRationale().then((seen) => setLocationPrompt(!seen));
  };

  const save = async () => {
    if (!pending) return;
    setBusy(true);

    // Location is opportunistic — if the user declined the rationale, or the
    // fix times out, the memory still saves with null coordinates.
    const location = wantsLocation ? await tryGetLocation() : { latitude: null, longitude: null };
    if (locationPrompt) await markLocationRationaleSeen();

    const capturedAt = new Date();
    const memory = addMemory({
      type: pending.type,
      localUri: pending.uri,
      caption,
      mood,
      privacy,
      eventTag: matchEventTag(capturedAt, events, profile.weddingDate),
      latitude: location.latitude,
      longitude: location.longitude,
      durationSeconds: pending.durationSeconds,
      capturedAt: capturedAt.toISOString(),
      capturedBy: profile.activeProfileName || profile.partner1Name || 'Us',
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const thumbnail = pending.type === 'voice' ? null : pending.uri;
    const voiceUri = pending.type === 'voice' ? pending.uri : null;

    resetState();
    onClose();
    onSaved(thumbnail);

    // Transcription runs after the sheet closes and never blocks the save —
    // a failed or unsupported transcription just leaves transcript null.
    if (voiceUri) {
      const size = await fileSizeBytes(voiceUri);
      const transcript = await transcribeVoiceNote(voiceUri, size);
      if (transcript) updateMemory(memory.id, { transcript });
    }
  };

  const eventTagPreview = matchEventTag(new Date(), events, profile.weddingDate);

  return (
    <BottomSheet visible={visible} onClose={cancel} maxHeightRatio={step === 'type' ? 0.55 : 0.9}>
      {step === 'type' && (
        <>
          <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary }}>Capture a moment</Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 2, marginBottom: spacing.md }}>
            It saves here instantly, then syncs when you're back online.
          </Text>

          {!!notice && (
            <InlineNotice
              message={notice.message}
              tone="rose"
              actions={
                notice.withSettings
                  ? [{ label: 'Open Settings', onPress: openAppSettings }]
                  : [{ label: 'Dismiss', onPress: () => setNotice(null) }]
              }
            />
          )}

          <View style={{ gap: spacing.sm, marginBottom: spacing.lg }}>
            {TYPE_OPTIONS.map((option) => (
              <Pressable
                key={option.type}
                onPress={() => startCapture(option.type)}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                style={[
                  {
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    padding: spacing.md,
                    borderRadius: 18,
                    backgroundColor: colors.fieldBackground,
                    opacity: busy ? 0.6 : 1,
                  },
                  shadows.card,
                ]}
              >
                <View
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 22,
                    backgroundColor: colors.secondary,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={option.icon} size={20} color={colors.background} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '500', color: colors.textPrimary }}>{option.label}</Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{option.hint}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
              </Pressable>
            ))}
          </View>
        </>
      )}

      {step === 'voice' && (
        <>
          <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>
            Voice note
          </Text>
          <VoiceNoteRecorder
            onComplete={(uri, duration) => handleCaptured('voice', uri, duration)}
            onPermissionDenied={() => {
              setStep('type');
              setNotice({
                message: 'Microphone access is needed for voice notes. Turn it on in Settings to record one.',
                withSettings: true,
              });
            }}
          />
          <Button label="Back" variant="tertiary" onPress={() => setStep('type')} fullWidth style={{ marginBottom: spacing.lg }} />
        </>
      )}

      {step === 'details' && pending && (
        <>
          <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md }}>
            Add a little context
          </Text>

          <View style={{ flexDirection: 'row', gap: spacing.md, marginBottom: spacing.md, alignItems: 'center' }}>
            <View
              style={{
                width: 72,
                height: 72,
                borderRadius: 16,
                overflow: 'hidden',
                backgroundColor: colors.divider,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {pending.type === 'photo' ? (
                <Image source={{ uri: pending.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              ) : (
                <Ionicons name={pending.type === 'video' ? 'videocam' : 'mic'} size={26} color={colors.textSecondary} />
              )}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textPrimary }}>
                {pending.type === 'photo' ? 'Photo' : pending.type === 'video' ? 'Video' : 'Voice note'}
                {pending.durationSeconds ? ` · ${pending.durationSeconds}s` : ''}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 3 }}>
                {eventTagPreview ? `Tagged to ${eventTagPreview}` : 'Saved with today’s date'}
              </Text>
            </View>
          </View>

          <TextField
            label="Caption (optional)"
            value={caption}
            onChangeText={setCaption}
            placeholder="What was happening?"
            multiline
          />

          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.textSecondary, marginBottom: spacing.xs }}>
            Mood (optional)
          </Text>
          <View style={{ marginHorizontal: -spacing.lg, paddingLeft: spacing.lg, marginBottom: spacing.md }}>
            <MoodChips value={mood} onChange={setMood} />
          </View>

          <PrivacySelector value={privacy} onChange={setPrivacy} />

          {locationPrompt && (
            <InlineNotice
              message="Tag where this happened? The location is stored with the memory on your device and is never shown to guests."
              tone="sage"
              actions={[
                { label: 'Not now', onPress: () => { setWantsLocation(false); setLocationPrompt(false); } },
                { label: 'Add location', onPress: () => { setWantsLocation(true); setLocationPrompt(false); } },
              ]}
            />
          )}

          {!!notice && <InlineNotice message={notice.message} tone="rose" actions={[{ label: 'Dismiss', onPress: () => setNotice(null) }]} />}

          <Button label={busy ? 'Saving…' : 'Save memory'} onPress={save} disabled={busy} fullWidth />
          <Button label="Discard" variant="tertiary" onPress={cancel} fullWidth style={{ marginBottom: spacing.lg }} />
          {busy && <ActivityIndicator color={colors.primary} style={{ marginBottom: spacing.md }} />}
        </>
      )}
    </BottomSheet>
  );
}

// Privacy is deliberately a two-card choice rather than a small switch —
// it decides whether a memory can ever appear in an exported journal, so it
// shouldn't be something anyone flips past without noticing.
function PrivacySelector({ value, onChange }: { value: MemoryPrivacy; onChange: (value: MemoryPrivacy) => void }) {
  const { colors, spacing, shadows } = useTheme();
  const options: { value: MemoryPrivacy; label: string; hint: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
    { value: 'shareable', label: 'Shareable', hint: 'Can appear in your journal', icon: 'sparkles-outline' },
    { value: 'private', label: 'Private', hint: 'Just for you two, never exported', icon: 'lock-closed-outline' },
  ];

  return (
    <View style={{ marginBottom: spacing.md }}>
      <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', color: colors.textSecondary, marginBottom: spacing.xs }}>
        Who is this for?
      </Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${option.label}. ${option.hint}`}
              style={[
                {
                  flex: 1,
                  padding: spacing.md,
                  borderRadius: 16,
                  gap: 6,
                  backgroundColor: selected ? colors.secondary : colors.fieldBackground,
                },
                shadows.card,
              ]}
            >
              <Ionicons name={option.icon} size={18} color={selected ? colors.background : colors.textSecondary} />
              <Text style={{ fontSize: 14, fontWeight: '500', color: selected ? colors.background : colors.textPrimary }}>
                {option.label}
              </Text>
              <Text style={{ fontSize: 11, lineHeight: 15, color: selected ? colors.background : colors.textSecondary, opacity: selected ? 0.8 : 1 }}>
                {option.hint}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
