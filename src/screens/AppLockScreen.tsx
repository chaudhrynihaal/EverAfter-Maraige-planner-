import React, { useEffect, useRef, useState } from 'react';
import { View, Text } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { useProfile } from '../storage/repositories/useProfile';
import { PinPad } from '../components/PinPad';
import { getLockoutUntil, setLockoutUntil } from '../storage/secureProfile';

// Persisted (not just component state) so closing and reopening the app
// can't be used to reset a running lockout. After this many wrong guesses
// in a row, the PIN pad is disabled for LOCKOUT_MS — a 4-digit PIN has only
// 10,000 combinations, so nothing was stopping rapid brute-forcing before.
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

export function AppLockScreen({ onUnlock }: { onUnlock: () => void }) {
  const { colors, spacing, shadows } = useTheme();
  const { profile } = useProfile();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockedUntil, setLockedUntilState] = useState(0);
  const [now, setNow] = useState(Date.now());
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const locked = now < lockedUntil;

  useEffect(() => {
    getLockoutUntil().then(setLockedUntilState);
  }, []);

  useEffect(() => {
    if (!locked) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [locked]);

  const tryBiometric = React.useCallback(async () => {
    if (locked) return;
    const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock The Wedding Journal' });
    if (result.success) onUnlock();
  }, [onUnlock, locked]);

  useEffect(() => {
    if (profile.biometricEnabled && !locked) tryBiometric();
    // Only on mount/lock-state-cleared — re-running this on every
    // `tryBiometric` identity change would re-prompt Face ID after every
    // wrong PIN digit typed alongside it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locked]);

  useEffect(() => {
    if (locked || pin.length !== 4) return;
    if (pin === profile.appLockPin) {
      setAttempts(0);
      onUnlock();
      return;
    }
    const nextAttempts = attempts + 1;
    setAttempts(nextAttempts);
    setError(true);
    if (nextAttempts >= MAX_ATTEMPTS) {
      const until = Date.now() + LOCKOUT_MS;
      setLockedUntilState(until);
      setLockoutUntil(until).catch(() => {});
      setAttempts(0);
    }
    resetTimer.current = setTimeout(() => {
      setPin('');
      setError(false);
    }, 500);
  }, [pin]);

  // Cancel the pending "clear wrong PIN" reset if this screen unmounts
  // first (e.g. a biometric unlock succeeds while it's still pending) —
  // otherwise it fires setState against an unmounted component.
  useEffect(() => {
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, []);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.xl, paddingTop: spacing.xl, paddingBottom: spacing.lg }}>
        <View style={[{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }, shadows.card]}>
          <Ionicons name="lock-closed-outline" size={26} color={colors.textPrimary} />
        </View>
        <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.serif, fontSize: 26, color: colors.textPrimary, marginTop: 20 }}>
          Enter your PIN
        </Text>
        <Text style={{ fontSize: 13, color: colors.textSecondary, marginTop: 6 }}>
          {locked ? `Too many attempts — try again in ${Math.ceil((lockedUntil - now) / 1000)}s` : 'Locked after 5 minutes away'}
        </Text>
        <View style={{ marginTop: 28 }}>
          <PinPad
            value={pin}
            onChange={setPin}
            onBiometric={profile.biometricEnabled ? tryBiometric : undefined}
            disabled={locked}
          />
        </View>
        <Text style={{ marginTop: 'auto', fontFamily: fonts.sansMedium, fontSize: 13, color: colors.primary, opacity: error && !locked ? 1 : 0 }}>
          Incorrect PIN — try again
        </Text>
      </View>
    </SafeAreaView>
  );
}
