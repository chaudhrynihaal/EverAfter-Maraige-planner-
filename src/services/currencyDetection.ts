import * as Location from 'expo-location';
import { currencyForCountryCode } from '../utils/currency';

// Silent, best-effort — used for the one-time automatic currency detect on
// first launch (see RootNavigator). Returns null on denied permission or any
// failure so the caller can just fall back to the existing currency without
// bothering the user with an error.
export async function detectCurrencyFromLocation(): Promise<string | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const position = await Location.getCurrentPositionAsync({});
    const [place] = await Location.reverseGeocodeAsync({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
    return currencyForCountryCode(place?.isoCountryCode);
  } catch {
    return null;
  }
}
