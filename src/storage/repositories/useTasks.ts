import { useAppData } from '../AppDataContext';
import { Task, SubTask } from '../types';
import { generateId } from '../../utils/id';
import { daysBetween, todayISO } from '../../utils/date';

export type TaskUrgency = 'overdue' | 'urgent' | 'onTrack';

export function taskUrgency(task: Task): TaskUrgency {
  if (!task.dueDate) return 'onTrack';
  const diff = daysBetween(todayISO(), task.dueDate);
  if (diff < 0) return 'overdue';
  if (diff <= 3) return 'urgent';
  return 'onTrack';
}

export function useTasks() {
  const { data, update } = useAppData();
  const tasks = data.tasks;

  const addTask = (input: Omit<Task, 'id' | 'createdAt' | 'subtasks' | 'done' | 'originalOffsetDays'>) => {
    const weddingDate = data.profile.weddingDate;
    const originalOffsetDays = weddingDate && input.dueDate ? daysBetween(input.dueDate, weddingDate) : null;
    const task: Task = {
      ...input,
      id: generateId(),
      done: false,
      subtasks: [],
      originalOffsetDays,
      createdAt: new Date().toISOString(),
    };
    update((prev) => ({ ...prev, tasks: [...prev.tasks, task] }));
    return task;
  };

  const updateTask = (id: string, patch: Partial<Task>) => {
    update((prev) => ({ ...prev, tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  };

  const deleteTask = (id: string) => {
    update((prev) => ({
      ...prev,
      tasks: prev.tasks
        .filter((t) => t.id !== id)
        .map((t) => ({ ...t, dependencies: t.dependencies.filter((d) => d !== id) })),
    }));
  };

  // Section 6.2: block completion until dependencies are done.
  const tryToggleDone = (id: string): { ok: boolean; blockedBy: Task[] } => {
    const task = tasks.find((t) => t.id === id);
    if (!task) return { ok: false, blockedBy: [] };
    if (task.done) {
      updateTask(id, { done: false });
      return { ok: true, blockedBy: [] };
    }
    const blockedBy = task.dependencies
      .map((depId) => tasks.find((t) => t.id === depId))
      .filter((t): t is Task => !!t && !t.done);
    if (blockedBy.length > 0) return { ok: false, blockedBy };
    updateTask(id, { done: true });
    return { ok: true, blockedBy: [] };
  };

  const addSubtask = (taskId: string, title: string) => {
    const subtask: SubTask = { id: generateId(), title, done: false };
    update((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, subtasks: [...t.subtasks, subtask] } : t)),
    }));
  };

  const toggleSubtask = (taskId: string, subtaskId: string) => {
    update((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? { ...t, subtasks: t.subtasks.map((s) => (s.id === subtaskId ? { ...s, done: !s.done } : s)) }
          : t
      ),
    }));
  };

  // Dashboard "Critical Path": top 3 most urgent incomplete critical-path tasks.
  const criticalPath = tasks
    .filter((t) => t.isCriticalPath && !t.done)
    .sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999'))
    .slice(0, 3);

  const myTasks = (name: string | null) => (name ? tasks.filter((t) => t.assignedTo === name) : tasks);

  return { tasks, addTask, updateTask, deleteTask, tryToggleDone, addSubtask, toggleSubtask, criticalPath, myTasks };
}
