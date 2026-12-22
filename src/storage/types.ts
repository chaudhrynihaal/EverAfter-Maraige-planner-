// Domain models for The Wedding Journal. Persisted on the device; the shared
// parts also sync between partners (see storage/syncDomains.ts).

export type ISODate = string; // 'YYYY-MM-DD'
export type ISODateTime = string; // full ISO timestamp

export interface CoupleProfile {
  // Generated once locally, never shown to the user — identifies this
  // couple's rows in the shared Supabase tables. Not a secret by itself
  // (see weddingSecret): row-level security checks weddingSecret, not this.
  weddingId: string;
  // Generated once locally with a CSPRNG, never shown to the user — the
  // bearer secret Supabase RLS checks (via the x-wedding-secret header) to
  // scope guest-upload rows and storage objects to THIS couple. Without it,
  // anyone with the public anon key could read/write/delete every wedding's
  // guestbook/photo/memory data, not just their own.
  weddingSecret: string;
  partner1Name: string;
  partner2Name: string;
  engagementDate: ISODate | null;
  weddingDate: ISODate | null;
  onboardingComplete: boolean;
  appLockEnabled: boolean;
  appLockPin: string | null;
  biometricEnabled: boolean;
  themeMode: 'light' | 'dark' | 'system';
  activeProfileName: string | null; // for "My Tasks" filter switcher
  currencyCode: string; // ISO 4217, e.g. 'USD' — drives all money formatting app-wide
  currencyAutoDetected: boolean; // guards the one-time silent location-based detect (see RootNavigator)

  // --- Wedding details from onboarding. All shared through the plan row
  // (storage/syncDomains.ts); helpers in storage/weddingDetails.ts. ---
  // How sure the date is. 'month' stores the 1st of that month in
  // weddingDate, so due dates and the countdown still work; 'undecided'
  // leaves weddingDate null.
  weddingDatePrecision: WeddingDatePrecision;
  partner1Role: PartnerRole | null;
  partner2Role: PartnerRole | null;
  city: string;
  countryCode: string | null; // ISO 3166-1 alpha-2, see utils/countries.ts
  isDestination: boolean;
  styles: WeddingStyle[]; // at most MAX_WEDDING_STYLES
  ceremonyType: CeremonyType | null;
  guestEstimate: number | null;
  budgetUndecided: boolean;
  // Each partner's photo: a path in the private couple-photos bucket once
  // uploaded (services/couplePhotos.ts), or a local file:// URI when the app
  // runs without Supabase. Shown through usePartnerPhotos.
  partner1Photo: string | null;
  partner2Photo: string | null;

  // Which partner this phone's signed-in person is (partner1 or partner2).
  // Device-only, never synced: the same plan row reads "you" on one phone
  // and "your partner" on the other.
  mySlot: PartnerSlot;
}

export type WeddingDatePrecision = 'exact' | 'month' | 'undecided';
export type PartnerRole = 'bride' | 'groom' | 'partner';
export type PartnerSlot = 1 | 2;
export type WeddingStyle =
  | 'classical'
  | 'modern'
  | 'traditional'
  | 'rustic'
  | 'beach'
  | 'garden'
  | 'minimal'
  | 'intimate'
  | 'luxury';
export type CeremonyType = 'religious' | 'civil' | 'cultural' | 'mixed' | 'other';

