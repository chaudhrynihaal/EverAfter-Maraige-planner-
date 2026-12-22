import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Image, Pressable, Alert, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { Header } from '../../components/Header';
import { EmptyState } from '../../components/EmptyState';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useGuestPhotos } from '../../storage/repositories/useGuestPhotos';
import { useProfile } from '../../storage/repositories/useProfile';
import { GuestPhotoEntry } from '../../storage/types';
import { MoreStackParamList } from '../../navigation/types';
import { supabase, supabaseConfigured } from '../../services/supabase';
import { guestPhotoUrl } from '../../config/guestPhotos';
import { saveMediaToLibrary } from '../../services/mediaDownload';

type Props = NativeStackScreenProps<MoreStackParamList, 'GuestPhotos'>;

export function GuestPhotosScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { entries, deleteEntry, syncFromCloud } = useGuestPhotos();
  const { profile } = useProfile();
  const [viewingEntry, setViewingEntry] = useState<GuestPhotoEntry | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [downloading, setDownloading] = useState(false);

  // Pulls in photos guests submitted from their own phone — once on
  // open/focus, then live via Realtime for the rest of the time this screen
  // stays mounted, so new photos show up during the reception without
  // re-opening anything.
  useEffect(() => {
    if (!supabaseConfigured) return;
    syncFromCloud().catch(() => {});
    const unsubscribeFocus = navigation.addListener('focus', () => {
      syncFromCloud().catch(() => {});
    });
    const channel = supabase
      .channel('photo_submissions_changes')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'photo_submissions' }, () => {
        syncFromCloud().catch(() => {});
      })
      .subscribe();
    return () => {
      unsubscribeFocus();
      supabase.removeChannel(channel);
    };
  }, [navigation]);

  const downloadPhoto = async (entry: GuestPhotoEntry) => {
    if (downloading) return;
    setDownloading(true);
    try {
      const ext = entry.cloudPhotoPath.includes('.') ? entry.cloudPhotoPath.split('.').pop() : 'jpg';
      await saveMediaToLibrary(entry.uri, `${entry.id}.${ext}`);
      Alert.alert('Saved', 'Photo saved to your photo library.');
    } catch (err: any) {
      Alert.alert('Could not save', err?.message ?? 'Something went wrong saving this photo.');
    } finally {
      setDownloading(false);
    }
  };

  const confirmDelete = (entry: GuestPhotoEntry) => {
    Alert.alert(
      'Delete this photo?',
      `${entry.guestName}'s photo will be permanently removed, including from Supabase storage.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const result = await deleteEntry(entry.id);
            if (result.ok) {
              setViewingEntry(null);
            } else {
              Alert.alert('Could not delete', 'Check your connection and try again.');
            }
          },
        },
      ]
    );
  };

  const latest = entries[0];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header
        title="Guest photos"
        subtitle={`${entries.length} photos`}
        onBack={() => navigation.goBack()}
        rightLabel={supabaseConfigured ? 'Show QR' : undefined}
        onRightPress={() => setShowQr(true)}
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl }}>
        {latest && (
          <Pressable
            onPress={() => setViewingEntry(latest)}
            style={{ borderRadius: 24, overflow: 'hidden', height: 280, marginBottom: spacing.lg }}
          >
            <Image source={{ uri: latest.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            <View
              style={{
                position: 'absolute',
                left: 16,
                bottom: 16,
                height: 32,
                paddingHorizontal: 12,
                borderRadius: 999,
                backgroundColor: 'rgba(255,255,255,0.92)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: '500', color: '#2A211C' }}>{latest.guestName}</Text>
            </View>
          </Pressable>
        )}

        {entries.length === 0 ? (
          <EmptyState icon="images-outline" title="No photos yet" subtitle="Guest photos will appear here." />
        ) : (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: spacing.sm }}>
              <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>All photos</Text>
              <Text style={{ fontSize: 12, color: colors.textSecondary }}>hold to delete</Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 2 }}>
              {entries.map((e) => (
                <Pressable
                  key={e.id}
                  onPress={() => setViewingEntry(e)}
                  onLongPress={() => confirmDelete(e)}
                  style={{ width: '47%', height: 160, borderRadius: 20, overflow: 'hidden' }}
                >
                  <Image source={{ uri: e.uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                  <Text
                    style={{ position: 'absolute', left: 10, bottom: 10, fontSize: 11, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.5)', textShadowRadius: 6 }}
                    numberOfLines={1}
                  >
                    {e.guestName}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </ScrollView>

      <Modal visible={showQr} transparent animationType="fade" onRequestClose={() => setShowQr(false)}>
        <Pressable style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' }} onPress={() => setShowQr(false)}>
          <Pressable style={{ backgroundColor: colors.surface, borderRadius: 24, padding: spacing.xl, alignItems: 'center' }}>
            <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, marginBottom: spacing.md }}>Scan to share photos</Text>
            <QRCode value={guestPhotoUrl(profile.weddingId, profile.weddingSecret)} size={180} color={colors.textPrimary} backgroundColor={colors.surface} />
            <Text style={{ color: colors.textSecondary, marginTop: spacing.md, textAlign: 'center', fontSize: 12, maxWidth: 220 }}>
              Any guest can scan this with their phone's camera — no app needed.
            </Text>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={!!viewingEntry} transparent animationType="fade" onRequestClose={() => setViewingEntry(null)}>
        <Pressable style={{ flex: 1, backgroundColor: '#1A1512EE', alignItems: 'center', justifyContent: 'center' }} onPress={() => setViewingEntry(null)}>
          {!!viewingEntry && (
            <>
              <Image source={{ uri: viewingEntry.uri }} style={{ width: '100%', height: '70%' }} resizeMode="contain" />
              <Text style={{ color: '#F6F1EA', marginTop: spacing.md, fontSize: 15 }}>{viewingEntry.guestName}</Text>
              <View style={{ flexDirection: 'row', marginTop: spacing.lg, gap: spacing.sm }}>
                <Pressable
                  onPress={() => downloadPhoto(viewingEntry)}
                  disabled={downloading}
                  accessibilityRole="button"
                  accessibilityLabel="Download photo"
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: 'rgba(255,255,255,0.14)',
                    borderRadius: 999,
                    paddingVertical: spacing.sm,
                    paddingHorizontal: spacing.lg,
                    opacity: downloading ? 0.6 : 1,
                  }}
                >
                  <Ionicons name="download-outline" size={18} color="#F6F1EA" />
                  <Text style={{ color: '#F6F1EA', fontWeight: '600', marginLeft: spacing.xs }}>{downloading ? 'Saving…' : 'Download'}</Text>
                </Pressable>
                <Pressable
                  onPress={() => confirmDelete(viewingEntry)}
                  accessibilityRole="button"
                  accessibilityLabel="Delete photo"
                  style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 999, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg }}
                >
                  <Ionicons name="trash-outline" size={18} color="#F6F1EA" />
                  <Text style={{ color: '#F6F1EA', fontWeight: '600', marginLeft: spacing.xs }}>Delete</Text>
                </Pressable>
              </View>
              <Pressable
                onPress={() => setViewingEntry(null)}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={{ position: 'absolute', top: 50, right: 20 }}
              >
                <Ionicons name="close" size={30} color="#F6F1EA" />
              </Pressable>
            </>
          )}
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
