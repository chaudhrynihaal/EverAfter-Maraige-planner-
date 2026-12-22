import { useAppData } from '../AppDataContext';
import { Guest } from '../types';
import { generateId } from '../../utils/id';

export function useGuests() {
  const { data, update } = useAppData();
  const guests = data.guests;

  // Every write stamps updatedAt — it's what resolves the winner when both
  // partners edit the same guest (services/entitySync.ts). Missing it would
  // make an edit look infinitely old and always lose.
  const now = () => new Date().toISOString();

  const addGuest = (input: Partial<Guest> & { fullName: string }) => {
    const guest: Guest = {
      id: generateId(),
      fullName: input.fullName,
      email: input.email ?? '',
      phone: input.phone ?? '',
      address: input.address ?? '',
      rsvpStatus: input.rsvpStatus ?? 'Pending',
      mealChoice: input.mealChoice ?? null,
      hasPlusOne: input.hasPlusOne ?? false,
      plusOneName: input.plusOneName ?? null,
      plusOneAvailable: false,
      giftItem: input.giftItem ?? '',
      giftValue: input.giftValue ?? null,
      thankYouSent: input.thankYouSent ?? false,
      tableId: input.tableId ?? null,
      doNotSeatWith: input.doNotSeatWith ?? [],
      createdAt: now(),
      updatedAt: now(),
    };
    update((prev) => ({ ...prev, guests: [...prev.guests, guest] }));
    return guest;
  };

  const importGuests = (contacts: { name: string; phone?: string; email?: string }[]) => {
    const newGuests: Guest[] = contacts.map((c) => ({
      id: generateId(),
      fullName: c.name,
      email: c.email ?? '',
      phone: c.phone ?? '',
      address: '',
      rsvpStatus: 'Pending',
      mealChoice: null,
      hasPlusOne: false,
      plusOneName: null,
      plusOneAvailable: false,
      giftItem: '',
      giftValue: null,
      thankYouSent: false,
      tableId: null,
      doNotSeatWith: [],
      createdAt: now(),
      updatedAt: now(),
    }));
    update((prev) => ({ ...prev, guests: [...prev.guests, ...newGuests] }));
    return newGuests;
  };

  // Section 8.2: if a guest with a plus-one declines, their plus-one becomes
  // an "available" slot any other guest can claim.
  const updateGuest = (id: string, patch: Partial<Guest>) => {
    update((prev) => ({
      ...prev,
      guests: prev.guests.map((g) => {
        if (g.id !== id) return g;
        const next = { ...g, ...patch, updatedAt: now() };
        if (patch.rsvpStatus === 'Declined' && g.hasPlusOne && g.plusOneName) {
          next.plusOneAvailable = true;
        }
        if (patch.rsvpStatus && patch.rsvpStatus !== 'Declined') {
          next.plusOneAvailable = false;
        }
        return next;
      }),
    }));
  };

  const claimAvailablePlusOne = (fromGuestId: string, claimingGuestId: string, plusOneNameOverride?: string) => {
    update((prev) => {
      const source = prev.guests.find((g) => g.id === fromGuestId);
      if (!source) return prev;
      return {
        ...prev,
        guests: prev.guests.map((g) => {
          if (g.id === fromGuestId) return { ...g, plusOneAvailable: false, updatedAt: now() };
          if (g.id === claimingGuestId)
            return { ...g, hasPlusOne: true, plusOneName: plusOneNameOverride ?? source.plusOneName, updatedAt: now() };
          return g;
        }),
      };
    });
  };

  // Deleting one guest also edits every guest that listed them as a
  // "do not seat with" — those are real edits the partner's device needs
  // too, so they're stamped. Guests who never referenced them are left
  // untouched rather than rewritten, so the sync diff doesn't see the whole
  // list as changed.
  const deleteGuest = (id: string) => {
    update((prev) => ({
      ...prev,
      guests: prev.guests
        .filter((g) => g.id !== id)
        .map((g) =>
          g.doNotSeatWith.includes(id)
            ? { ...g, doNotSeatWith: g.doNotSeatWith.filter((d) => d !== id), updatedAt: now() }
            : g
        ),
    }));
  };

  const availablePlusOnes = guests.filter((g) => g.plusOneAvailable);

  const rsvpCounts = {
    Accepted: guests.filter((g) => g.rsvpStatus === 'Accepted').length,
    Pending: guests.filter((g) => g.rsvpStatus === 'Pending').length,
    Declined: guests.filter((g) => g.rsvpStatus === 'Declined').length,
    Waiting: guests.filter((g) => g.rsvpStatus === 'Waiting').length,
  };

  return { guests, addGuest, importGuests, updateGuest, deleteGuest, claimAvailablePlusOne, availablePlusOnes, rsvpCounts };
}
