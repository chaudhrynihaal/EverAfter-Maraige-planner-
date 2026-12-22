// The partners' photos (onboarding "Add images"). Uploaded to the private
// couple-photos bucket so they show on both phones, read back through
// signed URLs. Policies: supabase/couple_photos.sql.
import * as FileSystem from 'expo-file-system/legacy';
import { coupleClient } from './auth';
import { PartnerSlot } from '../storage/types';
import { isLocalPhoto, partnerPhotoPath, photoContentType, photoExtension } from './couplePhotoPaths';

const BUCKET = 'couple-photos';
// Long enough that a photo on screen doesn't expire mid-session; the cache
// below refreshes it well before then.
const SIGNED_URL_SECONDS = 7 * 24 * 60 * 60;
const REFRESH_MARGIN_MS = 60 * 60 * 1000;

export async function uploadPartnerPhoto(weddingId: string, slot: PartnerSlot, localUri: string): Promise<string> {
  const extension = photoExtension(localUri);
  const path = partnerPhotoPath(weddingId, slot, extension);
  const body = await (await fetch(localUri)).arrayBuffer();
  const { error } = await coupleClient.storage.from(BUCKET).upload(path, body, { contentType: photoContentType(extension) });
  if (error) throw error;
  return path;
}

// Best effort: a leftover old photo costs a little storage, never a broken
// screen, so a failure here isn't worth surfacing.
export async function removePartnerPhoto(value: string | null): Promise<void> {
  if (!value) return;
  if (isLocalPhoto(value)) {
    await FileSystem.deleteAsync(value, { idempotent: true }).catch(() => {});
    return;
  }
  await coupleClient.storage.from(BUCKET).remove([value]).catch(() => {});
}

// Without Supabase there's nowhere to upload to, so the photo is copied out
// of the picker's cache (which the OS may clear) into the app's documents.
export async function keepPhotoLocally(slot: PartnerSlot, localUri: string): Promise<string> {
  const dir = `${FileSystem.documentDirectory}couple/`;
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const target = `${dir}partner${slot}-${Date.now()}.${photoExtension(localUri)}`;
  await FileSystem.copyAsync({ from: localUri, to: target });
  return target;
}

const signedCache = new Map<string, { url: string; expiresAt: number }>();

// Something an <Image> can show for a plan-row value, or null.
export async function photoUrlFor(value: string | null): Promise<string | null> {
  if (!value) return null;
  if (isLocalPhoto(value)) return value;
  const cached = signedCache.get(value);
  if (cached && cached.expiresAt - REFRESH_MARGIN_MS > Date.now()) return cached.url;
  const { data, error } = await coupleClient.storage.from(BUCKET).createSignedUrl(value, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) return null;
  signedCache.set(value, { url: data.signedUrl, expiresAt: Date.now() + SIGNED_URL_SECONDS * 1000 });
  return data.signedUrl;
}
