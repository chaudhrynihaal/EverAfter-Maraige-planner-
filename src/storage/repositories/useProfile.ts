import { useAppData } from '../AppDataContext';
import { CoupleProfile } from '../types';
import { applyWeddingDate } from '../weddingDetails';

export function useProfile() {
  const { data, update } = useAppData();

  const setProfile = (patch: Partial<CoupleProfile>) => {
    update((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } }));
  };

  const completeOnboarding = () => setProfile({ onboardingComplete: true });

  // An exact date. Moves every task planned relative to it (Section 6.2);
  // useWeddingDetails().setWeddingDate covers month-only and undecided.
  const setWeddingDate = (newDate: string | null) => {
    update((prev) => applyWeddingDate(prev, newDate ? 'exact' : 'undecided', newDate));
  };

  return { profile: data.profile, setProfile, completeOnboarding, setWeddingDate };
}
