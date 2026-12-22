import { useAppData } from '../AppDataContext';
import { AppData } from '../types';
import { createDefaultAppData } from '../defaults';
import { migrateData } from '../migrate';
import { seedAppData } from '../seed';

type ImportSection = keyof AppData;

export function useBackup() {
  const { data, replaceAll } = useAppData();

  // appLockPin is deliberately excluded: it's device-local (see
  // secureProfile.ts) and shouldn't silently carry over to wherever this
  // file ends up — AppDataContext.replaceAll turns App Lock back off when
  // it's missing, so a restore just opens normally instead of getting stuck
  // at an unsatisfiable PIN screen. weddingSecret stays in on purpose: it's
  // the only way a restore onto a different device keeps guest uploads
  // working, so this file is still sensitive — see BackupScreen's warning.
  const exportJson = (): string => {
    const { appLockPin, ...profileRest } = data.profile;
    return JSON.stringify({ ...data, profile: { ...profileRest, appLockPin: null } }, null, 2);
  };

  const importJson = (json: string, sections?: ImportSection[]) => {
    const parsed = JSON.parse(json) as AppData;
    if (!sections || sections.length === 0) {
      // Route through the same migration path AppDataContext uses on load —
      // an older exported backup can be missing fields added since, and
      // skipping this would crash screens expecting them.
      replaceAll(migrateData({ ...createDefaultAppData(), ...parsed }));
      return;
    }
    const next = migrateData({ ...data });
    for (const section of sections) {
      (next as any)[section] = (parsed as any)[section];
    }
    replaceAll(migrateData(next));
  };

  // Wipes everything and drops the profile back to onboardingComplete: false —
  // RootNavigator reacts to that immediately and swaps to the onboarding flow,
  // no app restart needed. Runs through seedAppData so default budget
  // categories/demo tasks/etc. exist right away, same as a genuine first
  // launch — without this, resetting mid-session (no app restart) would
  // leave budgetCategories empty until the next cold boot.
  const resetAll = () => {
    replaceAll(seedAppData(createDefaultAppData()));
  };

  return { exportJson, importJson, resetAll };
}
