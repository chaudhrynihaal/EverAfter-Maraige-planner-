import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { Avatar } from '../../components/Avatar';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useVault } from '../../storage/repositories/useVault';
import { useProfile } from '../../storage/repositories/useProfile';
import { useCouplePhoto } from '../../storage/repositories/useCouplePhoto';
import { useVideoGuestbook } from '../../storage/repositories/useVideoGuestbook';
import { useGuestPhotos } from '../../storage/repositories/useGuestPhotos';
import { MoreStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'MoreMenu'>;

const GRID_ITEMS: { key: keyof MoreStackParamList; label: string; subtitle: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { key: 'MemoryTimeline', label: 'Memories', subtitle: 'Everything you captured', icon: 'images-outline' },
  { key: 'Montage', label: 'Wedding journal', subtitle: 'Turn moments into a reel', icon: 'film-outline' },
  { key: 'GuestSubmissions', label: 'Guest moments', subtitle: 'Review what guests shared', icon: 'checkmark-done-outline' },
  { key: 'AskVera', label: 'Ask Vera', subtitle: 'Planning assistant', icon: 'sparkles-outline' },
  { key: 'Mediator', label: 'Mediator', subtitle: 'Find a compromise', icon: 'git-compare-outline' },
  { key: 'VideoGuestbook', label: 'Video guestbook', subtitle: 'Guest messages · kiosk', icon: 'videocam-outline' },
  { key: 'GuestPhotos', label: 'Guest photos', subtitle: 'Shared photo gallery', icon: 'images-outline' },
  { key: 'ArPreview', label: 'Venue preview', subtitle: 'Camera mock-up', icon: 'camera-outline' },
  { key: 'Backup', label: 'Backup', subtitle: 'Export · import · reset', icon: 'cloud-upload-outline' },
  { key: 'PaywallPreview', label: 'Upgrade sheets', subtitle: 'Preview only, no purchases', icon: 'pricetag-outline' },
];

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

export function MoreMenuScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { vault } = useVault();
  const { profile } = useProfile();
  const heroPhoto = useCouplePhoto();
  const { entries: videoEntries } = useVideoGuestbook();
  const { entries: photoEntries } = useGuestPhotos();

  const recentSince = Date.now() - ONE_DAY_MS;
  const recentVideos = videoEntries.filter((e) => new Date(e.createdAt).getTime() > recentSince).length;
  const recentPhotos = photoEntries.filter((e) => new Date(e.createdAt).getTime() > recentSince).length;
  const recentTotal = recentVideos + recentPhotos;

  const vaultLabel = vault.decoyMode ? 'Notes' : 'The Vault';
  const vaultSubtitle = vault.decoyMode ? 'Quick notes' : 'PIN-protected · shows as "Notes" in decoy mode';
  const vaultIcon = vault.decoyMode ? 'document-text-outline' : 'lock-closed-outline';

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md }}>
        <Pressable onPress={() => navigation.navigate('Settings')} accessibilityRole="button" accessibilityLabel="Open settings">
          <Avatar name={`${profile.partner1Name} ${profile.partner2Name}`} photoUri={heroPhoto} size={48} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>
            {profile.partner1Name} &amp; {profile.partner2Name}
          </Text>
          <Text style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary }}>More</Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Settings')}
          style={[{ height: 36, paddingHorizontal: spacing.md, borderRadius: 999, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, shadows.card]}
        >
          <Text style={{ fontSize: 13, fontWeight: '500', color: colors.textPrimary }}>Settings</Text>
        </Pressable>
      </View>

      <Pressable
        onPress={() => navigation.navigate(recentPhotos >= recentVideos ? 'GuestPhotos' : 'VideoGuestbook')}
        style={[
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.md,
            backgroundColor: colors.surface,
            borderRadius: 24,
            padding: spacing.lg - 2,
            marginBottom: spacing.lg,
          },
          shadows.card,
        ]}
      >
        <View style={{ width: 64, height: 64, borderRadius: 16, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="heart-outline" size={26} color={colors.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase', color: colors.primary }}>Guestbook</Text>
          <Text style={{ fontFamily: fonts.serif, fontSize: 22, color: colors.textPrimary, marginTop: 4 }}>
            {recentTotal > 0 ? `${recentTotal} new message${recentTotal === 1 ? '' : 's'}` : `${videoEntries.length + photoEntries.length} messages`}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 4 }}>
            {recentVideos} video{recentVideos === 1 ? '' : 's'} · {recentPhotos} photo{recentPhotos === 1 ? '' : 's'} since yesterday
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
      </Pressable>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 2, marginBottom: spacing.md }}>
        {GRID_ITEMS.map((item) => (
          <Pressable
            key={item.key}
            onPress={() => navigation.navigate(item.key as any)}
            style={[
              { width: '47%', backgroundColor: colors.surface, borderRadius: 20, padding: spacing.md + 2 },
              shadows.card,
            ]}
          >
            <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={item.icon} size={20} color={colors.textPrimary} />
            </View>
            <Text style={{ fontSize: 15, fontWeight: '500', color: colors.textPrimary, marginTop: 12 }}>{item.label}</Text>
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 2 }}>{item.subtitle}</Text>
          </Pressable>
        ))}
      </View>

      <Pressable
        onPress={() => navigation.navigate('VaultGate')}
        style={[{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.secondary, borderRadius: 20, padding: spacing.md + 2, marginBottom: spacing.lg }, shadows.hero]}
      >
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={vaultIcon} size={20} color={colors.background} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, fontWeight: '500', color: colors.background }}>{vaultLabel}</Text>
          <Text style={{ fontSize: 11, color: colors.background, opacity: 0.7, marginTop: 2 }}>{vaultSubtitle}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.5)" />
      </Pressable>
    </Screen>
  );
}
