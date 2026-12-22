// RevenueCat — backs the 6 upgrade sheets (src/components/paywall/**). One
// entitlement per unlockable feature; identifiers here must match exactly
// what's created in the RevenueCat dashboard (Entitlements + Products +
// one "default"/current Offering with a package per product).
import { Platform } from 'react-native';
import Purchases, { CustomerInfo, PurchasesOffering, PurchasesPackage } from 'react-native-purchases';

const IOS_API_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '';

// Android isn't wired yet — add EXPO_PUBLIC_REVENUECAT_ANDROID_KEY and a
// matching branch here once that key exists.
export const purchasesConfigured = Platform.OS === 'ios' && !!IOS_API_KEY;

export const PRODUCT_IDS = {
  veraMonthly: 'vera_monthly',
  veraAnnual: 'vera_annual',
  guestMediaUnlimited: 'guest_media_unlimited',
  montageUnlock: 'montage_unlock',
  arPreviewUnlock: 'ar_preview_unlock',
  inviteTemplatesUnlock: 'invite_templates_unlock',
  guestCapacityUnlimited: 'guest_capacity_unlimited',
} as const;

export const ENTITLEMENTS = {
  veraAi: 'vera_ai',
  guestMedia: 'guest_media',
  montage: 'montage',
  arPreview: 'ar_preview',
  inviteTemplates: 'invite_templates',
  guestCapacity: 'guest_capacity',
} as const;
export type EntitlementId = (typeof ENTITLEMENTS)[keyof typeof ENTITLEMENTS];

let configured = false;

// Safe to call every launch — a no-op after the first successful call.
export function configurePurchases(): void {
  if (!purchasesConfigured || configured) return;
  Purchases.configure({ apiKey: IOS_API_KEY });
  configured = true;
}

export async function fetchCurrentOffering(): Promise<PurchasesOffering | null> {
  if (!purchasesConfigured) return null;
  const offerings = await Purchases.getOfferings();
  return offerings.current;
}

export function findPackage(offering: PurchasesOffering | null, productId: string): PurchasesPackage | null {
  if (!offering) return null;
  return offering.availablePackages.find((pkg) => pkg.product.identifier === productId) ?? null;
}

export async function purchasePackage(pkg: PurchasesPackage): Promise<CustomerInfo> {
  const { customerInfo } = await Purchases.purchasePackage(pkg);
  return customerInfo;
}

export async function restorePurchases(): Promise<CustomerInfo> {
  return Purchases.restorePurchases();
}

export async function getCustomerInfo(): Promise<CustomerInfo | null> {
  if (!purchasesConfigured) return null;
  return Purchases.getCustomerInfo();
}

export function hasEntitlement(info: CustomerInfo | null, id: EntitlementId): boolean {
  return !!info?.entitlements.active[id];
}
