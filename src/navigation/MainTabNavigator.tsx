import React from 'react';
import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { MainTabParamList } from './types';
import { useTheme } from '../theme/ThemeProvider';
import { DashboardNavigator } from './DashboardNavigator';
import { PlanningNavigator } from './PlanningNavigator';
import { BudgetNavigator } from './BudgetNavigator';
import { GuestsNavigator } from './GuestsNavigator';
import { AiNavigator } from './AiNavigator';
import { MoreNavigator } from './MoreNavigator';

const Tab = createBottomTabNavigator<MainTabParamList>();

const ICONS: Record<keyof MainTabParamList, React.ComponentProps<typeof Ionicons>['name']> = {
  DashboardTab: 'home-outline',
  PlanningTab: 'checkbox-outline',
  BudgetTab: 'card-outline',
  GuestsTab: 'people-outline',
  AiTab: 'sparkles-outline',
  SettingsTab: 'grid-outline',
};

// Each tab's own stack root — cross-tab shortcuts (e.g. tapping the couple's
// avatar from another tab to jump straight into Settings) leave that stack
// sitting on a deeper screen, and by default a tab navigator keeps showing
// wherever a tab's stack was last left when you switch back to it. Resetting
// to the root screen on every actual tap of the tab bar button (tabPress —
// never fired by a programmatic navigate(), so this doesn't fight those
// shortcuts) keeps each tab bar icon meaning "go to this tab's home".
const TAB_ROOT_SCREEN: Record<keyof MainTabParamList, string> = {
  DashboardTab: 'DashboardHome',
  PlanningTab: 'PlanningHub',
  BudgetTab: 'BudgetOverview',
  GuestsTab: 'GuestList',
  AiTab: 'AskVera',
  SettingsTab: 'MoreMenu',
};

export function MainTabNavigator() {
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 0,
          shadowColor: '#2A211C',
          shadowOpacity: 0.08,
          shadowRadius: 30,
          shadowOffset: { width: 0, height: -8 },
          elevation: 8,
          height: 86,
          paddingTop: 10,
        },
        tabBarIcon: ({ focused }) => (
          <View
            style={{
              width: 46,
              height: 46,
              borderRadius: 23,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: focused ? colors.secondary : 'transparent',
            }}
          >
            <Ionicons
              name={ICONS[route.name as keyof MainTabParamList]}
              size={22}
              color={focused ? colors.background : colors.textTertiary}
            />
          </View>
        ),
      })}
    >
      <Tab.Screen
        name="DashboardTab"
        component={DashboardNavigator}
        options={{ title: 'Dashboard' }}
        listeners={({ navigation }) => ({
          tabPress: () => (navigation as any).navigate('DashboardTab', { screen: TAB_ROOT_SCREEN.DashboardTab }),
        })}
      />
      <Tab.Screen
        name="PlanningTab"
        component={PlanningNavigator}
        options={{ title: 'Planning' }}
        listeners={({ navigation }) => ({
          tabPress: () => (navigation as any).navigate('PlanningTab', { screen: TAB_ROOT_SCREEN.PlanningTab }),
        })}
      />
      <Tab.Screen
        name="BudgetTab"
        component={BudgetNavigator}
        options={{ title: 'Budget' }}
        listeners={({ navigation }) => ({
          tabPress: () => (navigation as any).navigate('BudgetTab', { screen: TAB_ROOT_SCREEN.BudgetTab }),
        })}
      />
      <Tab.Screen
        name="GuestsTab"
        component={GuestsNavigator}
        options={{ title: 'Guests' }}
        listeners={({ navigation }) => ({
          tabPress: () => (navigation as any).navigate('GuestsTab', { screen: TAB_ROOT_SCREEN.GuestsTab }),
        })}
      />
      <Tab.Screen
        name="AiTab"
        component={AiNavigator}
        options={{ title: 'Vera AI' }}
        listeners={({ navigation }) => ({
          tabPress: () => (navigation as any).navigate('AiTab', { screen: TAB_ROOT_SCREEN.AiTab }),
        })}
      />
      <Tab.Screen
        name="SettingsTab"
        component={MoreNavigator}
        options={{ title: 'More' }}
        listeners={({ navigation }) => ({
          tabPress: () => (navigation as any).navigate('SettingsTab', { screen: TAB_ROOT_SCREEN.SettingsTab }),
        })}
      />
    </Tab.Navigator>
  );
}
