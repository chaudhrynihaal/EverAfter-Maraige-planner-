// Local-first file storage for captured memories.
//
// Every capture is copied out of its temporary camera/recorder location into
// a permanent app-owned folder BEFORE it's queued, so the timeline can show
// it immediately and a later cache eviction can't leave the entry pointing
// at a file that no longer exists. Uses expo-file-system/legacy, matching
// the rest of the app (see services/mediaDownload.ts) — the function-based
// legacy API is the stable one after SDK 56 deprecated the originals.

import * as FileSystem from 'expo-file-system/legacy';
import { MemoryType } from '../storage/types';

const MEMORY_DIR = FileSystem.documentDirectory + 'memories/';

const EXTENSION_BY_TYPE: Record<MemoryType, string> = {
  photo: 'jpg',
  video: 'mp4',
  voice: 'm4a',
};

async function ensureDir(): Promise<void> {
  const info = await FileSystem.getInfoAsync(MEMORY_DIR);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(MEMORY_DIR, { intermediates: true });
  }
}

export function extensionFor(type: MemoryType, sourceUri: string): string {
  const fromUri = sourceUri.split('?')[0].split('.').pop();
  if (fromUri && fromUri.length <= 4 && /^[a-z0-9]+$/i.test(fromUri)) return fromUri.toLowerCase();
  return EXTENSION_BY_TYPE[type];
}

export interface PersistResult {
  ok: boolean;
  uri?: string;
  error?: string;
}

// Copies (never moves) the capture into the memories folder. Returns a
// result object rather than throwing so a full disk surfaces as a clear
// message on the capture sheet instead of crashing mid-save.
export async function persistCapture(sourceUri: string, memoryId: string, type: MemoryType): Promise<PersistResult> {
  try {
    await ensureDir();
    const target = `${MEMORY_DIR}${memoryId}.${extensionFor(type, sourceUri)}`;
    await FileSystem.copyAsync({ from: sourceUri, to: target });
    return { ok: true, uri: target };
  } catch (err: any) {
    const message = String(err?.message ?? '');
    const outOfSpace = /space|quota|disk|ENOSPC/i.test(message);
    return {
      ok: false,
      error: outOfSpace
        ? 'Not enough storage left on this device to save that memory.'
        : 'Could not save that memory to this device.',
    };
  }
}

// Used when a recording is abandoned (app killed mid-capture, user backs out
// of the details sheet) — the partial file is dropped rather than queued.
export async function discardCapture(uri: string | null): Promise<void> {
  if (!uri) return;
  try {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  } catch {
    // Best effort — an orphaned file is harmless next to a crash.
  }
}

export async function fileExists(uri: string | null): Promise<boolean> {
  if (!uri) return false;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists;
  } catch {
    return false;
  }
}

export async function fileSizeBytes(uri: string | null): Promise<number | null> {
  if (!uri) return null;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    return info.exists && typeof (info as { size?: number }).size === 'number'
      ? ((info as { size: number }).size)
      : null;
  } catch {
    return null;
  }
}

export async function readAsBase64(uri: string): Promise<string | null> {
  try {
    return await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
  } catch {
    return null;
  }
}
