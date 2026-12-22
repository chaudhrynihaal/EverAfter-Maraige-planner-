import React, { useState } from 'react';
import { View, Text, ScrollView, Image, Pressable, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { Header } from '../../components/Header';
import { EmptyState } from '../../components/EmptyState';
import { InlineNotice } from '../../components/InlineNotice';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useMemories } from '../../storage/repositories/useMemories';
import { useMemorySync } from '../../storage/repositories/useMemorySync';
import { useProfile } from '../../storage/repositories/useProfile';
import { MemoryCard } from '../../components/memory/MemoryCard';
import { guestMomentUrl } from '../../config/guestMoments';
import { supabaseConfigured } from '../../services/supabase';
import { MoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'GuestSubmissions'>;

// Guest uploads land as 'pending' and stay out of the couple's timeline
// until they're reviewed here — nothing a guest sends appears unreviewed.
export function GuestSubmissionsScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { pendingGuestMemories, moderateGuestMemory } = useMemories();
  const { pullRemote } = useMemorySync();
  const { profile } = useProfile();
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);

  const decide = async (id: string, status: 'approved' | 'rejected') => {
    setBusyId(id);
    const result = await moderateGuestMemory(id, status);
    setBusyId(null);
    if (!result.ok) {
      setError('That was saved on this device but could not reach the server yet — it will sync when you are back online.');
    }
  };

  const refresh = async () => {
    setRefreshing(true);
    await pullRemote();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header
        title="Guest submissions"
        subtitle={`${pendingGuestMemories.length} waiting`}
        onBack={() => navigation.goBack()}
        rightLabel={supabaseConfigured ? 'Show QR' : undefined}
        onRightPress={() => setShowQr(true)}
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 140 }}
        refreshControl={undefined}
        onScrollEndDrag={(e) => {
          if (e.nativeEvent.contentOffset.y < -70 && !refreshing) refresh();
        }}
      >
        {!!error && <InlineNotice message={error} tone="honey" actions={[{ label: 'Dismiss', onPress: () => setError(null) }]} />}

        {pendingGuestMemories.length === 0 ? (
          <EmptyState
            icon="checkmark"
            iconCircle
            title="Nothing to review"
            subtitle="Moments your guests share will land here first, so you decide what joins your timeline."
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {pendingGuestMemories.map((memory) => {
              const busy = busyId === memory.id;
              return (
                <View key={memory.id}>
                  <MemoryCard memory={memory} onPress={() => navigation.navigate('MemoryDetail', { memoryId: memory.id })} />

                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
                      <Pressable
                        onPress={() => decide(memory.id, 'rejected')}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel={`Reject ${memory.guestName || 'guest'} submission`}
                        style={{
                          flex: 1,
                          height: 44,
                          borderRadius: 999,
                          backgroundColor: colors.fieldBackground,
                          alignItems: 'center',
                          justifyContent: 'center',
                          opacity: busy ? 0.6 : 1,
                        }}
                      >
                        <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.textSecondary }}>Not this one</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => decide(memory.id, 'approved')}
                        disabled={busy}
                        accessibilityRole="button"
                        accessibilityLabel={`Approve ${memory.guestName || 'guest'} submission`}
                        style={{
                          flex: 1,
                          height: 44,
                          borderRadius: 999,
                          backgroundColor: colors.secondary,
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexDirection: 'row',
                          gap: 6,
                          opacity: busy ? 0.6 : 1,
                        }}
                      >
                        <Ionicons name="checkmark" size={15} color={colors.background} />
                        <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: colors.background }}>Add to timeline</Text>
                      </Pressable>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Modal visible={showQr} transparent animationType="fade" onRequestClose={() => setShowQr(false)}>
        <Pressable
          style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center' }}
          onPress={() => setShowQr(false)}
          accessibilityLabel="Close"
        >
          <View style={[{ backgroundColor: colors.surface, borderRadius: 28, padding: spacing.lg, alignItems: 'center', gap: spacing.md }, shadows.hero]}>
            <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary }}>Guests scan to share</Text>
            <QRCode value={guestMomentUrl(profile.weddingId, profile.weddingSecret)} size={200} color={colors.textPrimary} backgroundColor={colors.surface} />
            <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center', maxWidth: 240, lineHeight: 17 }}>
              A photo or short video from their own phone. Everything lands here for you to approve first.
            </Text>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
