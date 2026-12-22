// Two separate Supabase clients, deliberately not collapsed into one:
//
//  - `supabase` (this file) is ANONYMOUS. It backs the guest-facing "scan
//    with your own phone" flows — Video Guestbook, Guest Photos, Memory
//    Capture. Guests have no accounts and never will; their web pages
//    (guestbook-web/*.html) hit these same tables with the public anon key,
//    tenanted by an unguessable per-wedding secret sent as a header.
//
//  - `coupleClient` (services/auth.ts) is AUTHENTICATED, and backs the two
//    partners' shared planning data. Tenancy there is auth.uid() membership,
//    not a bearer secret.
//
// Mixing them would either put a signed-in JWT on guest requests or strip
// the wedding secret from couple requests, so they stay apart.
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

export const supabaseConfigured = !!SUPABASE_URL && !!SUPABASE_ANON_KEY;

// No user auth involved — guests submit anonymously via the anon key, gated
// only by Postgres row-level security policies on the Supabase project.
export const supabase = createClient(SUPABASE_URL || 'https://placeholder.supabase.co', SUPABASE_ANON_KEY || 'placeholder', {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

// RLS on every guest-facing table/bucket requires this header (see
// supabase/wedding_secrets.sql) — without it, wedding_id alone no longer
// grants access. Set once profile.weddingSecret loads (AppDataContext).
let weddingSecret: string | null = null;
export function setWeddingSecret(secret: string | null): void {
  weddingSecret = secret || null;
}

// A fresh client carrying the current wedding's secret header. Rebuilt only
// when the secret actually changes — createClient() is cheap but there's no
// reason to redo it on every call.
let scopedClient = supabase;
let scopedSecret: string | null = null;
function client() {
  if (weddingSecret === scopedSecret) return scopedClient;
  scopedSecret = weddingSecret;
  scopedClient = weddingSecret
    ? createClient(SUPABASE_URL || 'https://placeholder.supabase.co', SUPABASE_ANON_KEY || 'placeholder', {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: { headers: { 'x-wedding-secret': weddingSecret } },
      })
    : supabase;
  return scopedClient;
}

// "Claim on first use": the first caller for a given wedding_id registers
// its secret; later calls for the same wedding_id are silent no-ops. Safe to
// call on every app launch. See public.register_wedding_secret.
export async function registerWeddingSecret(weddingId: string, secret: string): Promise<void> {
  if (!supabaseConfigured || !weddingId || !secret) return;
  const { error } = await client().rpc('register_wedding_secret', { p_wedding_id: weddingId, p_secret: secret });
  if (error) throw error;
}

export interface GuestbookSubmission {
  id: string;
  guest_name: string;
  video_path: string;
  duration_seconds: number;
  created_at: string;
  mirrored: boolean;
  wedding_id: string | null;
}

const VIDEO_BUCKET = 'guestbook-videos';

export function publicVideoUrl(path: string): string {
  return supabase.storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl;
}

// Filtered to this couple's weddingId — without this every install shared
// one global table and saw every other couple's submissions too. Rows
// saved before this column existed have wedding_id = null and are
// deliberately excluded (unattributable, and showing them to whoever
// happens to sync first is the exact bug this fixes).
export async function fetchGuestbookSubmissions(weddingId: string): Promise<GuestbookSubmission[]> {
  if (!supabaseConfigured || !weddingId) return [];
  const { data, error } = await client()
    .from('guestbook_submissions')
    .select('*')
    .eq('wedding_id', weddingId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

// Removes both the storage file and the database row — deleting only the
// row would leave an orphaned video file taking up Supabase storage forever.
export async function deleteGuestbookSubmission(id: string, videoPath: string): Promise<void> {
  if (videoPath) {
    const { error: storageError } = await client().storage.from(VIDEO_BUCKET).remove([videoPath]);
    if (storageError) throw storageError;
  }
  const { error } = await client().from('guestbook_submissions').delete().eq('id', id);
  if (error) throw error;
}

export interface PhotoSubmission {
  id: string;
  guest_name: string;
  photo_path: string;
  created_at: string;
  wedding_id: string | null;
}

const PHOTO_BUCKET = 'guest-photos';

export function publicPhotoUrl(path: string): string {
  return supabase.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
}

// See fetchGuestbookSubmissions — same per-couple scoping, same reason.
export async function fetchPhotoSubmissions(weddingId: string): Promise<PhotoSubmission[]> {
  if (!supabaseConfigured || !weddingId) return [];
  const { data, error } = await client()
    .from('photo_submissions')
    .select('*')
    .eq('wedding_id', weddingId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function deletePhotoSubmission(id: string, photoPath: string): Promise<void> {
  if (photoPath) {
    const { error: storageError } = await client().storage.from(PHOTO_BUCKET).remove([photoPath]);
    if (storageError) throw storageError;
  }
  const { error } = await client().from('photo_submissions').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------------------
// Memory Capture — the couple's own captures sync up from the app; guests
// submit theirs through the same table via the guestbook-web moment page.
// Scoped per wedding with the same `wedding_id` column the guestbook tables
// use, so one couple never sees another's uploads.
// ---------------------------------------------------------------------------

const MEMORY_BUCKET = 'memories';

export interface MemoryRow {
  id: string;
  wedding_id: string | null;
  type: 'photo' | 'video' | 'voice';
  storage_path: string;
  caption: string | null;
  mood: string | null;
  privacy: 'private' | 'shareable';
  event_tag: string | null;
  latitude: number | null;
  longitude: number | null;
  duration_seconds: number | null;
  transcript: string | null;
  captured_at: string;
  captured_by: string | null;
  source: 'couple' | 'guest';
  guest_name: string | null;
  moderation_status: 'n/a' | 'pending' | 'approved' | 'rejected';
  created_at: string;
}

export function publicMemoryUrl(path: string): string {
  return supabase.storage.from(MEMORY_BUCKET).getPublicUrl(path).data.publicUrl;
}

export function memoryStoragePath(weddingId: string, memoryId: string, extension: string): string {
  return `${weddingId}/${memoryId}.${extension}`;
}

// Uploads the file bytes first and only then writes the row, so a row can
// never point at a file that failed to land. `upsert` keeps a retry after a
// half-finished upload from erroring on the already-present object.
export async function uploadMemoryFile(path: string, body: ArrayBuffer, contentType: string): Promise<void> {
  const { error } = await client().storage.from(MEMORY_BUCKET).upload(path, body, { contentType, upsert: true });
  if (error) throw error;
}

// The memory's own local id is the primary key, which makes this idempotent:
// a retry after a response we never saw updates the same row instead of
// inserting a duplicate.
export async function upsertMemoryRow(row: MemoryRow): Promise<void> {
  const { error } = await client().from('memories').upsert(row, { onConflict: 'id' });
  if (error) throw error;
}

export async function fetchMemoryRows(weddingId: string): Promise<MemoryRow[]> {
  if (!supabaseConfigured || !weddingId) return [];
  const { data, error } = await client()
    .from('memories')
    .select('*')
    .eq('wedding_id', weddingId)
    .order('captured_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function setMemoryModeration(id: string, status: 'approved' | 'rejected'): Promise<void> {
  const { error } = await client().from('memories').update({ moderation_status: status }).eq('id', id);
  if (error) throw error;
}

export async function deleteMemoryRow(id: string, storagePath: string | null): Promise<void> {
  if (storagePath) {
    const { error: storageError } = await client().storage.from(MEMORY_BUCKET).remove([storagePath]);
    if (storageError) throw storageError;
  }
  const { error } = await client().from('memories').delete().eq('id', id);
  if (error) throw error;
}
