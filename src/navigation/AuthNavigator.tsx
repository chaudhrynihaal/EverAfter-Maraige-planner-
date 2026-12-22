import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AuthStackParamList } from './types';
import { SignInScreen } from '../screens/auth/SignInScreen';
import { SignUpScreen } from '../screens/auth/SignUpScreen';
import { EmailCodeScreen } from '../screens/auth/EmailCodeScreen';
import { SetPasswordScreen } from '../screens/auth/SetPasswordScreen';

const Stack = createNativeStackNavigator<AuthStackParamList>();

// Shown only while signed out. Once a session lands, RootNavigator swaps
// this whole stack out, so none of these screens navigate "forward" on
// success — they just let the session change speak for itself.
export function AuthNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="SignIn">
      <Stack.Screen name="SignIn" component={SignInScreen} />
      <Stack.Screen name="SignUp" component={SignUpScreen} />
      <Stack.Screen name="EmailCode" component={EmailCodeScreen} />
      <Stack.Screen name="SetPassword" component={SetPasswordScreen} />
    </Stack.Navigator>
  );
}
