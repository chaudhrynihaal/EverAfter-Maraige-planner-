import React, { useState } from 'react';
import { View, Text } from 'react-native';
import { BottomSheet } from '../../components/BottomSheet';
import { TextField } from '../../components/TextField';
import { Select } from '../../components/Select';
import { DateField } from '../../components/DateField';
import { Button } from '../../components/Button';
import { Chip } from '../../components/Chip';
import { useTheme } from '../../theme/ThemeProvider';
import { fonts } from '../../theme/tokens';
import { Task, TaskCategory } from '../../storage/types';
import { useTasks } from '../../storage/repositories/useTasks';
import { useBridalParty } from '../../storage/repositories/useBridalParty';

const CATEGORIES: TaskCategory[] = ['Venue', 'Catering', 'Attire', 'Invites', 'Decor', 'Legal', 'Transport', 'Honeymoon', 'Misc'];

interface AddTaskSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function AddTaskSheet({ visible, onClose }: AddTaskSheetProps) {
  const { colors, spacing } = useTheme();
  const { addTask } = useTasks();
  const { members } = useBridalParty();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<TaskCategory>('Misc');
  const [dueDate, setDueDate] = useState<string | null>(null);
  const [assignedTo, setAssignedTo] = useState('');

  const reset = () => {
    setTitle('');
    setDescription('');
    setCategory('Misc');
    setDueDate(null);
    setAssignedTo('');
  };

  // Priority, critical-path, and dependencies aren't asked for here — they
  // default to a neutral value and can be set later from the task's detail
  // screen.
  const submit = () => {
    if (!title.trim()) return;
    addTask({
      title: title.trim(),
      description: description.trim(),
      category,
      priority: 3 as Task['priority'],
      dueDate,
      isCriticalPath: false,
      dependencies: [],
      assignedTo: assignedTo.trim() || null,
      notes: '',
    });
    reset();
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <Text maxFontSizeMultiplier={1.3} style={{ fontFamily: fonts.serif, fontSize: 24, color: colors.textPrimary, marginBottom: spacing.md + 2 }}>
        New task
      </Text>

      <TextField label="Title" value={title} onChangeText={setTitle} placeholder="What needs doing?" />
      <TextField label="Description" value={description} onChangeText={setDescription} placeholder="Optional" multiline style={{ minHeight: 40 }} />
      <View style={{ flexDirection: 'row', gap: spacing.sm + 2 }}>
        <View style={{ flex: 1 }}>
          <Select label="Category" value={category} options={CATEGORIES.map((c) => ({ label: c, value: c }))} onChange={(v) => setCategory(v as TaskCategory)} />
        </View>
        <View style={{ flex: 1 }}>
          <DateField label="Due date" value={dueDate} onChange={setDueDate} />
        </View>
      </View>

      <TextField label="Assign to" value={assignedTo} onChangeText={setAssignedTo} placeholder="Anyone" />
      {members.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: -spacing.xs, marginBottom: spacing.sm }}>
          {members.map((m) => (
            <Chip key={m.id} label={m.name} sheet selected={assignedTo === m.name} onPress={() => setAssignedTo(assignedTo === m.name ? '' : m.name)} />
          ))}
        </View>
      )}

      <Button label="Add task" onPress={submit} disabled={!title.trim()} fullWidth style={{ marginTop: spacing.sm }} />
      <Text style={{ fontSize: 12, color: colors.textSecondary, textAlign: 'center', marginTop: 10, marginBottom: spacing.lg }}>Button enables once a title is entered</Text>
    </BottomSheet>
  );
}
