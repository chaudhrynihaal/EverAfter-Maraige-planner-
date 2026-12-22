import { AppData, Task, EmergencyKitItem, BudgetCategory, LookbookItem, NameChangeStep } from './types';
import { generateId } from '../utils/id';
import {
  DEFAULT_EMERGENCY_KIT_LABELS,
  DEFAULT_BUDGET_CATEGORY_NAMES,
  DEFAULT_NAME_CHANGE_STEPS,
} from './defaults';

// Section 17: pre-populate a first launch with demo content so the empty
// states don't greet the couple with nothing to look at.
export function seedAppData(data: AppData): AppData {
  if (data.seeded) return data;

  const demoTasks: Task[] = [
    { title: 'Book a venue', category: 'Venue', priority: 5, isCriticalPath: true },
    { title: 'Find a photographer', category: 'Other' as any, priority: 4, isCriticalPath: true },
    { title: 'Order invitations', category: 'Invites', priority: 3, isCriticalPath: false },
  ].map((t) => ({
    id: generateId(),
    title: t.title,
    description: '',
    category: t.category === ('Other' as any) ? 'Misc' : (t.category as Task['category']),
    priority: t.priority as Task['priority'],
    dueDate: null,
    originalOffsetDays: null,
    isCriticalPath: t.isCriticalPath,
    dependencies: [],
    assignedTo: null,
    done: false,
    subtasks: [],
    notes: '',
    createdAt: new Date().toISOString(),
  }));

  const emergencyKit: EmergencyKitItem[] = DEFAULT_EMERGENCY_KIT_LABELS.map((label) => ({
    id: generateId(),
    label,
    checked: false,
    custom: false,
  }));

  const budgetCategories: BudgetCategory[] = DEFAULT_BUDGET_CATEGORY_NAMES.map((name) => ({
    id: generateId(),
    name,
    allocated: 0,
  }));

  const sampleItems: LookbookItem[] = Array.from({ length: 5 }).map((_, i) => ({
    id: generateId(),
    imageUri: '',
    caption: `Inspiration idea #${i + 1}`,
    votesPartner1: null,
    votesPartner2: null,
  }));

  const nameChangeSteps: NameChangeStep[] = DEFAULT_NAME_CHANGE_STEPS.map((label) => ({
    id: generateId(),
    label,
    completed: false,
  }));

  return {
    ...data,
    tasks: data.tasks.length ? data.tasks : demoTasks,
    emergencyKit: data.emergencyKit.length ? data.emergencyKit : emergencyKit,
    budgetCategories: data.budgetCategories.length ? data.budgetCategories : budgetCategories,
    lookbookBoards: data.lookbookBoards.length
      ? data.lookbookBoards
      : [{ id: generateId(), name: 'Floral Inspiration', items: sampleItems, createdAt: new Date().toISOString() }],
    nameChangeSteps: data.nameChangeSteps.length ? data.nameChangeSteps : nameChangeSteps,
    seeded: true,
  };
}
