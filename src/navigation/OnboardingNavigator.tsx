import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { OnboardingStackParamList } from './types';
import { WelcomeScreen } from '../screens/onboarding/WelcomeScreen';
import { NamesScreen } from '../screens/onboarding/NamesScreen';
import { DatesScreen } from '../screens/onboarding/DatesScreen';
import { OriginStoryScreen } from '../screens/onboarding/OriginStoryScreen';

const Stack = createNativeStackNavigator<OnboardingStackParamList>();

export function OnboardingNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
      <Stack.Screen name="Names" component={NamesScreen} />
      <Stack.Screen name="Dates" component={DatesScreen} />
      <Stack.Screen name="OriginStory" component={OriginStoryScreen} />
    </Stack.Navigator>
  );
}
