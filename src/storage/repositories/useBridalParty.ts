import { useAppData } from '../AppDataContext';
import { BridalPartyMember } from '../types';
import { generateId } from '../../utils/id';

export function useBridalParty() {
  const { data, update } = useAppData();
  const members = data.bridalParty;

  const addMember = (
    name: string,
    role: BridalPartyMember['role'],
    missionBrief: string,
    photoUri: string | null = null,
    phone: string = ''
  ) => {
    const member: BridalPartyMember = { id: generateId(), name, role, missionBrief, photoUri, phone, createdAt: new Date().toISOString() };
    update((prev) => ({ ...prev, bridalParty: [...prev.bridalParty, member] }));
    return member;
  };

  const updateMember = (id: string, patch: Partial<BridalPartyMember>) => {
    update((prev) => ({ ...prev, bridalParty: prev.bridalParty.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
  };

  const deleteMember = (id: string) => {
    update((prev) => ({ ...prev, bridalParty: prev.bridalParty.filter((m) => m.id !== id) }));
  };

  return { members, addMember, updateMember, deleteMember };
}
