// Powers Lookbook's "search for images" flow (Unsplash) — type a query like
// "boho wedding centerpieces" and get back a grid of real photos, the way
// you would on Unsplash or Pinterest itself.
//
// Needs a free Unsplash API key: create an app at
// https://unsplash.com/oauth/applications (no OAuth flow to build — this
// just uses the app's permanent "Access Key" as a simple header, similar
// to the OpenRouter key). The free "Demo" tier is enough for personal use
// (50 requests/hour). Paste the key into Settings, or drop it into
// .env.local as EXPO_PUBLIC_UNSPLASH_ACCESS_KEY the same way the
// OpenRouter key works.
//
// Unsplash's API guidelines require crediting the photographer — every
// result carries an `attribution` string that gets saved as the image's
// caption automatically.

import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY_STORAGE_KEY = 'everafter.unsplash_access_key';
const ENV_ACCESS_KEY = process.env.EXPO_PUBLIC_UNSPLASH_ACCESS_KEY ?? '';

export async function getStoredUnsplashKey(): Promise<string | null> {
  try {
    const stored = await SecureStore.getItemAsync(ACCESS_KEY_STORAGE_KEY);
    return stored ?? (ENV_ACCESS_KEY || null);
  } catch {
    return ENV_ACCESS_KEY || null;
  }
}

export async function setStoredUnsplashKey(key: string): Promise<void> {
  if (key.trim()) {
    await SecureStore.setItemAsync(ACCESS_KEY_STORAGE_KEY, key.trim());
  } else {
    await SecureStore.deleteItemAsync(ACCESS_KEY_STORAGE_KEY);
  }
}

export interface ImageResult {
  id: string;
  thumbUrl: string;
  fullUrl: string;
  attribution: string;
}

export async function searchImages(query: string): Promise<ImageResult[]> {
  const key = await getStoredUnsplashKey();
  if (!key) throw new Error('No Unsplash API key configured — add one in Settings.');
  const res = await fetch(
    `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&per_page=30&content_filter=high`,
    { headers: { authorization: `Client-ID ${key}` } }
  );
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Unsplash API error (${res.status}): ${text || 'check your API key.'}`);
  }
  const json = await res.json();
  const results = Array.isArray(json.results) ? json.results : [];
  return results.map((p: any) => ({
    id: p.id,
    thumbUrl: p.urls?.small ?? p.urls?.thumb ?? p.urls?.regular ?? '',
    fullUrl: p.urls?.regular ?? p.urls?.full ?? p.urls?.small ?? '',
    attribution: `Photo by ${p.user?.name ?? 'Unknown'} on Unsplash`,
  }));
}