export interface OriginStoryEntry {
  id: string;
  title: string;
  date: ISODate;
  description: string;
  photoUri: string | null;
  createdAt: ISODateTime;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export type TaskCategory =
  | 'Venue' | 'Catering' | 'Attire' | 'Invites' | 'Decor'
  | 'Legal' | 'Transport' | 'Honeymoon' | 'Misc';

export type TaskArea = 'planning' | 'guests' | 'vendors' | 'budget' | 'seating' | 'events';

export interface SubTask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  category: TaskCategory;
  priority: 1 | 2 | 3 | 4 | 5;
  dueDate: ISODate | null;
  originalOffsetDays: number | null; // days before wedding date at creation time, for auto-shift
  isCriticalPath: boolean;
  dependencies: string[]; // task ids
  assignedTo: string | null;
  done: boolean;
  subtasks: SubTask[];
  notes: string;
  createdAt: ISODateTime;
  // Which part of the app the task is about ("Due tomorrow · Guests" on
  // Home). Optional: tasks without one fall back to their category, see
  // storage/planningSelectors.ts.
  area?: TaskArea;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export interface BudgetCategory {
  id: string;
  name: string;
  allocated: number;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export type PaidBy = string; // free text: partner name / family name

export interface Transaction {
  id: string;
  categoryId: string;
  vendorId: string | null;
  vendorName: string | null;
  amount: number;
  date: ISODate;
  paidBy: PaidBy;
  isReimbursable: boolean;
  reimbursementStatus: 'Pending' | 'Paid' | null;
  receiptUri: string | null;
  createdAt: ISODateTime;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export type RsvpStatus = 'Pending' | 'Accepted' | 'Declined' | 'Waiting';
export type MealChoice = 'Beef' | 'Chicken' | 'Vegan' | 'Gluten-Free' | 'Kids Meal' | null;

export interface Guest {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  address: string;
  rsvpStatus: RsvpStatus;
  mealChoice: MealChoice;
  hasPlusOne: boolean;
  plusOneName: string | null;
  plusOneAvailable: boolean; // true when original guest declined and plus-one slot is up for grabs
  giftItem: string;
  giftValue: number | null;
  thankYouSent: boolean;
  tableId: string | null;
  doNotSeatWith: string[]; // guest ids
  createdAt: ISODateTime;
  // Set on every edit once a wedding is shared between two partners — it's
  // what decides the winner when both edit the same guest (see
  // services/entitySync.ts). Optional because guests created before
  // accounts existed don't have one; those fall back to createdAt.
  updatedAt?: ISODateTime;
}

export type VendorCategory =
  | 'Venue' | 'Photographer' | 'Caterer' | 'Florist' | 'Decor' | 'DJ' | 'Planner' | 'Transport' | 'Makeup' | 'Other';

export interface VendorQuote {
  id: string;
  price: number;
  description: string;
  dateReceived: ISODate;
  includes: string[];
}

export interface VendorPayment {
  id: string;
  dueDate: ISODate;
  amount: number;
  paid: boolean;
}

export interface Vendor {
  id: string;
  name: string;
  // Multi-select — a single vendor can cover several services at once
  // (e.g. a venue that also handles catering, florals, and decor in-house).
  categories: VendorCategory[];
  email: string;
  phone: string;
  address: string;
  booked: boolean;
  quotes: VendorQuote[];
  contractUri: string | null;
  cancellationPolicy: string;
  payments: VendorPayment[];
  review: { rating: number; text: string } | null;
  createdAt: ISODateTime;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export type SeatingElementKind = 'table' | 'stage' | 'sofa';
export type SeatingShape = 'round' | 'rectangle' | 'square';

export interface SeatingTable {
  id: string;
  kind: SeatingElementKind;
  shape: SeatingShape;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number; // degrees, for angling sofas/stage against a wall
  label: string;
  capacity: number; // seats — not applicable to a stage
}

export interface SeatingLayout {
  id: string;
  name: string;
  tables: SeatingTable[];
  hallWidth: number;
  hallHeight: number;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export type BridalPartyRole =
  | 'Maid of Honor' | 'Best Man' | 'Bridesmaid' | 'Groomsman'
  | 'Mother' | 'Father' | 'Flower Girl' | 'Ring Bearer';

export interface BridalPartyMember {
  id: string;
  name: string;
  role: BridalPartyRole;
  missionBrief: string;
  photoUri: string | null;
  phone: string; // used to open their WhatsApp chat directly
  createdAt: ISODateTime;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export interface LookbookItem {
  id: string;
  imageUri: string;
  caption: string;
  votesPartner1: 'like' | 'dislike' | null;
  votesPartner2: 'like' | 'dislike' | null;
}

export interface LookbookBoard {
  id: string;
  name: string;
  items: LookbookItem[];
  createdAt: ISODateTime;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

// The celebrations being planned (onboarding "What are you celebrating?"):
// Mehndi, Nikkah, Walima and so on, each with an optional date and venue.
// Not the Day-Of run sheet (TimelineEvent), which is the hour-by-hour of
// one day.
export interface WeddingEvent {
  id: string;
  name: string;
  date: ISODate | null;
  venue: string;
  createdAt: ISODateTime;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export interface TimelineEvent {
  id: string;
  time: string; // 'HH:mm'
  title: string;
  description: string;
  location: string;
  responsiblePerson: string;
  order: number;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export interface EmergencyKitItem {
  id: string;
  label: string;
  checked: boolean;
  custom: boolean;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAt: ISODateTime;
}

export interface VaultData {
  pin: string | null;
  decoyMode: boolean;
  ringBudget: number;
  ringSizeNotes: string;
  ringSizePhotoUri: string | null;
  secretNotes: string;
}

export interface NameChangeStep {
  id: string;
  label: string;
  completed: boolean;
  updatedAt?: ISODateTime; // last edit, for partner sync (storage/syncDomains.ts)
}

export interface VideoGuestbookEntry {
  id: string;
  guestName: string;
  uri: string;
  durationSeconds: number;
  createdAt: ISODateTime;
  source: 'local' | 'cloud';
  cloudVideoPath?: string; // Supabase storage path — only set for 'cloud' entries, needed to delete the remote file
  mirrored?: boolean; // guest's own choice on the recording page — only set for 'cloud' entries
}

// Guest Photos — separate from the video guestbook. Guests scan a QR to a
// dedicated web page and upload up to 10 photos each, straight to Supabase;
// unlike the video guestbook there's no local/kiosk equivalent, every entry
// comes from a guest's own phone.
export interface GuestPhotoEntry {
  id: string;
  guestName: string;
  uri: string;
  createdAt: ISODateTime;
  cloudPhotoPath: string; // Supabase storage path, needed to delete the remote file
}

export interface MoodBoardVote {
  itemId: string;
  boardId: string;
}

// ---------------------------------------------------------------------------
// Memory Capture
// ---------------------------------------------------------------------------

export type MemoryType = 'photo' | 'video' | 'voice';

export type MemoryMood = 'funny' | 'emotional' | 'chaos' | 'sweet' | 'surprising';

// 'private' memories are Vault-level: never included in a journal/montage or
// any shared/exported view. 'shareable' is the default.
export type MemoryPrivacy = 'private' | 'shareable';

export type MemorySource = 'couple' | 'guest';

// 'n/a' for the couple's own captures (nothing to moderate); guest uploads
// land as 'pending' and only reach the main timeline once approved.
export type MemoryModerationStatus = 'n/a' | 'pending' | 'approved' | 'rejected';

export type MemorySyncStatus = 'pending' | 'uploading' | 'synced' | 'failed';

export interface Memory {
  id: string; // also the Supabase idempotency key — never regenerated on retry
  type: MemoryType;
  localUri: string | null; // null for guest memories pulled down from Supabase
  remoteUrl: string | null; // public URL once synced (or for guest submissions)
  storagePath: string | null; // Supabase storage path, needed to delete the file
  caption: string;
  mood: MemoryMood | null;
  privacy: MemoryPrivacy;
  eventTag: string | null; // matched Day-Of run sheet event title, e.g. 'Baraat'
  latitude: number | null;
  longitude: number | null;
  durationSeconds: number | null; // video/voice only
  transcript: string | null; // voice notes only; used for subtitles + search
  capturedAt: ISODateTime;
  capturedBy: string; // partner name, mirroring the app's shared-couple model
  source: MemorySource;
  guestName: string | null;
  moderationStatus: MemoryModerationStatus;
  syncStatus: MemorySyncStatus;
  retryCount: number;
  errorMessage: string | null;
  createdAt: ISODateTime;
}

// A montage is planned as data first (below) and only then rendered, so the
// same plan can drive the in-app player now and a PDF/video encoder later.
export type MontageScope = 'all' | 'curated';

export interface MontageSegment {
  memoryId: string;
  type: MemoryType;
  uri: string;
  startMs: number;
  durationMs: number;
  caption: string;
  mood: MemoryMood | null;
  eventTag: string | null;
  capturedBy: string;
  // Pre-formatted for the overlay ("12 Feb, 14:20") — the renderer shouldn't
  // be doing date maths mid-playback.
  whenLabel: string;
  // Voice-note audio takes priority over the background track for its own
  // segment — the music ducks to this level rather than both playing flat.
  duckMusicToVolume: number | null;
  subtitle: string | null;
}

export interface MontageDivider {
  afterSegmentIndex: number;
  eventTag: string;
  // "12 February · 14 memories"
  sub: string;
  // Dominant mood of the event's memories — the Fun theme paints the whole
  // divider frame with it.
  moodColor: string;
}

export interface MontagePlan {
  themeId: string;
  trackId: string | null;
  scope: MontageScope;
  titleCard: { names: string; date: string };
  closingCard: { message: string };
  segments: MontageSegment[];
  dividers: MontageDivider[];
  totalDurationMs: number;
  skipped: { memoryId: string; reason: string }[];
}

export interface AppData {
  profile: CoupleProfile;
  originStory: OriginStoryEntry[];
  tasks: Task[];
  budgetCategories: BudgetCategory[];
  transactions: Transaction[];
  totalBudget: number;
  guests: Guest[];
  vendors: Vendor[];
  seatingPlans: SeatingLayout[];
  activeSeatingPlanId: string | null;
  bridalParty: BridalPartyMember[];
  lookbookBoards: LookbookBoard[];
  timelineEvents: TimelineEvent[];
  weddingEvents: WeddingEvent[];
  emergencyKit: EmergencyKitItem[];
  chatMessages: ChatMessage[];
  vault: VaultData;
  nameChangeSteps: NameChangeStep[];
  videoGuestbook: VideoGuestbookEntry[];
  guestPhotos: GuestPhotoEntry[];
  memories: Memory[];
  seeded: boolean;
  // When the shared plan settings (names, dates, currency, total budget)
  // last changed — they sync as one row (storage/syncDomains.ts).
  planUpdatedAt?: ISODateTime;
}
