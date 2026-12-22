import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { BudgetStackParamList } from './types';
import { BudgetOverviewScreen } from '../screens/budget/BudgetOverviewScreen';
import { TransactionsScreen } from '../screens/budget/TransactionsScreen';
import { ReimbursementsScreen } from '../screens/budget/ReimbursementsScreen';
import { PaymentSchedulerScreen } from '../screens/budget/PaymentSchedulerScreen';

const Stack = createNativeStackNavigator<BudgetStackParamList>();

export function BudgetNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="BudgetOverview" component={BudgetOverviewScreen} />
      <Stack.Screen name="Transactions" component={TransactionsScreen} />
      <Stack.Screen name="Reimbursements" component={ReimbursementsScreen} />
      <Stack.Screen name="PaymentScheduler" component={PaymentSchedulerScreen} />
    </Stack.Navigator>
  );
}
