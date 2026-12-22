import React, { useEffect, useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { PurchasesOffering } from 'react-native-purchases';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { MoreStackParamList } from '../../navigation/types';
import { AskVeraPaywallSheet } from '../../components/paywall/sheets/AskVeraPaywallSheet';
import { GuestPhotosPaywallSheet } from '../../components/paywall/sheets/GuestPhotosPaywallSheet';
import { MontagePaywallSheet } from '../../components/paywall/sheets/MontagePaywallSheet';
import { ArPreviewPaywallSheet } from '../../components/paywall/sheets/ArPreviewPaywallSheet';
import { InvitesPaywallSheet } from '../../components/paywall/sheets/InvitesPaywallSheet';
import { GuestCapacityPaywallSheet } from '../../components/paywall/sheets/GuestCapacityPaywallSheet';
import {
  PRODUCT_IDS,
  purchasesConfigured,
  fetchCurrentOffering,
  findPackage,
  purchasePackage,
  restorePurchases,
} from '../../services/purchases';

type Props = NativeStackScreenProps<MoreStackParamList, 'PaywallPreview'>;

// Not a shipped feature — a QA entry point so each upgrade sheet can be
// opened and checked (light/dark, both plan/tier options), and now also to
// exercise the real RevenueCat purchase flow once products/entitlements
// exist in the dashboard, without wiring usage-limit triggers into every
// screen yet. See src/services/purchases.ts.
type SheetKey = 'vera' | 'guestPhotos' | 'montage' | 'arPreview' | 'invites' | 'guestCapacity';

const ROWS: { key: SheetKey; label: string; subtitle: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { key: 'vera', label: 'Ask Vera + Mediator', subtitle: 'Subscription · monthly/annual', icon: 'sparkles-outline' },
  { key: 'guestPhotos', label: 'Guest Photos & Video Guestbook', subtitle: 'One-time · lift the cap', icon: 'images-outline' },
  { key: 'montage', label: 'Montage', subtitle: 'One-time · wedding journal', icon: 'film-outline' },
  { key: 'arPreview', label: 'AR Venue Preview', subtitle: 'One-time · unlock', icon: 'camera-outline' },
  { key: 'invites', label: 'Generate Invites', subtitle: 'One-time · template pack', icon: 'mail-outline' },
  { key: 'guestCapacity', label: 'Guest list & seating', subtitle: 'One-time · capacity tier', icon: 'people-outline' },
];

export function PaywallPreviewScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const [open, setOpen] = useState<SheetKey | null>(null);
  const [offering, setOffering] = useState<PurchasesOffering | null>(null);

  useEffect(() => {
    if (!purchasesConfigured) return;
    fetchCurrentOffering().then(setOffering).catch(() => {});
  }, []);

  const close = () => setOpen(null);

  const buy = async (productId: string, label: string) => {
    close();
    if (!purchasesConfigured) {
      Alert.alert(label, 'RevenueCat isn’t configured on this platform/build — no real purchase was made.');
      return;
    }
    const pkg = findPackage(offering, productId);
    if (!pkg) {
      Alert.alert(label, `No RevenueCat product "${productId}" found in the current Offering yet.`);
      return;
    }
    try {
      await purchasePackage(pkg);
      Alert.alert(label, 'Purchase complete — entitlement unlocked.');
    } catch (error: any) {
      if (!error?.userCancelled) Alert.alert('Purchase failed', error?.message ?? 'Something went wrong.');
    }
  };

  const restore = async () => {
    close();
    if (!purchasesConfigured) {
      Alert.alert('Restore purchases', 'RevenueCat isn’t configured on this platform/build.');
      return;
    }
    try {
      await restorePurchases();
      Alert.alert('Restore purchases', 'Restored — entitlements refreshed.');
    } catch (error: any) {
      Alert.alert('Restore failed', error?.message ?? 'Something went wrong.');
    }
  };

  const priceFor = (productId: string) => findPackage(offering, productId)?.product.priceString;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Upgrade sheets" subtitle="Real purchases if RevenueCat products exist" onBack={() => navigation.goBack()} />
      <Screen edges={['left', 'right']}>
        <View style={{ gap: spacing.sm }}>
          {ROWS.map((row) => (
            <Pressable
              key={row.key}
              onPress={() => setOpen(row.key)}
              style={[
                {
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: spacing.md,
                  backgroundColor: colors.surface,
                  borderRadius: 18,
                  padding: spacing.md,
                },
                shadows.card,
              ]}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: colors.background,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name={row.icon} size={18} color={colors.textPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: colors.textPrimary }}>{row.label}</Text>
                <Text style={{ fontFamily: fonts.sans, fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>{row.subtitle}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />
            </Pressable>
          ))}
        </View>
      </Screen>

      <AskVeraPaywallSheet
        visible={open === 'vera'}
        onClose={close}
        monthlyPrice={priceFor(PRODUCT_IDS.veraMonthly)}
        annualPrice={priceFor(PRODUCT_IDS.veraAnnual)}
        onPurchase={(plan) => buy(plan === 'monthly' ? PRODUCT_IDS.veraMonthly : PRODUCT_IDS.veraAnnual, 'Ask Vera')}
        onRestore={restore}
      />
      <GuestPhotosPaywallSheet
        visible={open === 'guestPhotos'}
        onClose={close}
        price={priceFor(PRODUCT_IDS.guestMediaUnlimited)}
        onPurchase={() => buy(PRODUCT_IDS.guestMediaUnlimited, 'Guest photos & video')}
        onRestore={restore}
      />
      <MontagePaywallSheet
        visible={open === 'montage'}
        onClose={close}
        price={priceFor(PRODUCT_IDS.montageUnlock)}
        onPurchase={() => buy(PRODUCT_IDS.montageUnlock, 'Montage')}
        onRestore={restore}
      />
      <ArPreviewPaywallSheet
        visible={open === 'arPreview'}
        onClose={close}
        price={priceFor(PRODUCT_IDS.arPreviewUnlock)}
        onPurchase={() => buy(PRODUCT_IDS.arPreviewUnlock, 'AR venue preview')}
        onRestore={restore}
      />
      <InvitesPaywallSheet
        visible={open === 'invites'}
        onClose={close}
        price={priceFor(PRODUCT_IDS.inviteTemplatesUnlock)}
        onPurchase={() => buy(PRODUCT_IDS.inviteTemplatesUnlock, 'Invite templates')}
        onRestore={restore}
      />
      <GuestCapacityPaywallSheet
        visible={open === 'guestCapacity'}
        onClose={close}
        unlimitedPrice={priceFor(PRODUCT_IDS.guestCapacityUnlimited)}
        onPurchase={(tier) => (tier === 'unlimited' ? buy(PRODUCT_IDS.guestCapacityUnlimited, 'Guest capacity') : close())}
        onRestore={restore}
      />
    </SafeAreaView>
  );
}
