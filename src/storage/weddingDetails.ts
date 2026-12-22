// The wedding details onboarding asks for (names and roles, date, place,
// style, rough numbers), as pure functions over AppData so they're
// unit-tested (__tests__/weddingDetails-test.ts). useWeddingDetails wraps
// them for screens; the values themselves sync through the plan row
// (storage/syncDomains.ts).
import { addDays } from '../utils/date';
import {
  AppData,
  CeremonyType,
  CoupleProfile,
  ISODate,
  PartnerRole,
  PartnerSlot,
  WeddingDatePrecision,
  WeddingStyle,
} from './types';

export const MAX_WEDDING_STYLES = 3;

// Labels match the design; ids are what's stored.
export const WEDDING_STYLES: { id: WeddingStyle; label: string }[] = [
  { id: 'classical', label: 'Classical' },
  { id: 'modern', label: 'Modern' },
  { id: 'traditional', label: 'Traditional' },
  { id: 'rustic', label: 'Rustic' },
  { id: 'beach', label: 'Beach' },
  { id: 'garden', label: 'Garden' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'intimate', label: 'Intimate' },
  { id: 'luxury', label: 'Luxury' },
];

export const CEREMONY_TYPES: { id: CeremonyType; label: string }[] = [
  { id: 'religious', label: 'Religious' },
  { id: 'civil', label: 'Civil' },
  { id: 'cultural', label: 'Cultural' },
  { id: 'mixed', label: 'Mixed' },
  { id: 'other', label: 'Other' },
];

export const PARTNER_ROLES: { id: PartnerRole; label: string }[] = [
  { id: 'bride', label: 'Bride' },
  { id: 'groom', label: 'Groom' },
  { id: 'partner', label: 'Partner' },
];

// The onboarding slider's range.
export const MAX_GUEST_ESTIMATE = 2000;

// ---------------------------------------------------------------------------
// Date
// ---------------------------------------------------------------------------

// What weddingDate holds for a given precision. A month-only answer is
// planned against the 1st of that month: due dates computed from it are
// never later than they'd be for the real day, so nothing becomes overdue
// when the exact date turns up.
export function weddingDateFor(precision: WeddingDatePrecision, value: ISODate | null): ISODate | null {
  if (precision === 'undecided' || !value) return null;
  return precision === 'month' ? `${value.slice(0, 7)}-01` : value;
}

// Sets the date and moves every task that was planned relative to it, so a
// task "8 weeks before" stays 8 weeks before (Section 6.2). Undecided keeps
// the tasks' current dates rather than clearing them.
export function applyWeddingDate(data: AppData, precision: WeddingDatePrecision, value: ISODate | null): AppData {
  const weddingDate = weddingDateFor(precision, value);
  const profile = { ...data.profile, weddingDate, weddingDatePrecision: precision };
  if (!weddingDate) return { ...data, profile };
  const tasks = data.tasks.map((t) =>
    t.originalOffsetDays != null ? { ...t, dueDate: addDays(weddingDate, -t.originalOffsetDays) } : t
  );
  return { ...data, profile, tasks };
}

// ---------------------------------------------------------------------------
// Style
// ---------------------------------------------------------------------------

// Tapping a style turns it off, or on while there's room. A fourth pick is
// ignored rather than replacing one — the screen says "up to 3".
export function toggleStyle(styles: WeddingStyle[], style: WeddingStyle): WeddingStyle[] {
  if (styles.includes(style)) return styles.filter((s) => s !== style);
  if (styles.length >= MAX_WEDDING_STYLES) return styles;
  return [...styles, style];
}

export function clampGuestEstimate(value: number | null): number | null {
  if (value == null || !Number.isFinite(value)) return null;
  return Math.min(MAX_GUEST_ESTIMATE, Math.max(0, Math.round(value)));
}

// ---------------------------------------------------------------------------
// You and your partner
// ---------------------------------------------------------------------------

export interface PartnerView {
  slot: PartnerSlot;
  name: string;
  role: PartnerRole | null;
}

// The two partners as seen from this phone. The plan stores partner1 and
// partner2; mySlot says which one is holding this phone.
export function partnersFromHere(profile: CoupleProfile): { me: PartnerView; partner: PartnerView } {
  const one: PartnerView = { slot: 1, name: profile.partner1Name, role: profile.partner1Role };
  const two: PartnerView = { slot: 2, name: profile.partner2Name, role: profile.partner2Role };
  return profile.mySlot === 2 ? { me: two, partner: one } : { me: one, partner: two };
}

// Writes "your" and "your partner's" answers into the right slots.
export function profilePatchFromHere(
  mySlot: PartnerSlot,
  answers: { myName?: string; partnerName?: string; myRole?: PartnerRole | null; partnerRole?: PartnerRole | null }
): Partial<CoupleProfile> {
  const mine = mySlot === 1 ? 1 : 2;
  const theirs = mine === 1 ? 2 : 1;
  const patch: Partial<CoupleProfile> = {};
  if (answers.myName !== undefined) patch[`partner${mine}Name`] = answers.myName.trim();
  if (answers.partnerName !== undefined) patch[`partner${theirs}Name`] = answers.partnerName.trim();
  if (answers.myRole !== undefined) patch[`partner${mine}Role`] = answers.myRole;
  if (answers.partnerRole !== undefined) patch[`partner${theirs}Role`] = answers.partnerRole;
  return patch;
}

// The account that claimed the wedding is partner 1; whoever joined with the
// invite is partner 2.
export function slotForMembership(role: 'owner' | 'partner'): PartnerSlot {
  return role === 'owner' ? 1 : 2;
}

// "Good morning, Airah" — the first word of this person's name, or nothing
// (the screen then greets without a name).
export function firstName(name: string | null | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] ?? '';
}
