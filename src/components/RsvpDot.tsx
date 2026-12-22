import React from 'react';
import { View } from 'react-native';
import { RsvpStatus } from '../storage/types';
import { rsvpColors } from '../theme/tokens';

export function RsvpDot({ status, size = 10 }: { status: RsvpStatus; size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: rsvpColors[status],
      }}
      accessibilityLabel={`RSVP status: ${status}`}
    />
  );
}
