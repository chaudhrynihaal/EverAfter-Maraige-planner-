import * as Crypto from 'expo-crypto';
import { AppData, CoupleProfile } from './types';
import { generateId } from '../utils/id';

export const DEFAULT_EMERGENCY_KIT_LABELS = [
  'Sewing Kit',
  'Stain Remover',
  'Painkillers',
  'Phone Charger',
  'Extra Pantyhose',
  'Tissues',
  'Snacks',
  'Flats (dancing shoes)',
  'Umbrella',
];

export const DEFAULT_BUDGET_CATEGORY_NAMES = [
  'Venue', 'Catering', 'Attire', 'Invites', 'Decor', 'Legal', 'Transport', 'Honeymoon', 'Misc',
];

export const DEFAULT_NAME_CHANGE_STEPS = [
  'Social Security Office / Passport Office',
  'DMV / Driving License',
  'Banks & Credit Cards',
  'Utilities & Subscriptions',
  'Employer',
];

// Onboarding's wedding-detail answers before anyone has given them. Also
// what migrateData fills in for installs from before these existed.
export const DEFAULT_WEDDING_DETAILS: Pick<
  CoupleProfile,
  | 'weddingDatePrecision'
  | 'partner1Role'
  | 'partner2Role'
  | 'city'
  | 'countryCode'
  | 'isDestination'
  | 'styles'
  | 'ceremonyType'
  | 'guestEstimate'
  | 'budgetUndecided'
  | 'partner1Photo'
  | 'partner2Photo'
> = {
  weddingDatePrecision: 'undecided',
  partner1Role: null,
  partner2Role: null,
  city: '',
  countryCode: null,
  isDestination: false,
  styles: [],
  ceremonyType: null,
  guestEstimate: null,
  budgetUndecided: false,
  partner1Photo: null,
  partner2Photo: null,
};

export function createDefaultSeatingPlan(name: string): AppData['seatingPlans'][number] {
  return { id: generateId(), name, tables: [], hallWidth: 900, hallHeight: 1200 };
}

export function createDefaultAppData(): AppData {
  const firstPlan = createDefaultSeatingPlan('Plan 1');
  return {
    profile: {
      weddingId: generateId(),
      weddingSecret: Crypto.randomUUID(),
      partner1Name: '',
      partner2Name: '',
      engagementDate: null,
      weddingDate: null,
      onboardingComplete: false,
      appLockEnabled: false,
      appLockPin: null,
      biometricEnabled: false,
      themeMode: 'system',
      activeProfileName: null,
      currencyCode: 'USD',
      currencyAutoDetected: false,
      ...DEFAULT_WEDDING_DETAILS,
      mySlot: 1,
    },
    originStory: [],
    tasks: [],
    budgetCategories: [],
    transactions: [],
    totalBudget: 0,
    guests: [],
    vendors: [],
    seatingPlans: [firstPlan],
    activeSeatingPlanId: firstPlan.id,
    bridalParty: [],
    lookbookBoards: [],
    timelineEvents: [],
    weddingEvents: [],
    emergencyKit: [],
    chatMessages: [],
    vault: {
      pin: null,
      decoyMode: false,
      ringBudget: 5000,
      ringSizeNotes: '',
      ringSizePhotoUri: null,
      secretNotes: '',
    },
    nameChangeSteps: [],
    videoGuestbook: [],
    guestPhotos: [],
    memories: [],
    seeded: false,
  };
}
