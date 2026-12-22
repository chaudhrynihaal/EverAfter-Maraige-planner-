// Accounts for the two partners. Distinct from services/supabase.ts, which
// is the anonymous client guests use — see the note at the top of that file
// for why these are two clients and not one.
//
// Supabase carries both credential types on one account, so a partner can
// sign up with a password and still sign in on their other phone with an
// emailed code, without that being a second account.
import 'react-native-url-polyfill/auto';
import { createClient, Session, User } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SUPABASE_URL, SUPABASE_ANON_KEY, supabaseConfigured } from './supabase';

export const MIN_PASSWORD_LENGTH = 8;

// persistSession/autoRefreshToken (unlike the guest client) — a signed-in
// partner should stay signed in across launches, and their JWT is what every
// RLS policy on shared data checks.
export const coupleClient = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_ANON_KEY || 'placeholder',
  {
    auth: {
      storage: AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  }
);

// Supabase's own messages are more accurate than anything invented here
// ("Password should be at least 6 characters", "User already registered"),
// so they're surfaced as-is rather than replaced with generic copy.
function fail(error: { message: string } | null): void {
  if (error) throw new Error(error.message);
}

// fullName lands in the account's user_metadata (Supabase's per-user JSON),
// so it follows the person to any phone they sign in on. See fullNameOf.
export async function signUpWithPassword(email: string, password: string, fullName?: string): Promise<void> {
  const name = normalizeFullName(fullName ?? '');
  const { error } = await coupleClient.auth.signUp({
    email: email.trim(),
    password,
    ...(name ? { options: { data: { full_name: name } } } : {}),
  });
  fail(error);
}

// For accounts made with an emailed code (no sign-up form), or a later edit.
export async function updateFullName(fullName: string): Promise<void> {
  const { error } = await coupleClient.auth.updateUser({ data: { full_name: normalizeFullName(fullName) } });
  fail(error);
}

export function normalizeFullName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function fullNameOf(user: Pick<User, 'user_metadata'> | null | undefined): string | null {
  const raw = user?.user_metadata?.full_name;
  return typeof raw === 'string' && raw.trim() ? normalizeFullName(raw) : null;
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const { error } = await coupleClient.auth.signInWithPassword({ email: email.trim(), password });
  fail(error);
}

// The no-password path: used on a partner's phone when joining, and as the
// way back in when a password is forgotten.
export async function sendEmailCode(email: string): Promise<void> {
  const { error } = await coupleClient.auth.signInWithOtp({ email: email.trim() });
  fail(error);
}

export async function verifyEmailCode(email: string, token: string): Promise<void> {
  const { error } = await coupleClient.auth.verifyOtp({ email: email.trim(), token: token.trim(), type: 'email' });
  fail(error);
}

// Sets a password on the already-signed-in account. Reached after
// verifyEmailCode, which is what makes "forgot password" work without a
// separate reset-link round trip.
export async function setPassword(password: string): Promise<void> {
  const { error } = await coupleClient.auth.updateUser({ password });
  fail(error);
}

export async function signOut(): Promise<void> {
  const { error } = await coupleClient.auth.signOut();
  fail(error);
}

export async function getSession(): Promise<Session | null> {
  if (!supabaseConfigured) return null;
  const { data } = await coupleClient.auth.getSession();
  return data.session;
}

export function onAuthChange(handler: (session: Session | null) => void): () => void {
  const { data } = coupleClient.auth.onAuthStateChange((_event, session) => handler(session));
  return () => data.subscription.unsubscribe();
}

export function currentUser(): Promise<User | null> {
  return coupleClient.auth.getUser().then(({ data }) => data.user).catch(() => null);
}

// ---------------------------------------------------------------------------
// Wedding membership (see supabase/collaboration.sql)
// ---------------------------------------------------------------------------

// Takes ownership of the wedding_id this device has been using locally —
// how an existing install's data becomes an account's data.
export async function claimWedding(weddingId: string): Promise<void> {
  const { error } = await coupleClient.rpc('claim_wedding', { p_wedding_id: weddingId });
  fail(error);
}

export async function createInvite(weddingId: string): Promise<string> {
  const { data, error } = await coupleClient.rpc('create_wedding_invite', { p_wedding_id: weddingId });
  fail(error);
  return data as string;
}

// Returns the wedding_id that was joined, so the caller knows which
// wedding's data to pull down.
export async function redeemInvite(code: string): Promise<string> {
  const { data, error } = await coupleClient.rpc('redeem_wedding_invite', { p_code: code });
  fail(error);
  return data as string;
}

// The secret the server holds for a wedding this account belongs to. A
// joining partner's phone generated its own secret on first launch, which
// matches nothing — see supabase/partner_secret.sql.
export async function fetchWeddingSecret(weddingId: string): Promise<string> {
  const { data, error } = await coupleClient.rpc('get_wedding_secret', { p_wedding_id: weddingId });
  fail(error);
  if (typeof data !== 'string' || data.length === 0) throw new Error('No secret on file for this wedding');
  return data;
}

export interface WeddingMember {
  userId: string;
  role: 'owner' | 'partner';
}

// Everyone on this wedding, this account included (RLS only shows members
// of weddings the caller belongs to).
export async function weddingMembers(weddingId: string): Promise<WeddingMember[]> {
  const { data, error } = await coupleClient.from('wedding_members').select('user_id, role').eq('wedding_id', weddingId);
  fail(error);
  return (data ?? []).map((row: { user_id: string; role: WeddingMember['role'] }) => ({ userId: row.user_id, role: row.role }));
}

export async function myWeddingIds(): Promise<string[]> {
  const { data, error } = await coupleClient.from('wedding_members').select('wedding_id');
  fail(error);
  return (data ?? []).map((row: { wedding_id: string }) => row.wedding_id);
}
