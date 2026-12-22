import React, { useMemo, useState } from 'react';
import { View, TextInput, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Chip } from '../../components/Chip';
import { TaskRow } from '../../components/TaskRow';
import { EmptyState } from '../../components/EmptyState';
import { Fab } from '../../components/Fab';
import { SectionHeader } from '../../components/SectionHeader';
import { InlineNotice } from '../../components/InlineNotice';
import { useTheme } from '../../theme/ThemeProvider';
import { categoryColors } from '../../theme/tokens';
import { useTasks } from '../../storage/repositories/useTasks';
import { TaskCategory } from '../../storage/types';
import { AddTaskSheet } from './AddTaskSheet';
import { PlanningStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<PlanningStackParamList, 'Checklist'>;

const CATEGORIES: (TaskCategory | 'All')[] = [
  'All', 'Venue', 'Catering', 'Attire', 'Invites', 'Decor', 'Legal', 'Transport', 'Honeymoon', 'Misc',
];

export function ChecklistScreen({ navigation }: Props) {
  const { colors, spacing, shadows } = useTheme();
  const { tasks, tryToggleDone } = useTasks();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<TaskCategory | 'All'>('All');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return tasks
      .filter((t) => (category === 'All' ? true : t.category === category))
      .filter((t) => t.title.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'));
  }, [tasks, search, category]);

  const done = tasks.filter((t) => t.done).length;

  const handleToggle = (id: string) => {
    const result = tryToggleDone(id);
    if (!result.ok) {
      setBlockedMsg(`Blocked until “${result.blockedBy.map((t) => t.title).join('” and “')}” is done.`);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'left', 'right']}>
      <Header title="Checklist" subtitle={`${tasks.length} task${tasks.length === 1 ? '' : 's'} · ${done} done`} onBack={navigation.canGoBack() ? () => navigation.goBack() : undefined} />

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 130 }}>
        <View style={[{ height: 44, borderRadius: 999, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: spacing.md, marginTop: spacing.sm }, shadows.card]}>
          <Ionicons name="search" size={18} color={colors.textSecondary} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search tasks"
            placeholderTextColor={colors.textTertiary}
            maxFontSizeMultiplier={1.3}
            style={{ flex: 1, fontSize: 14, color: colors.textPrimary }}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: spacing.md, marginHorizontal: -spacing.lg, paddingLeft: spacing.lg, flexGrow: 0 }} contentContainerStyle={{ paddingRight: spacing.lg }}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={c} color={c === 'All' ? undefined : categoryColors[c]} dot={c !== 'All'} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </ScrollView>

        <SectionHeader label={category === 'All' ? 'Due soon' : category} meta="sorted by due date" />
        {!!blockedMsg && <InlineNotice message={blockedMsg} actions={[{ label: 'OK', onPress: () => setBlockedMsg(null) }]} />}
        {filtered.length === 0 ? (
          <EmptyState icon="list-outline" title="No tasks yet" subtitle="Tap + to add your first task." />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 6 }}>
            {filtered.map((task) => (
              <View key={task.id} style={{ width: '47%' }}>
                <TaskRow task={task} onToggleDone={() => handleToggle(task.id)} onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })} />
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <Fab onPress={() => setSheetOpen(true)} accessibilityLabel="Add task" label="Add task" />
      <AddTaskSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} />
    </SafeAreaView>
  );
}
