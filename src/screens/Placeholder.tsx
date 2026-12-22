import React from 'react';
import { Screen } from '../components/Screen';
import { Header } from '../components/Header';
import { EmptyState } from '../components/EmptyState';
import { useNavigation } from '@react-navigation/native';

export function PlaceholderScreen({ title }: { title: string }) {
  const navigation = useNavigation();
  return (
    <Screen>
      <Header title={title} onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />
      <EmptyState icon="construct-outline" title="Coming Soon" subtitle={`${title} is being crafted with love.`} />
    </Screen>
  );
}
