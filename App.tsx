import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, CormorantGaramond_400Regular, CormorantGaramond_400Regular_Italic, CormorantGaramond_500Medium, CormorantGaramond_500Medium_Italic } from '@expo-google-fonts/cormorant-garamond';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold } from '@expo-google-fonts/dm-sans';
import { GreatVibes_400Regular } from '@expo-google-fonts/great-vibes';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { AppDataProvider } from './src/storage/AppDataContext';
import { AuthProvider } from './src/storage/AuthContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { configurePurchases } from './src/services/purchases';

function StatusBarBridge() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? 'light' : 'dark'} />;
}

export default function App() {
  // The shared typography tokens (src/theme/tokens.ts) reference these
  // families directly, so they're loaded once here at the app root rather
  // than per-screen. Non-blocking on error (same pattern already proven in
  // InviteGeneratorScreen — fixed there for a prior bug where only `loaded`
  // was checked and a font failure spun forever): a failed load still lets
  // the app render, just falling back to the platform default font.
  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond_400Regular,
    CormorantGaramond_400Regular_Italic,
    CormorantGaramond_500Medium,
    CormorantGaramond_500Medium_Italic,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    GreatVibes_400Regular,
  });
  const fontsReady = fontsLoaded || !!fontError;

  // Idempotent — safe to call once here regardless of how many times App
  // itself re-renders (guarded internally in purchases.ts).
  useEffect(() => {
    configurePurchases();
  }, []);

  if (!fontsReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F6F1EA' }}>
        <ActivityIndicator color="#B9695E" />
      </View>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <AppDataProvider>
            {/* Inside AppDataProvider: the linking flow reads and rewrites
                the local plan when a partner joins an existing wedding. */}
            <AuthProvider>
              <StatusBarBridge />
              <RootNavigator />
            </AuthProvider>
          </AppDataProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
