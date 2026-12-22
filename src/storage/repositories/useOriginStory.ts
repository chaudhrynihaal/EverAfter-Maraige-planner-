import { useAppData } from '../AppDataContext';
import { OriginStoryEntry } from '../types';
import { generateId } from '../../utils/id';

export function useOriginStory() {
  const { data, update } = useAppData();

  const addEntry = (entry: Omit<OriginStoryEntry, 'id' | 'createdAt'>) => {
    const newEntry: OriginStoryEntry = { ...entry, id: generateId(), createdAt: new Date().toISOString() };
    update((prev) => ({ ...prev, originStory: [...prev.originStory, newEntry].sort((a, b) => a.date.localeCompare(b.date)) }));
    return newEntry;
  };

  const removeEntry = (id: string) => {
    update((prev) => ({ ...prev, originStory: prev.originStory.filter((e) => e.id !== id) }));
  };

  return { entries: data.originStory, addEntry, removeEntry };
}
