import React, { useState } from 'react';
import { View, Text, Alert, Pressable, TextInput } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/Screen';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { TextField } from '../../components/TextField';
import { Select } from '../../components/Select';
import { DateField } from '../../components/DateField';
import { Toggle } from '../../components/Toggle';
import { StarRating } from '../../components/StarRating';
import { Button } from '../../components/Button';
import { ListRow } from '../../components/ListRow';
import { SectionHeader } from '../../components/SectionHeader';
import { InlineNotice } from '../../components/InlineNotice';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { useTasks, taskUrgency } from '../../storage/repositories/useTasks';
import { Task, TaskCategory } from '../../storage/types';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'TaskDetail'>;

const CATEGORIES: TaskCategory[] = ['Venue', 'Catering', 'Attire', 'Invites', 'Decor', 'Legal', 'Transport', 'Honeymoon', 'Misc'];
const URGENCY_PILL = {
  overdue: { text: 'Overdue', bg: '#F3E1DC', fg: '#8A4A41' },
  urgent: { text: 'Due soon', bg: '#F5E9D3', fg: '#7A5A24' },
  onTrack: { text: 'On track', bg: '#E6ECE2', fg: '#4E5C47' },
};

function Pill({ text, bg, fg }: { text: string; bg: string; fg: string }) {
  return (
    <View style={{ paddingVertical: 6, paddingHorizontal: 9, borderRadius: 999, backgroundColor: bg }}>
      <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase', color: fg }}>{text}</Text>
    </View>
  );
}

