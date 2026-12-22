import { useAppData } from '../AppDataContext';
import { generateId } from '../../utils/id';

export function useEmergencyKit() {
  const { data, update } = useAppData();
  const items = data.emergencyKit;

  const toggleItem = (id: string) => {
    update((prev) => ({
      ...prev,
      emergencyKit: prev.emergencyKit.map((i) => (i.id === id ? { ...i, checked: !i.checked } : i)),
    }));
  };

  const addCustomItem = (label: string) => {
    update((prev) => ({
      ...prev,
      emergencyKit: [...prev.emergencyKit, { id: generateId(), label, checked: false, custom: true }],
    }));
  };

  const removeItem = (id: string) => {
    update((prev) => ({ ...prev, emergencyKit: prev.emergencyKit.filter((i) => i.id !== id) }));
  };

  const progress = items.length === 0 ? 0 : items.filter((i) => i.checked).length / items.length;

  return { items, toggleItem, addCustomItem, removeItem, progress };
}
