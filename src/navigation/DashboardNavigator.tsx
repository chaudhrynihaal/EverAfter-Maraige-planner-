import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { DashboardStackParamList } from './types';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { ZenModeScreen } from '../screens/dashboard/ZenModeScreen';
import { TaskDetailScreen } from '../screens/checklist/TaskDetailScreen';

const Stack = createNativeStackNavigator<DashboardStackParamList>();

export function DashboardNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="DashboardHome" component={DashboardScreen} />
      <Stack.Screen name="TaskDetail" component={TaskDetailScreen as any} />
      <Stack.Screen name="ZenMode" component={ZenModeScreen} />
    </Stack.Navigator>
  );
}
