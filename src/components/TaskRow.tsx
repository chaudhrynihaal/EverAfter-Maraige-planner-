import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { Task } from '../storage/types';
import { categoryColors, fonts } from '../theme/tokens';
import { daysBetween, formatDateShort, todayISO } from '../utils/date';

interface TaskRowProps {
  task: Task;
  onToggleDone: () => void;
  onPress: () => void;
  last?: boolean;
}

const PILL = {
  overdue: { bg: '#F3E1DC', fg: '#8A4A41' },
  today: { bg: '#F5E9D3', fg: '#7A5A24' },
  upcoming: { bg: '#E6ECE2', fg: '#4E5C47' },
  none: { bg: '#F1ECE5', fg: '#857870' },
  done: { bg: '#F1ECE5', fg: '#A39790' },
};

function dueLabel(task: Task): { text: string; tone: keyof typeof PILL } {
  if (task.done) return { text: 'Done', tone: 'done' };
  if (!task.dueDate) return { text: 'No date', tone: 'none' };
  const diff = daysBetween(todayISO(), task.dueDate);
  if (diff < 0) return { text: 'Overdue', tone: 'overdue' };
  if (diff === 0) return { text: 'Today', tone: 'today' };
  return { text: formatDateShort(task.dueDate), tone: 'upcoming' };
}

// A 2-column grid card (the screen owns the grid and sets each card's
// width): due pill + check circle on top, title, category dot + meta.
export function TaskRow({ task, onToggleDone, onPress }: TaskRowProps) {
  const { colors, spacing, shadows } = useTheme();
  const tint = categoryColors[task.category] ?? colors.primary;
  const due = dueLabel(task);
  const pill = PILL[due.tone];
  const metaBits: string[] = [task.category];
  if (task.subtasks.length) metaBits.push(`${task.subtasks.length} subtask${task.subtasks.length === 1 ? '' : 's'}`);
  else if (task.isCriticalPath) metaBits.push('critical path');
  else if (task.assignedTo) metaBits.push(task.assignedTo);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={task.title}
      style={[
        {
          backgroundColor: colors.surface,
          borderRadius: 20,
          paddingTop: spacing.md,
          paddingHorizontal: spacing.md,
          paddingBottom: spacing.md - 2,
          minHeight: 118,
          gap: 10,
          opacity: task.done ? 0.6 : 1,
        },
        shadows.card,
      ]}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ paddingVertical: 6, paddingHorizontal: 9, borderRadius: 999, backgroundColor: pill.bg }}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase', color: pill.fg }}>{due.text}</Text>
        </View>
        <Pressable
          onPress={onToggleDone}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: task.done }}
          accessibilityLabel={`Mark ${task.title} ${task.done ? 'not done' : 'done'}`}
          style={{
            width: 28,
            height: 28,
            borderRadius: 14,
            backgroundColor: task.done ? colors.success : colors.surface,
            borderWidth: task.done ? 0 : 1.5,
            borderColor: colors.disabled,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {task.done && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
        </Pressable>
      </View>
      <Text
        maxFontSizeMultiplier={1.3}
        style={{ fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: 18, color: colors.textPrimary, flex: 1, textDecorationLine: task.done ? 'line-through' : 'none' }}
        numberOfLines={3}
      >
        {task.title}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <View style={{ width: 7, height: 7, borderRadius: 3.5, backgroundColor: tint }} />
        <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 11, color: colors.textSecondary, flex: 1 }} numberOfLines={1}>
          {metaBits.join(' · ')}
        </Text>
      </View>
    </Pressable>
  );
}