export function TaskDetailScreen({ route, navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { tasks, updateTask, deleteTask, tryToggleDone, addSubtask, toggleSubtask } = useTasks();
  const task = tasks.find((t) => t.id === route.params.taskId);
  const [newSubtask, setNewSubtask] = useState('');
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);

  if (!task) {
    return (
      <Screen>
        <Header title="Task" onBack={() => navigation.goBack()} />
        <Text style={{ color: colors.textSecondary }}>This task was deleted.</Text>
      </Screen>
    );
  }

  const dependencyTasks = task.dependencies.map((id) => tasks.find((t) => t.id === id)).filter((t): t is Task => !!t);
  const urgency = task.done ? null : URGENCY_PILL[taskUrgency(task)];
  const subDone = task.subtasks.filter((s) => s.done).length;

  const handleToggleDone = () => {
    const result = tryToggleDone(task.id);
    if (!result.ok) {
      setBlockedMsg(`Blocked until “${result.blockedBy.map((t) => t.title).join('” and “')}” is done.`);
    }
  };

  const confirmDelete = () => {
    Alert.alert('Delete task?', `"${task.title}" will be removed permanently.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteTask(task.id);
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <Screen>
      <Header title="Task" subtitle="Saved automatically" onBack={() => navigation.goBack()} rightLabel="Delete" rightDanger onRightPress={confirmDelete} />

      <Card style={{ padding: spacing.lg - 2, marginTop: spacing.sm, marginBottom: spacing.md }}>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {urgency && <Pill {...urgency} />}
          {task.done && <Pill text="Done" bg="#F1ECE5" fg="#A39790" />}
          {task.isCriticalPath && <Pill text="Critical path" bg="#E6ECE2" fg="#4E5C47" />}
        </View>
        <TextInput
          value={task.title}
          onChangeText={(v) => updateTask(task.id, { title: v })}
          placeholder="Task title"
          placeholderTextColor={colors.textTertiary}
          multiline
          maxFontSizeMultiplier={1.3}
          style={{ fontFamily: fonts.serif, fontSize: 28, lineHeight: 32, color: colors.textPrimary, marginTop: 14, padding: 0 }}
        />
        <TextInput
          value={task.description}
          onChangeText={(v) => updateTask(task.id, { description: v })}
          placeholder="Add a description…"
          placeholderTextColor={colors.textTertiary}
          multiline
          maxFontSizeMultiplier={1.3}
          style={{ fontSize: 14, lineHeight: 21, color: '#5C524B', marginTop: 8, padding: 0 }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.md }}>
          <Text style={{ fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 1.3, textTransform: 'uppercase', color: colors.textSecondary, marginRight: 6 }}>Priority</Text>
          <StarRating value={task.priority} size={18} onChange={(v) => updateTask(task.id, { priority: v as Task['priority'] })} />
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
        <View style={{ flex: 1 }}>
          <Select label="Category" value={task.category} options={CATEGORIES.map((c) => ({ label: c, value: c }))} onChange={(v) => updateTask(task.id, { category: v as TaskCategory })} />
        </View>
        <View style={{ flex: 1 }}>
          <DateField label="Due date" value={task.dueDate} onChange={(v) => updateTask(task.id, { dueDate: v })} />
        </View>
      </View>
      <TextField label="Assigned to" value={task.assignedTo ?? ''} onChangeText={(v) => updateTask(task.id, { assignedTo: v || null })} placeholder="Who's on it?" />
      <Toggle value={task.isCriticalPath} onChange={(v) => updateTask(task.id, { isCriticalPath: v })} accessibilityLabel="Is critical path" label="Critical path" sub="Surfaces on the dashboard" />

      <SectionHeader label="Subtasks" meta={task.subtasks.length ? `${subDone} of ${task.subtasks.length}` : undefined} />
      <Card style={{ paddingVertical: 6, paddingHorizontal: spacing.md }}>
        {task.subtasks.map((s, i) => (
          <Pressable
            key={s.id}
            onPress={() => toggleSubtask(task.id, s.id)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: colors.divider }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: s.done }}
          >
            <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: s.done ? colors.success : 'transparent', borderWidth: s.done ? 0 : 1.5, borderColor: colors.disabled, alignItems: 'center', justifyContent: 'center' }}>
              {s.done && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
            </View>
            <Text style={{ fontSize: 14, color: s.done ? colors.textSecondary : colors.textPrimary, textDecorationLine: s.done ? 'line-through' : 'none', flex: 1 }}>{s.title}</Text>
          </Pressable>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: task.subtasks.length ? 1 : 0, borderTopColor: colors.divider }}>
          <View style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="add" size={16} color={colors.textTertiary} />
          </View>
          <TextInput
            value={newSubtask}
            onChangeText={setNewSubtask}
            placeholder="Add a subtask"
            placeholderTextColor={colors.textTertiary}
            style={{ flex: 1, fontSize: 14, color: colors.textPrimary, padding: 0 }}
            onSubmitEditing={() => {
              if (newSubtask.trim()) {
                addSubtask(task.id, newSubtask.trim());
                setNewSubtask('');
              }
            }}
          />
        </View>
      </Card>

      {dependencyTasks.length > 0 && (
        <>
          <SectionHeader label="Depends on" />
          {dependencyTasks.map((d, i) => (
            <ListRow
              key={d.id}
              title={d.title}
              subtitle={d.done ? 'Done' : 'Not done yet'}
              left={<View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: d.done ? colors.success : colors.warning }} />}
              onPress={() => navigation.push('TaskDetail', { taskId: d.id })}
              last={i === dependencyTasks.length - 1}
            />
          ))}
        </>
      )}

      <View style={{ marginTop: spacing.lg }}>
        <TextField label="Notes" value={task.notes} onChangeText={(v) => updateTask(task.id, { notes: v })} multiline placeholder="Anything to remember" />
      </View>

      {!!blockedMsg && <InlineNotice message={blockedMsg} actions={[{ label: 'OK', onPress: () => setBlockedMsg(null) }]} />}
      <Button label={task.done ? 'Mark as not done' : 'Mark as done'} onPress={handleToggleDone} variant={task.done ? 'secondary' : 'primary'} fullWidth style={{ marginBottom: spacing.lg }} />
    </Screen>
  );
}
