// Upload half of the memory sync queue. Pure functions only — the hook in
// storage/repositories/useMemorySync.ts owns scheduling and state.

import { Memory, MemoryType } from '../storage/types';
import { extensionFor, fileExists, fileSizeBytes } from './memoryStorage';
import { memoryStoragePath, publicMemoryUrl, uploadMemoryFile, upsertMemoryRow, MemoryRow } from './supabase';

// 5s → 30s → 2min → 10min, then it stops retrying on its own and waits for
// the user to pull-to-retry, rather than draining battery on a queue that is
// clearly not going to drain itself.
export const BACKOFF_MS = [5_000, 30_000, 120_000, 600_000];
export const MAX_AUTO_RETRIES = BACKOFF_MS.length;
export const MAX_CONCURRENT_UPLOADS = 2;

// Videos above this go up on wi-fi only; on cellular they stay queued with a
// note rather than silently eating someone's data plan at a wedding.
export const CELLULAR_SIZE_LIMIT_BYTES = 25 * 1024 * 1024;

const CONTENT_TYPE_BY_TYPE: Record<MemoryType, string> = {
  photo: 'image/jpeg',
  video: 'video/mp4',
  voice: 'audio/m4a',
};

function contentTypeFor(type: MemoryType, extension: string): string {
  if (type === 'photo') {
    if (extension === 'png') return 'image/png';
    if (extension === 'heic') return 'image/heic';
    if (extension === 'webp') return 'image/webp';
    return 'image/jpeg';
  }
  if (type === 'video') {
    return extension === 'mov' ? 'video/quicktime' : 'video/mp4';
  }
  return extension === 'mp3' ? 'audio/mpeg' : CONTENT_TYPE_BY_TYPE.voice;
}

export type UploadOutcome =
  | { status: 'synced'; storagePath: string; remoteUrl: string }
  | { status: 'deferred'; reason: string }
  | { status: 'dropped'; reason: string }
  | { status: 'failed'; reason: string };

export interface UploadContext {
  weddingId: string;
  isCellular: boolean;
}

export async function uploadMemory(memory: Memory, ctx: UploadContext): Promise<UploadOutcome> {
  if (!memory.localUri) {
    return { status: 'dropped', reason: 'This memory has no local file to upload.' };
  }

  // The file can be gone if the OS reclaimed it or the user cleared app data
  // between capture and sync — that's unrecoverable, so stop retrying it.
  if (!(await fileExists(memory.localUri))) {
    return { status: 'dropped', reason: 'The file for this memory is no longer on this device.' };
  }

  const size = await fileSizeBytes(memory.localUri);
  if (ctx.isCellular && size !== null && size > CELLULAR_SIZE_LIMIT_BYTES) {
    const mb = Math.round(size / (1024 * 1024));
    return { status: 'deferred', reason: `Waiting for wi-fi — this clip is ${mb}MB.` };
  }

  const extension = extensionFor(memory.type, memory.localUri);
  const storagePath = memoryStoragePath(ctx.weddingId, memory.id, extension);

  try {
    const response = await fetch(memory.localUri);
    const body = await response.arrayBuffer();
    // File first, row second: a row is only ever written once its media is
    // actually in the bucket, so the couple never sees a broken thumbnail.
    await uploadMemoryFile(storagePath, body, contentTypeFor(memory.type, extension));

    const row: MemoryRow = {
      id: memory.id,
      wedding_id: ctx.weddingId,
      type: memory.type,
      storage_path: storagePath,
      caption: memory.caption || null,
      mood: memory.mood,
      privacy: memory.privacy,
      event_tag: memory.eventTag,
      latitude: memory.latitude,
      longitude: memory.longitude,
      duration_seconds: memory.durationSeconds,
      transcript: memory.transcript,
      captured_at: memory.capturedAt,
      captured_by: memory.capturedBy || null,
      source: memory.source,
      guest_name: memory.guestName,
      moderation_status: memory.moderationStatus,
      created_at: memory.createdAt,
    };
    await upsertMemoryRow(row);

    return { status: 'synced', storagePath, remoteUrl: publicMemoryUrl(storagePath) };
  } catch (err: any) {
    return { status: 'failed', reason: String(err?.message ?? 'Upload failed.') };
  }
}

export function backoffDelayFor(retryCount: number): number | null {
  if (retryCount >= MAX_AUTO_RETRIES) return null;
  return BACKOFF_MS[retryCount];
}
