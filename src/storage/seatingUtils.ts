import { Guest } from './types';

// A guest with a confirmed plus-one occupies two physical seats, not one —
// capacity math ignored this entirely before, so a table could show "6/8"
// while actually seating 8 people.
export function seatWeightOf(guest: Guest): number {
  return guest.hasPlusOne && guest.plusOneName ? 2 : 1;
}

export function seatedWeight(guests: Guest[]): number {
  return guests.reduce((sum, g) => sum + seatWeightOf(g), 0);
}

export type Occupancy = 'empty' | 'partial' | 'full' | 'over';

export function occupancyOf(seated: number, capacity: number): Occupancy {
  if (capacity <= 0 || seated === 0) return seated > 0 ? 'over' : 'empty';
  if (seated > capacity) return 'over';
  if (seated === capacity) return 'full';
  return 'partial';
}
