// Everything the video exporter has to have in hand before it records the
// first frame (MontageExporter does the recording itself). Kept out of the
// component so the waiting-on-native-things code sits in one place.
import { Platform, TurboModuleRegistry } from 'react-native';
import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import { createVideoPlayer, VideoPlayer, VideoThumbnail } from 'expo-video';
import { Image } from 'expo-image';
import { MontagePlan } from '../storage/types';
import { trackById } from '../config/montageMusic';
import { toNativePath, videoThumbTimes } from './montageTimeline';

// react-native-view-recorder is a native module, so it only exists in a
// development or store build. In Expo Go its TurboModule is missing, and
// rendering its RecordingView there would crash — so nothing imports the
// library until this says yes.
export function recorderAvailable(): boolean {
  try {
    return TurboModuleRegistry.get('ViewRecorder') != null;
  } catch {
    return false;
  }
}

// Android's audio path in react-native-view-recorder 0.4.1 feeds the music
// file's compressed bytes to the encoder as if they were PCM, which comes
// out as noise for MP3/M4A. iOS decodes properly. Until that's fixed (or
// patched here and tested on a device), Android exports are silent rather
// than noisy.
export function exportIncludesMusic(): boolean {
  return Platform.OS === 'ios';
}

// A plain filesystem path to the plan's music, or null for none.
export async function musicPathFor(plan: MontagePlan): Promise<string | null> {
  if (!exportIncludesMusic()) return null;
  const track = trackById(plan.trackId);
  if (!track) return null;
  if (track.uri) return toNativePath(track.uri);
  if (track.module == null) return null;
  const asset = Asset.fromModule(track.module);
  await asset.downloadAsync();
  return asset.localUri ? toNativePath(asset.localUri) : null;
}

export function exportOutputUri(): string {
  return `${FileSystem.cacheDirectory}wedding-journal-${Date.now()}.mp4`;
}

function whenReady(player: VideoPlayer, timeoutMs = 15_000): Promise<void> {
  if (player.status === 'readyToPlay') return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      sub.remove();
      reject(new Error('A video took too long to load.'));
    }, timeoutMs);
    const sub = player.addListener('statusChange', ({ status }) => {
      if (status === 'readyToPlay') {
        clearTimeout(timer);
        sub.remove();
        resolve();
      } else if (status === 'error') {
        clearTimeout(timer);
        sub.remove();
        reject(new Error('A video in the journal couldn’t be opened.'));
      }
    });
  });
}

// Stills for every video segment, keyed by memory id (see videoThumbTimes
// for why stills rather than live video). One clip at a time, each player
// released straight after, so a long journal doesn't hold a dozen decoders
// open at once.
export async function prepareVideoStills(
  plan: MontagePlan,
  onProgress?: (done: number, total: number) => void
): Promise<Map<string, VideoThumbnail[]>> {
  const videos = plan.segments.filter((s) => s.type === 'video');
  const stills = new Map<string, VideoThumbnail[]>();
  for (let i = 0; i < videos.length; i++) {
    const segment = videos[i];
    const player = createVideoPlayer({ uri: segment.uri });
    try {
      await whenReady(player);
      stills.set(
        segment.memoryId,
        await player.generateThumbnailsAsync(videoThumbTimes(segment.durationMs), { maxWidth: 1080, maxHeight: 1920 })
      );
    } finally {
      player.release();
    }
    onProgress?.(i + 1, videos.length);
  }
  return stills;
}

// Warms expo-image's cache so a photo is decoded before the frame that
// shows it is captured, instead of the first few frames coming out blank.
export async function prefetchPhotos(plan: MontagePlan): Promise<void> {
  const uris = plan.segments.filter((s) => s.type === 'photo').map((s) => s.uri);
  if (uris.length > 0) await Image.prefetch(uris).catch(() => false);
}
