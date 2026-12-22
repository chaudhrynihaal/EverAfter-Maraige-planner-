import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppData } from './types';
import { createDefaultAppData } from './defaults';
import { seedAppData } from './seed';
import { migrateData } from './migrate';
import { setWeddingSecret, registerWeddingSecret, supabaseConfigured } from '../services/supabase';
import { setAIWeddingIdentity } from '../services/aiService';
import { enqueue, requestPump } from '../services/entitySync';
import { diffSyncedEntities, stampChanged } from './syncDomains';
import { loadSecureProfile, saveWeddingSecret, saveAppLockPin } from './secureProfile';

const STORAGE_KEY = 'everafter.appdata.v1';

// appLockPin and weddingSecret never touch this blob — AsyncStorage is
// unencrypted on both platforms, which would defeat App Lock (its own PIN
// readable without unlocking anything) and hand out the Supabase bearer
// secret to anything that can read app storage. Both live in
// Keychain/Keystore instead (see secureProfile.ts) and are merged back into
// `profile` in memory after load.
function stripSecureFields(data: AppData): AppData {
  return { ...data, profile: { ...data.profile, weddingSecret: '', appLockPin: null } };
}

// A restored backup (see useBackup.ts) intentionally omits appLockPin — a
// PIN shouldn't silently carry over to a different device. Without this, App
// Lock would stay "on" with a PIN that can never be entered, locking the
// user out of their own restored data.
function withConsistentAppLock(profile: AppData['profile']): AppData['profile'] {
  return profile.appLockPin ? profile : { ...profile, appLockEnabled: false };
}

export interface UpdateOptions {
  // Set by the sync loop when applying the partner's changes. Those are
  // already on the server, so they skip diffing, stamping and the outbox —
  // re-stamping them would make each pull look like a fresh local edit and
  // bounce between the two phones forever.
  fromSync?: boolean;
}

interface AppDataContextValue {
  data: AppData;
  ready: boolean;
  update: (updater: (prev: AppData) => AppData, options?: UpdateOptions) => void;
  replaceAll: (next: AppData) => void;
}

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(createDefaultAppData());
  const [ready, setReady] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        const parsed = raw ? { ...createDefaultAppData(), ...JSON.parse(raw) } : createDefaultAppData();
        const loaded = migrateData(parsed);
        const seeded = seedAppData(loaded);

        const secure = await loadSecureProfile();
        const profile = withConsistentAppLock({
          ...seeded.profile,
          // Keychain/Keystore is authoritative once it holds a value.
          // Otherwise fall back to whatever migrateData produced — a legacy
          // blob from before this fix (one-time migration onto
          // SecureStore), a fresh install, or a restored backup
          // (weddingSecret only; see useBackup.ts — appLockPin is never
          // included in an export).
          weddingSecret: secure.weddingSecret ?? seeded.profile.weddingSecret,
          appLockPin: secure.appLockPin ?? seeded.profile.appLockPin,
        });
        const final = { ...seeded, profile };
        setData(final);
        await Promise.all([saveWeddingSecret(final.profile.weddingSecret), saveAppLockPin(final.profile.appLockPin)]);

        // Every Supabase call this session must carry this wedding's secret
        // header, or RLS rejects it (see supabase/wedding_secrets.sql).
        setWeddingSecret(final.profile.weddingSecret);
        // Same pair, for the ai-proxy Edge Function's per-wedding rate limit.
        setAIWeddingIdentity(final.profile.weddingId, final.profile.weddingSecret);
        // Idempotent claim-on-first-use — safe (and necessary) on every
        // launch, including installs upgrading from before this existed.
        if (supabaseConfigured) {
          registerWeddingSecret(final.profile.weddingId, final.profile.weddingSecret).catch(() => {});
        }
        // Always write back: covers first-launch seeding, migration
        // normalizing stale data, and evacuating any legacy plaintext copy
        // of the two fields stripSecureFields removes.
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stripSecureFields(final)));
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const persist = useCallback((next: AppData) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stripSecureFields(next))).catch(() => {});
    }, 250);
  }, []);

  const update = useCallback(
    (updater: (prev: AppData) => AppData, options?: UpdateOptions) => {
      setData((prev) => {
        let next = updater(prev);
        if (!options?.fromSync) {
          // Queue whatever this mutation touched for the partner's device,
          // stamped with when it happened. Unsynced domains (the Vault above
          // all) are filtered out by diffSyncedEntities, not here.
          const changed = diffSyncedEntities(prev, next);
          if (changed.length > 0) {
            next = stampChanged(next, changed, new Date().toISOString());
            enqueue(changed).then(requestPump).catch(() => {});
          }
        }
        persist(next);
        if (next.profile.appLockPin !== prev.profile.appLockPin) {
          saveAppLockPin(next.profile.appLockPin).catch(() => {});
        }
        // Either half of the pair changing (a partner adopting the shared
        // wedding's secret, see useWeddingLink) has to reach every client
        // that sends it, not just the keychain — otherwise guest uploads keep
        // sending the old header until the next launch.
        if (
          next.profile.weddingSecret !== prev.profile.weddingSecret ||
          next.profile.weddingId !== prev.profile.weddingId
        ) {
          if (next.profile.weddingSecret !== prev.profile.weddingSecret) {
            saveWeddingSecret(next.profile.weddingSecret).catch(() => {});
          }
          setWeddingSecret(next.profile.weddingSecret);
          setAIWeddingIdentity(next.profile.weddingId, next.profile.weddingSecret);
        }
        return next;
      });
    },
    [persist]
  );

  const replaceAll = useCallback((next: AppData) => {
    // A restored backup's profile.weddingSecret becomes authoritative here —
    // that's the only way a restore onto a different device keeps guest
    // uploads working (see useBackup.ts).
    const profile = withConsistentAppLock(next.profile);
    const final = { ...next, profile };
    setData(final);
    setWeddingSecret(final.profile.weddingSecret);
    setAIWeddingIdentity(final.profile.weddingId, final.profile.weddingSecret);
    if (supabaseConfigured) {
      registerWeddingSecret(final.profile.weddingId, final.profile.weddingSecret).catch(() => {});
    }
    Promise.all([saveWeddingSecret(final.profile.weddingSecret), saveAppLockPin(final.profile.appLockPin)]).catch(() => {});
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stripSecureFields(final))).catch(() => {});
  }, []);

  return (
    <AppDataContext.Provider value={{ data, ready, update, replaceAll }}>{children}</AppDataContext.Provider>
  );
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within AppDataProvider');
  return ctx;
}
