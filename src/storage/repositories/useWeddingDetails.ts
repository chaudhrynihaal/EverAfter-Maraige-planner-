import { useAppData } from '../AppDataContext';
import { CeremonyType, ISODate, PartnerRole, WeddingDatePrecision, WeddingStyle } from '../types';
import {
  applyWeddingDate,
  clampGuestEstimate,
  partnersFromHere,
  profilePatchFromHere,
  toggleStyle as toggleStyleIn,
} from '../weddingDetails';
import { countryByCode } from '../../utils/countries';

// The onboarding answers (Figma frames 12–19) and where Home reads them
// back. Everything here lands on the shared plan row, so both partners see
// the same answers; only "which one of you is on this phone" (mySlot) stays
// on the device.
export function useWeddingDetails() {
  const { data, update } = useAppData();
  const { profile } = data;

  const patch = (changes: Partial<typeof profile>) =>
    update((prev) => ({ ...prev, profile: { ...prev.profile, ...changes } }));

  const { me, partner } = partnersFromHere(profile);

  return {
    me,
    partner,
    weddingDate: profile.weddingDate,
    weddingDatePrecision: profile.weddingDatePrecision,
    city: profile.city,
    country: countryByCode(profile.countryCode),
    isDestination: profile.isDestination,
    styles: profile.styles,
    ceremonyType: profile.ceremonyType,
    guestEstimate: profile.guestEstimate,
    totalBudget: data.totalBudget,
    budgetUndecided: profile.budgetUndecided,
    currencyCode: profile.currencyCode,

    // Frame 12 / 14: names and roles, as "you" and "your partner".
    setNames: (myName: string, partnerName: string) => patch(profilePatchFromHere(profile.mySlot, { myName, partnerName })),
    setMyRole: (role: PartnerRole | null) => patch(profilePatchFromHere(profile.mySlot, { myRole: role })),
    setPartnerRole: (role: PartnerRole | null) => patch(profilePatchFromHere(profile.mySlot, { partnerRole: role })),

    // Frame 15. value is a full date for 'exact', any date in the month for
    // 'month', and ignored for 'undecided'.
    setWeddingDate: (precision: WeddingDatePrecision, value: ISODate | null) =>
      update((prev) => applyWeddingDate(prev, precision, value)),

    // Frame 16.
    setLocation: (location: { city?: string; countryCode?: string | null; isDestination?: boolean }) =>
      patch({
        ...(location.city !== undefined ? { city: location.city.trim() } : {}),
        ...(location.countryCode !== undefined ? { countryCode: countryByCode(location.countryCode)?.code ?? null } : {}),
        ...(location.isDestination !== undefined ? { isDestination: location.isDestination } : {}),
      }),

    // Frame 17.
    toggleStyle: (style: WeddingStyle) =>
      update((prev) => ({ ...prev, profile: { ...prev.profile, styles: toggleStyleIn(prev.profile.styles, style) } })),
    setCeremonyType: (type: CeremonyType | null) => patch({ ceremonyType: type }),

    // Frame 19. A budget of "not sure yet" keeps any number already typed,
    // so switching the toggle back doesn't lose it.
    setGuestEstimate: (value: number | null) => patch({ guestEstimate: clampGuestEstimate(value) }),
    setBudget: (budget: { total?: number; undecided?: boolean; currencyCode?: string }) =>
      update((prev) => ({
        ...prev,
        totalBudget: budget.total !== undefined ? Math.max(0, budget.total) : prev.totalBudget,
        profile: {
          ...prev.profile,
          ...(budget.undecided !== undefined ? { budgetUndecided: budget.undecided } : {}),
          ...(budget.currencyCode ? { currencyCode: budget.currencyCode } : {}),
        },
      })),
  };
}
