import React from 'react';
import * as Haptics from 'expo-haptics';
import { TaskRow } from './TaskRow';
import { Task } from '../storage/types';

interface CriticalTaskCardProps {
  task: Task;
  onMarkDone: () => void;
  onPress: () => void;
}

// Same grid card as the Checklist's TaskRow; Dashboard just adds a success
// haptic on mark-done.
export function CriticalTaskCard({ task, onMarkDone, onPress }: CriticalTaskCardProps) {
  return (
    <TaskRow
      task={task}
      onPress={onPress}
      onToggleDone={() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onMarkDone();
      }}
    />
  );
}
