import { useAppData } from '../AppDataContext';
import { VaultData } from '../types';

export function useVault() {
  const { data, update } = useAppData();

  const setVault = (patch: Partial<VaultData>) => {
    update((prev) => ({ ...prev, vault: { ...prev.vault, ...patch } }));
  };

  const setPin = (pin: string) => setVault({ pin });
  const toggleDecoyMode = () => setVault({ decoyMode: !data.vault.decoyMode });
  const isSetUp = !!data.vault.pin;

  return { vault: data.vault, setVault, setPin, toggleDecoyMode, isSetUp };
}
