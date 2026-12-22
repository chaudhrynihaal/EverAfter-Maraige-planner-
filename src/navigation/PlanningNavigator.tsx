import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { PlanningStackParamList } from './types';
import { PlanningHubScreen } from '../screens/PlanningHubScreen';
import { ChecklistScreen } from '../screens/checklist/ChecklistScreen';
import { TaskDetailScreen } from '../screens/checklist/TaskDetailScreen';
import { PlaceholderScreen } from '../screens/Placeholder';
import { VendorsScreen } from '../screens/vendors/VendorsScreen';
import { VendorDetailScreen } from '../screens/vendors/VendorDetailScreen';
import { SeatingScreen } from '../screens/seating/SeatingScreen';
import { BridalPartyScreen } from '../screens/bridalParty/BridalPartyScreen';
import { LookbookScreen } from '../screens/lookbook/LookbookScreen';
import { LookbookBoardScreen } from '../screens/lookbook/LookbookBoardScreen';
import { ImageSearchScreen } from '../screens/lookbook/ImageSearchScreen';
import { InviteGeneratorScreen } from '../screens/guests/InviteGeneratorScreen';
import { DayOfScreen } from '../screens/dayOf/DayOfScreen';
import { PostWeddingScreen } from '../screens/postWedding/PostWeddingScreen';
import { ThankYouScreen } from '../screens/postWedding/ThankYouScreen';
import { NameChangeScreen } from '../screens/postWedding/NameChangeScreen';
import { VendorReviewScreen } from '../screens/postWedding/VendorReviewScreen';

const Stack = createNativeStackNavigator<PlanningStackParamList>();

export function PlanningNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="PlanningHub" component={PlanningHubScreen} />
      <Stack.Screen name="Checklist" component={ChecklistScreen} />
      <Stack.Screen name="TaskDetail" component={TaskDetailScreen} />
      <Stack.Screen name="Vendors" component={VendorsScreen} />
      <Stack.Screen name="VendorDetail" component={VendorDetailScreen} />
      <Stack.Screen name="Seating" component={SeatingScreen} />
      <Stack.Screen name="BridalParty" component={BridalPartyScreen} />
      <Stack.Screen name="Lookbook" component={LookbookScreen} />
      <Stack.Screen name="LookbookBoard" component={LookbookBoardScreen} />
      <Stack.Screen name="ImageSearch" component={ImageSearchScreen} />
      <Stack.Screen name="InviteGenerator" component={InviteGeneratorScreen as any} />
      <Stack.Screen name="DayOf" component={DayOfScreen} />
      <Stack.Screen name="PostWedding" component={PostWeddingScreen} />
      <Stack.Screen name="ThankYou" component={ThankYouScreen} />
      <Stack.Screen name="NameChange" component={NameChangeScreen} />
      <Stack.Screen name="VendorReview" component={VendorReviewScreen} />
    </Stack.Navigator>
  );
}
