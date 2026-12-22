import { useCallback, useEffect, useState } from 'react';
import Purchases, { CustomerInfo } from 'react-native-purchases';
import { purchasesConfigured, hasEntitlement, getCustomerInfo, EntitlementId } from '../../services/purchases';

// Live entitlement state for the 6 upgrade sheets — refreshes on mount and
// whenever RevenueCat pushes an update (a purchase completing, a renewal,
// a restore).
export function useEntitlements() {
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);

  useEffect(() => {
    if (!purchasesConfigured) return;
    let cancelled = false;
    getCustomerInfo().then((info) => {
      if (!cancelled) setCustomerInfo(info);
    });
    const listener = (info: CustomerInfo) => setCustomerInfo(info);
    Purchases.addCustomerInfoUpdateListener(listener);
    return () => {
      cancelled = true;
      Purchases.removeCustomerInfoUpdateListener(listener);
    };
  }, []);

  const has = useCallback((id: EntitlementId) => hasEntitlement(customerInfo, id), [customerInfo]);

  return { customerInfo, has, refresh: () => getCustomerInfo().then(setCustomerInfo) };
}
