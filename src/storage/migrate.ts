import * as Crypto from 'expo-crypto';
import { AppData, Vendor, VendorCategory, SeatingTable, SeatingLayout, Transaction } from './types';
import { generateId } from '../utils/id';
import { DEFAULT_WEDDING_DETAILS, createDefaultSeatingPlan } from './defaults';
import { resolveBudgetCategoryId } from './vendorBudgetLink';

// Fixes up data saved by older versions of the app whose shape has since
// changed, so a stale persisted blob never crashes a screen at render time.
export function migrateData(data: AppData): AppData {
  const vendors = data.vendors.map(migrateVendor);
  const { plans, activeId } = migrateSeatingPlans(data);
  // Existing installs already have a currency set (manually or from the old
  // "Detect Automatically" button) — treat them as already-detected so the
  // new automatic one-time detect (see RootNavigator) never silently
  // overwrites a currency someone already chose.
  const profile = {
    // Installs from before onboarding asked for the wedding details (date
    // precision, roles, location, style, estimates) get the blank answers.
    ...DEFAULT_WEDDING_DETAILS,
    ...data.profile,
    // An existing date was always an exact one.
    weddingDatePrecision: data.profile.weddingDatePrecision ?? (data.profile.weddingDate ? 'exact' : 'undecided'),
    styles: Array.isArray(data.profile.styles) ? data.profile.styles : [],
    // Before accounts, the phone's owner was always partner 1.
    mySlot: data.profile.mySlot ?? 1,
    currencyCode: data.profile.currencyCode ?? 'USD',
    currencyAutoDetected: data.profile.currencyAutoDetected ?? true,
    // Installs from before per-couple Supabase scoping existed have no
    // weddingId — generate one now so their guest-upload QR codes start
    // carrying it from here on.
    weddingId: data.profile.weddingId ?? generateId(),
    // Installs from before RLS required a per-wedding secret have no
    // weddingSecret — generate one now. AppDataContext registers it with
    // Supabase (claim-on-first-use) once this loads.
    weddingSecret: data.profile.weddingSecret ?? Crypto.randomUUID(),
  };
  const bridalParty = data.bridalParty.map((m: any) => ({ ...m, photoUri: m.photoUri ?? null, phone: m.phone ?? '' }));
  const transactions = backfillPaidVendorPaymentTransactions(vendors, data.transactions, data.budgetCategories);
  // Entries recorded before cloud sync existed have no `source` — they were
  // all recorded on-device (kiosk mode), so backfill them as 'local'.
  const videoGuestbook = (data.videoGuestbook ?? []).map((e: any) => ({ ...e, source: e.source ?? 'local' }));
  const guestPhotos = data.guestPhotos ?? [];
  // A capture interrupted by the app being killed can leave a row stuck at
  // 'uploading' with no in-flight request behind it — reset those to
  // 'pending' on load so the sync queue picks them up again instead of them
  // sitting there forever.
  const memories = (data.memories ?? []).map((m: any) => ({
    ...m,
    syncStatus: m.syncStatus === 'uploading' ? 'pending' : m.syncStatus ?? 'pending',
  }));
  return { ...data, profile, vendors, seatingPlans: plans, activeSeatingPlanId: activeId, bridalParty, transactions, videoGuestbook, guestPhotos, memories };
}

// Vendor payments marked "Paid" before this link existed never got a
// matching Budget transaction — backfill them once so Total Spent reflects
// money the user already recorded as paid. Same id-equals-payment-id
// idempotency trick as useVendors' togglePayment, so this is safe to re-run.
function backfillPaidVendorPaymentTransactions(vendors: Vendor[], transactions: Transaction[], budgetCategories: AppData['budgetCategories']): Transaction[] {
  const existingIds = new Set(transactions.map((t) => t.id));
  const added: Transaction[] = [];
  for (const vendor of vendors) {
    for (const payment of vendor.payments) {
      if (!payment.paid || existingIds.has(payment.id)) continue;
      const categoryId = resolveBudgetCategoryId(vendor, budgetCategories);
      if (!categoryId) continue;
      added.push({
        id: payment.id,
        categoryId,
        vendorId: vendor.id,
        vendorName: vendor.name,
        amount: payment.amount,
        date: payment.dueDate,
        paidBy: '',
        isReimbursable: false,
        reimbursementStatus: null,
        receiptUri: null,
        createdAt: new Date().toISOString(),
      });
    }
  }
  return added.length ? [...added, ...transactions] : transactions;
}

function migrateVendor(vendor: any): Vendor {
  if (Array.isArray(vendor.categories) && vendor.categories.length > 0) {
    return vendor as Vendor;
  }
  // Pre-multi-select shape was { category, additionalCategories }.
  const legacyCategory: VendorCategory | undefined = vendor.category;
  const legacyAdditional: VendorCategory[] = Array.isArray(vendor.additionalCategories) ? vendor.additionalCategories : [];
  const categories = legacyCategory ? [legacyCategory, ...legacyAdditional] : ['Other' as VendorCategory];
  const { category, additionalCategories, ...rest } = vendor;
  return { ...rest, categories };
}

const DEFAULT_CAPACITY_BY_KIND: Record<string, number> = { table: 8, sofa: 3, stage: 0 };

function migrateSeatingTable(table: any): SeatingTable {
  return {
    ...table,
    kind: table.kind ?? 'table',
    rotation: typeof table.rotation === 'number' ? table.rotation : 0,
    capacity: typeof table.capacity === 'number' ? table.capacity : DEFAULT_CAPACITY_BY_KIND[table.kind ?? 'table'] ?? 8,
  };
}

// IMPORTANT: check for the legacy single-plan field FIRST. AppDataContext
// shallow-merges loaded JSON over createDefaultAppData(), so old data
// (which has `seating` but no `seatingPlans`) still ends up with a fresh,
// empty `seatingPlans` array from the defaults — checking `seatingPlans`
// first would silently discard every table the user already placed.
function migrateSeatingPlans(data: any): { plans: SeatingLayout[]; activeId: string | null } {
  if (data.seating && Array.isArray(data.seating.tables)) {
    const legacy = data.seating;
    const plan: SeatingLayout = {
      id: generateId(),
      name: 'Plan 1',
      hallWidth: legacy.hallWidth ?? 900,
      hallHeight: legacy.hallHeight ?? 1200,
      tables: legacy.tables.map(migrateSeatingTable),
    };
    return { plans: [plan], activeId: plan.id };
  }

  if (Array.isArray(data.seatingPlans) && data.seatingPlans.length > 0) {
    // Spread first so fields this function doesn't know about survive a
    // launch — above all updatedAt, which partner sync relies on to decide
    // whose edit is newer (see storage/syncDomains.ts).
    const plans: SeatingLayout[] = data.seatingPlans.map((p: any) => ({
      ...p,
      id: p.id ?? generateId(),
      name: p.name ?? 'Plan 1',
      hallWidth: p.hallWidth ?? 900,
      hallHeight: p.hallHeight ?? 1200,
      tables: Array.isArray(p.tables) ? p.tables.map(migrateSeatingTable) : [],
    }));
    const activeId = plans.some((p) => p.id === data.activeSeatingPlanId) ? data.activeSeatingPlanId : plans[0].id;
    return { plans, activeId };
  }

  const fallback = createDefaultSeatingPlan('Plan 1');
  return { plans: [fallback], activeId: fallback.id };
}
