import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, ActivityIndicator, AppState, AppStateStatus } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../theme/ThemeProvider';
import { useAppData } from '../storage/AppDataContext';
import { OnboardingNavigator } from './OnboardingNavigator';
import { MainTabNavigator } from './MainTabNavigator';
import { AuthNavigator } from './AuthNavigator';
import { AppLockScreen } from '../screens/AppLockScreen';
import { LinkWeddingScreen } from '../screens/auth/LinkWeddingScreen';
import { useAuth } from '../storage/AuthContext';
import { useWeddingLink } from '../storage/repositories/useWeddingLink';
import { useEntitySync } from '../storage/repositories/useEntitySync';
import { supabaseConfigured } from '../services/supabase';
import { RootStackParamList } from './types';
import { requestNotificationPermission, scheduleDailyOverdueCheck } from '../services/notifications';
import { registerPushToken } from '../services/pushNotifications';
import { detectCurrencyFromLocation } from '../services/currencyDetection';
import { useProfile } from '../storage/repositories/useProfile';
import { MemoryFab } from '../components/memory/MemoryFab';

const Stack = createNativeStackNavigator<RootStackParamList>();
const INACTIVITY_LOCK_MS = 5 * 60 * 1000;

// Shared so the memory FAB — which lives outside every navigator — can still
// route into the timeline.
export const navigationRef = createNavigationContainerRef();

// Lets the Video Guestbook's "Scan to Leave a Message" QR code (which encodes
// everafter://guestbook/record) jump straight into kiosk recording — used to
// relaunch the kiosk if the reception device's screen times out and locks.
const linking = {
  prefixes: ['everafter://'],
  config: {
    screens: {
      SettingsTab: {
        screens: {
          VideoGuestbook: 'guestbook/:mode',
        },
      },
    },
  },
};

export function RootNavigator() {
  const { colors, isDark } = useTheme();
  const { data, ready } = useAppData();
  const { setProfile } = useProfile();
  const { userId, ready: authReady } = useAuth();
  const { linked, checking: checkingLink, recheck: recheckLink } = useWeddingLink();
  // Mounted once, here, alongside the other app-wide loops — it only does
  // anything once both a session and a linked wedding exist.
  useEntitySync(linked ? data.profile.weddingId : null, userId);
  const [locked, setLocked] = useState(data.profile.appLockEnabled);
  const [routeName, setRouteName] = useState<string | null>(null);
  const backgroundedAt = useRef<number | null>(null);

  const openTimeline = useCallback(() => {
    if (!navigationRef.isReady()) return;
    (navigationRef as any).navigate('SettingsTab', { screen: 'MemoryTimeline' });
  }, []);

  useEffect(() => {
    if (data.profile.appLockEnabled) setLocked(true);
  }, [data.profile.appLockEnabled]);

  useEffect(() => {
    if (!data.profile.onboardingComplete) return;
    requestNotificationPermission().then((granted) => {
      if (granted) {
        scheduleDailyOverdueCheck();
      }
    });
  }, [data.profile.onboardingComplete]);

  // Lets the partner's changes and guest uploads reach this phone as pushes
  // (supabase/notifications.sql). Quietly does nothing until notifications
  // are allowed, or in Expo Go.
  useEffect(() => {
    if (!userId || !linked || !data.profile.onboardingComplete) return;
    registerPushToken();
  }, [userId, linked, data.profile.onboardingComplete]);

  // One-time, silent currency auto-detect from location, right after
  // onboarding finishes. No button, no blocking — if permission is denied or
  // detection fails it just quietly keeps the default (USD) and the flag
  // still flips so it never asks again; the user can always override it
  // manually from Settings.
  useEffect(() => {
    if (!data.profile.onboardingComplete || data.profile.currencyAutoDetected) return;
    detectCurrencyFromLocation().then((code) => {
      setProfile(code ? { currencyCode: code, currencyAutoDetected: true } : { currencyAutoDetected: true });
    });
  }, [data.profile.onboardingComplete, data.profile.currencyAutoDetected]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state: AppStateStatus) => {
      if (state === 'background' || state === 'inactive') {
        backgroundedAt.current = Date.now();
      } else if (state === 'active' && backgroundedAt.current) {
        const elapsed = Date.now() - backgroundedAt.current;
        if (elapsed > INACTIVITY_LOCK_MS && data.profile.appLockEnabled) setLocked(true);
        backgroundedAt.current = null;
      }
    });
    return () => sub.remove();
  }, [data.profile.appLockEnabled]);

  // Wait for the stored session too, or a signed-in person gets a flash of
  // the sign-in screen on every cold start.
  if (!ready || !authReady || (!!userId && checkingLink)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  // Device-level lock sits outermost on purpose: the PIN guards this phone,
  // whoever happens to be signed in behind it.
  if (data.profile.appLockEnabled && locked) {
    return <AppLockScreen onUnlock={() => setLocked(false)} />;
  }

  // With no Supabase config there are no accounts to be had, so the app
  // stays exactly as it was before any of this: local-only, no gate.
  const needsAuth = supabaseConfigured && !userId;
  const needsWeddingLink = supabaseConfigured && !!userId && !linked;

  const navTheme = {
    ...(isDark ? DarkTheme : DefaultTheme),
    colors: {
      ...(isDark ? DarkTheme.colors : DefaultTheme.colors),
      background: colors.background,
      card: colors.surface,
      primary: colors.primary,
      text: colors.textPrimary,
      border: colors.border,
    },
  };

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navTheme}
      linking={linking as any}
      onReady={() => setRouteName((navigationRef as any).getCurrentRoute()?.name ?? null)}
      onStateChange={() => setRouteName((navigationRef as any).getCurrentRoute()?.name ?? null)}
    >
      {needsAuth ? (
        <AuthNavigator />
      ) : needsWeddingLink ? (
        <LinkWeddingScreen onLinked={recheckLink} />
      ) : data.profile.onboardingComplete ? (
        <MainTabNavigator />
      ) : (
        <OnboardingNavigator />
      )}
      {/* Only once onboarding is done and the app is past the auth/link and
          lock gates — the rest return early or branch above. */}
      {!needsAuth && !needsWeddingLink && data.profile.onboardingComplete && (
        <MemoryFab currentRouteName={routeName} onOpenTimeline={openTimeline} />
      )}
    </NavigationContainer>
  );
}
