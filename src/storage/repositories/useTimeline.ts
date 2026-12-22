import { useAppData } from '../AppDataContext';
import { TimelineEvent } from '../types';
import { generateId } from '../../utils/id';

export function useTimeline() {
  const { data, update } = useAppData();
  const events = [...data.timelineEvents].sort((a, b) => a.order - b.order);

  const addEvent = (input: Omit<TimelineEvent, 'id' | 'order'>) => {
    const event: TimelineEvent = { ...input, id: generateId(), order: data.timelineEvents.length };
    update((prev) => ({ ...prev, timelineEvents: [...prev.timelineEvents, event] }));
    return event;
  };

  const updateEvent = (id: string, patch: Partial<TimelineEvent>) => {
    update((prev) => ({ ...prev, timelineEvents: prev.timelineEvents.map((e) => (e.id === id ? { ...e, ...patch } : e)) }));
  };

  const deleteEvent = (id: string) => {
    update((prev) => ({ ...prev, timelineEvents: prev.timelineEvents.filter((e) => e.id !== id) }));
  };

  const reorder = (fromIndex: number, toIndex: number) => {
    update((prev) => {
      const sorted = [...prev.timelineEvents].sort((a, b) => a.order - b.order);
      const [moved] = sorted.splice(fromIndex, 1);
      sorted.splice(toIndex, 0, moved);
      return { ...prev, timelineEvents: sorted.map((e, i) => ({ ...e, order: i })) };
    });
  };

  return { events, addEvent, updateEvent, deleteEvent, reorder };
}
