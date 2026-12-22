import { Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';

const LOCATION_RATIONALE_KEY = 'everafter.memories.locationRationaleSeen';

export function openAppSettings(): void {
  // iOS has a dedicated app-settings URL; on Android openSettings() lands on
  // this app's detail page. Either way a denied permission is recoverable
  // without the user hunting through Settings themselves.
  if (Platform.OS === 'ios') {
    Linking.openURL('app-settings:').catch(() => {});
  } else {
    Linking.openSettings().catch(() => {});
  }
}

export async function hasSeenLocationRationale(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(LOCATION_RATIONALE_KEY)) === 'true';
  } catch {
    // If we can't tell, assume they've seen it — asking twice is worse than
    // not asking, and location is optional anyway.
    return true;
  }
}

export async function markLocationRationaleSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(LOCATION_RATIONALE_KEY, 'true');
  } catch {
    // Non-fatal: worst case the rationale shows once more.
  }
}

export interface CapturedLocation {
  latitude: number | null;
  longitude: number | null;
}

const NO_LOCATION: CapturedLocation = { latitude: null, longitude: null };

// Best-effort and deliberately time-boxed: a memory saves with or without
// coordinates, so a slow GPS fix must never hold up the save button.
export async function tryGetLocation(timeoutMs = 4000): Promise<CapturedLocation> {
  try {
    const existing = await Location.getForegroundPermissionsAsync();
    let granted = existing.granted;
    if (!granted && existing.canAskAgain) {
      const requested = await Location.requestForegroundPermissionsAsync();
      granted = requested.granted;
    }
    if (!granted) return NO_LOCATION;

    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs)),
    ]);
    if (!position) return NO_LOCATION;
    return { latitude: position.coords.latitude, longitude: position.coords.longitude };
  } catch {
    return NO_LOCATION;
  }
}

// Groups memories that were captured close together so the timeline can show
// one expandable pin instead of twenty near-identical rows. ~150m at the
// equator; good enough to cluster "the same venue" without merging
// genuinely different places.
const CLUSTER_DEGREES = 0.0015;

export function locationClusterKey(latitude: number | null, longitude: number | null): string | null {
  if (latitude === null || longitude === null) return null;
  const lat = Math.round(latitude / CLUSTER_DEGREES) * CLUSTER_DEGREES;
  const lon = Math.round(longitude / CLUSTER_DEGREES) * CLUSTER_DEGREES;
  return `${lat.toFixed(4)},${lon.toFixed(4)}`;
}

export function formatCoordinates(latitude: number | null, longitude: number | null): string | null {
  if (latitude === null || longitude === null) return null;
  return `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
}
