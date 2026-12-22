import { useAppData } from '../AppDataContext';

export function useNameChange() {
  const { data, update } = useAppData();
  const steps = data.nameChangeSteps;

  const toggleStep = (id: string) => {
    update((prev) => ({
      ...prev,
      nameChangeSteps: prev.nameChangeSteps.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)),
    }));
  };

  const progress = steps.length === 0 ? 0 : steps.filter((s) => s.completed).length / steps.length;

  return { steps, toggleStep, progress };
}
