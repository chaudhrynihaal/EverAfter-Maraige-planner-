import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MoreStackParamList } from './types';
import { AskVeraScreen } from '../screens/more/AskVeraScreen';
import { SettingsScreen } from '../screens/more/SettingsScreen';

// Reuses MoreStackParamList (rather than a new param list) so AskVeraScreen
// and SettingsScreen — already typed against it — drop in here with zero
// type friction. This stack just opens straight to AskVera instead of
// Settings; the "Open Ask Vera" link on the Settings tab still works too.
const Stack = createNativeStackNavigator<MoreStackParamList>();

export function AiNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="AskVera">
      <Stack.Screen name="AskVera" component={AskVeraScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  );
}
