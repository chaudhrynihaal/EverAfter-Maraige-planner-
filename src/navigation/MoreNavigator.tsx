import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MoreStackParamList } from './types';
import { MoreMenuScreen } from '../screens/more/MoreMenuScreen';
import { SettingsScreen } from '../screens/more/SettingsScreen';
import { VaultGateScreen } from '../screens/vault/VaultGateScreen';
import { VaultHomeScreen } from '../screens/vault/VaultHomeScreen';
import { AskVeraScreen } from '../screens/more/AskVeraScreen';
import { MediatorScreen } from '../screens/more/MediatorScreen';
import { VideoGuestbookScreen } from '../screens/more/VideoGuestbookScreen';
import { GuestPhotosScreen } from '../screens/more/GuestPhotosScreen';
import { ArPreviewScreen } from '../screens/more/ArPreviewScreen';
import { BackupScreen } from '../screens/more/BackupScreen';
import { MemoryTimelineScreen } from '../screens/memories/MemoryTimelineScreen';
import { MemoryDetailScreen } from '../screens/memories/MemoryDetailScreen';
import { GuestSubmissionsScreen } from '../screens/memories/GuestSubmissionsScreen';
import { MontageScreen } from '../screens/memories/MontageScreen';
import { PaywallPreviewScreen } from '../screens/more/PaywallPreviewScreen';

const Stack = createNativeStackNavigator<MoreStackParamList>();

// MoreMenu is the tab's entry point — Vault, Mediator, Video
// Guestbook, AR Preview, Backup, and Settings all hang off it. Ask Vera is
// still registered here too (reachable from the Settings card's "Open Ask
// Vera" link, and from the MoreMenu list itself) but its main entry point
// is now the dedicated "Vera AI" tab — see AiNavigator.tsx.
export function MoreNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="MoreMenu">
      <Stack.Screen name="MoreMenu" component={MoreMenuScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="VaultGate" component={VaultGateScreen} />
      <Stack.Screen name="VaultHome" component={VaultHomeScreen} />
      <Stack.Screen name="AskVera" component={AskVeraScreen} />
      <Stack.Screen name="Mediator" component={MediatorScreen} />
      <Stack.Screen name="VideoGuestbook" component={VideoGuestbookScreen} />
      <Stack.Screen name="GuestPhotos" component={GuestPhotosScreen} />
      <Stack.Screen name="ArPreview" component={ArPreviewScreen} />
      <Stack.Screen name="Backup" component={BackupScreen} />
      <Stack.Screen name="MemoryTimeline" component={MemoryTimelineScreen} />
      <Stack.Screen name="MemoryDetail" component={MemoryDetailScreen} />
      <Stack.Screen name="GuestSubmissions" component={GuestSubmissionsScreen} />
      <Stack.Screen name="Montage" component={MontageScreen} />
      <Stack.Screen name="PaywallPreview" component={PaywallPreviewScreen} />
    </Stack.Navigator>
  );
}
