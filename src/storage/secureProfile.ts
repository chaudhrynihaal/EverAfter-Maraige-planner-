// Keychain/Keystore-backed storage for the two profile fields that must
// never sit in the plaintext AsyncStorage blob (see AppDataContext.tsx):
// appLockPin (the whole point of App Lock is defeated if its own PIN is
// readable without unlocking anything) and weddingSecret (the bearer
// credential gating every wedding's guest uploads in Supabase — see
// supabase/wedding_secrets.sql).
import * as SecureStore from 'expo-secure-store';

const WEDDING_SECRET_KEY = 'everafter.weddingSecret';
const APP_LOCK_PIN_KEY = 'everafter.appLockPin';
const LOCKOUT_UNTIL_KEY = 'everafter.appLockLockoutUntil';

export async function loadSecureProfile(): Promise<{ weddingSecret: string | null; appLockPin: string | null }> {
  const [weddingSecret, appLockPin] = await Promise.all([
    SecureStore.getItemAsync(WEDDING_SECRET_KEY),
    SecureStore.getItemAsync(APP_LOCK_PIN_KEY),
  ]);
  return { weddingSecret, appLockPin };
}

export function saveWeddingSecret(secret: string): Promise<void> {
  return SecureStore.setItemAsync(WEDDING_SECRET_KEY, secret);
}

export function saveAppLockPin(pin: string | null): Promise<void> {
  return pin ? SecureStore.setItemAsync(APP_LOCK_PIN_KEY, pin) : SecureStore.deleteItemAsync(APP_LOCK_PIN_KEY);
}

// Survives an app restart, unlike component state — otherwise closing and
// reopening the app would silently reset a PIN-guess lockout.
export async function getLockoutUntil(): Promise<number> {
  const raw = await SecureStore.getItemAsync(LOCKOUT_UNTIL_KEY);
  return raw ? Number(raw) || 0 : 0;
}

export function setLockoutUntil(timestampMs: number): Promise<void> {
  return timestampMs ? SecureStore.setItemAsync(LOCKOUT_UNTIL_KEY, String(timestampMs)) : SecureStore.deleteItemAsync(LOCKOUT_UNTIL_KEY);
}
