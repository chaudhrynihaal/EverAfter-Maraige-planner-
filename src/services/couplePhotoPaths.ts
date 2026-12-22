// Naming and typing rules for the partners' photos — pure, so they're
// unit-tested without Supabase (__tests__/couplePhotos-test.ts). The upload
// itself is in couplePhotos.ts.
import { PartnerSlot } from '../storage/types';

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  webp: 'image/webp',
};

// "<wedding>/partner<slot>-<time>.<ext>". The wedding folder is what the
// bucket's policies check (supabase/couple_photos.sql); the timestamp makes
// every new photo a new object, so a phone holding an older signed URL
// never shows a half-replaced file.
export function partnerPhotoPath(weddingId: string, slot: PartnerSlot, extension: string, now = Date.now()): string {
  return `${weddingId}/partner${slot}-${now}.${extension}`;
}

export function photoExtension(uri: string): string {
  const ext = uri.split('?')[0].split('.').pop()?.toLowerCase() ?? '';
  return ext in CONTENT_TYPES ? ext : 'jpg';
}

export function photoContentType(extension: string): string {
  return CONTENT_TYPES[extension] ?? 'image/jpeg';
}

// A value on the plan row is either a bucket path or, when the app runs
// without Supabase, a file on this phone.
export function isLocalPhoto(value: string): boolean {
  return value.startsWith('file://') || value.startsWith('/');
}
