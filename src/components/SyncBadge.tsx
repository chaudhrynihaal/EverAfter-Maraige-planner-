import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { fonts } from '../theme/tokens';
import { SyncState, getSyncState, subscribeSyncState } from '../services/entitySync';

// Shows whether a shared plan is up to date with the partner's phone.
// Renders nothing when there's no sharing to report — a couple using the app
// on one device shouldn't see sync chrome for a thing they never turned on.
export function SyncBadge() {
  const { colors, spacing } = useTheme();
  const [state, setState] = useState<SyncState>(getSyncState());

  useEffect(() => subscribeSyncState(setState), []);

  if (state === 'off') return null;

  const label = state === 'syncing' ? 'Syncing…' : state === 'offline' ? 'Offline — will sync' : 'Up to date';
  const icon = state === 'syncing' ? 'sync' : state === 'offline' ? 'cloud-offline-outline' : 'checkmark-circle';
  const tint = state === 'offline' ? colors.warning : state === 'synced' ? colors.success : colors.textSecondary;

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: spacing.xs }}>
      <Ionicons name={icon} size={12} color={tint} />
      <Text style={{ fontFamily: fonts.sansMedium, fontSize: 11, color: tint }}>{label}</Text>
    </View>
  );
}
