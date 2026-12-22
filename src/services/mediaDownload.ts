import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';

// Handles both local kiosk-recorded files (file://, already on-device — no
// download needed) and remote Supabase-hosted guest submissions (https://,
// downloaded to a temp cache file first since MediaLibrary can only save
// local files).
export async function saveMediaToLibrary(uri: string, filename: string): Promise<void> {
  const perm = await MediaLibrary.requestPermissionsAsync();
  if (!perm.granted) {
    throw new Error('Photo library access is needed to save this.');
  }
  let localUri = uri;
  if (!uri.startsWith('file://')) {
    const dest = FileSystem.cacheDirectory + filename;
    const result = await FileSystem.downloadAsync(uri, dest);
    localUri = result.uri;
  }
  await MediaLibrary.saveToLibraryAsync(localUri);
}
