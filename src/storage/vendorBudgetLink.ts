import { Vendor, VendorCategory, BudgetCategory } from './types';

// Vendor categories and budget categories are two separate lists that don't
// line up 1:1 (e.g. the vendor category is "Caterer" but the default budget
// category is "Catering") — this bridges the handful of known mismatches.
const CATEGORY_NAME_ALIASES: Partial<Record<VendorCategory, string>> = {
  Caterer: 'Catering',
};

export function resolveBudgetCategoryId(vendor: Vendor, budgetCategories: BudgetCategory[]): string | null {
  for (const vc of vendor.categories) {
    const aliased = CATEGORY_NAME_ALIASES[vc] ?? vc;
    const match = budgetCategories.find((c) => c.name.toLowerCase() === aliased.toLowerCase());
    if (match) return match.id;
  }
  const misc = budgetCategories.find((c) => c.name.toLowerCase() === 'misc');
  return misc?.id ?? budgetCategories[0]?.id ?? null;
}
