export type AuthStackParamList = {
  SignIn: undefined;
  SignUp: undefined;
  EmailCode: { email: string; intent: 'signin' | 'reset' };
  SetPassword: undefined;
};

export type OnboardingStackParamList = {
  Welcome: undefined;
  Names: undefined;
  Dates: undefined;
  OriginStory: undefined;
};

export type DashboardStackParamList = {
  DashboardHome: undefined;
  TaskDetail: { taskId: string };
  ZenMode: undefined;
};

export type PlanningStackParamList = {
  PlanningHub: undefined;
  Checklist: undefined;
  TaskDetail: { taskId: string };
  Vendors: undefined;
  VendorDetail: { vendorId: string };
  Seating: undefined;
  BridalParty: undefined;
  Lookbook: undefined;
  LookbookBoard: { boardId: string };
  ImageSearch: { boardId: string };
  InviteGenerator: { guestId?: string } | undefined;
  DayOf: undefined;
  PostWedding: undefined;
  ThankYou: undefined;
  NameChange: undefined;
  VendorReview: undefined;
};

export type GuestsStackParamList = {
  GuestList: undefined;
  GuestDetail: { guestId: string };
  InviteGenerator: { guestId?: string } | undefined;
};

export type BudgetStackParamList = {
  BudgetOverview: undefined;
  Transactions: { categoryId?: string } | undefined;
  Reimbursements: undefined;
  PaymentScheduler: undefined;
};

export type MoreStackParamList = {
  MoreMenu: undefined;
  Settings: undefined;
  VaultGate: undefined;
  VaultHome: undefined;
  AskVera: undefined;
  Mediator: undefined;
  VideoGuestbook: { mode?: string } | undefined;
  GuestPhotos: undefined;
  ArPreview: undefined;
  Backup: undefined;
  MemoryTimeline: undefined;
  MemoryDetail: { memoryId: string };
  GuestSubmissions: undefined;
  Montage: undefined;
  PaywallPreview: undefined;
};

export type MainTabParamList = {
  DashboardTab: undefined;
  PlanningTab: undefined;
  BudgetTab: undefined;
  GuestsTab: undefined;
  AiTab: undefined;
  SettingsTab: undefined;
};

export type RootStackParamList = {
  Onboarding: undefined;
  AppLock: undefined;
  Main: undefined;
};
