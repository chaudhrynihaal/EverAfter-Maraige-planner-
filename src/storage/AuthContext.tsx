import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Session } from '@supabase/supabase-js';
import { fullNameOf, getSession, onAuthChange } from '../services/auth';
import { supabaseConfigured } from '../services/supabase';

interface AuthContextValue {
  session: Session | null;
  userId: string | null;
  email: string | null;
  // From sign-up (user_metadata.full_name); null for accounts that never
  // gave one. Pre-fills onboarding's "Your first name" and Home's greeting.
  fullName: string | null;
  // False until the stored session has been read — the app must not decide
  // "signed out" and bounce someone to sign-in before that settles.
  ready: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) {
      setReady(true);
      return;
    }
    let cancelled = false;
    getSession()
      .then((current) => {
        if (!cancelled) setSession(current);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    const unsubscribe = onAuthChange((next) => setSession(next));
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      userId: session?.user.id ?? null,
      email: session?.user.email ?? null,
      fullName: fullNameOf(session?.user),
      ready,
    }),
    [session, ready]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
