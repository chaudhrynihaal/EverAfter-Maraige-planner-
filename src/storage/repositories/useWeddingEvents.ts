import { useAppData } from '../AppDataContext';
import { ISODate } from '../types';
import { generateId } from '../../utils/id';
import {
  PRESET_EVENT_NAMES,
  addEventByName,
  findEventByName,
  sortedEvents,
  toggleEventByName,
  updateEvent as updateEventIn,
} from '../weddingEvents';

// The celebrations being planned (Mehndi, Nikkah, Walima…). Shared with the
// partner like the rest of the plan.
export function useWeddingEvents() {
  const { data, update } = useAppData();
  const now = () => new Date().toISOString();

  return {
    events: sortedEvents(data.weddingEvents),
    presets: PRESET_EVENT_NAMES,
    isSelected: (name: string) => !!findEventByName(data.weddingEvents, name),
    toggle: (name: string) =>
      update((prev) => ({ ...prev, weddingEvents: toggleEventByName(prev.weddingEvents, name, generateId(), now()) })),
    add: (name: string) =>
      update((prev) => ({ ...prev, weddingEvents: addEventByName(prev.weddingEvents, name, generateId(), now()) })),
    update: (id: string, patch: { name?: string; date?: ISODate | null; venue?: string }) =>
      update((prev) => ({ ...prev, weddingEvents: updateEventIn(prev.weddingEvents, id, patch) })),
    remove: (id: string) => update((prev) => ({ ...prev, weddingEvents: prev.weddingEvents.filter((e) => e.id !== id) })),
  };
}
