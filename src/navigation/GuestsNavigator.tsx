import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { GuestsStackParamList } from './types';
import { GuestListScreen } from '../screens/guests/GuestListScreen';
import { GuestDetailScreen } from '../screens/guests/GuestDetailScreen';
import { InviteGeneratorScreen } from '../screens/guests/InviteGeneratorScreen';

const Stack = createNativeStackNavigator<GuestsStackParamList>();

export function GuestsNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="GuestList" component={GuestListScreen} />
      <Stack.Screen name="GuestDetail" component={GuestDetailScreen} />
      <Stack.Screen name="InviteGenerator" component={InviteGeneratorScreen} />
    </Stack.Navigator>
  );
}
