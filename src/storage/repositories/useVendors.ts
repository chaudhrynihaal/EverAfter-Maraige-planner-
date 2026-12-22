import { useAppData } from '../AppDataContext';
import { Vendor, VendorQuote, VendorPayment, VendorCategory, Transaction, BudgetCategory } from '../types';
import { generateId } from '../../utils/id';
import { resolveBudgetCategoryId } from '../vendorBudgetLink';

export function useVendors() {
  const { data, update } = useAppData();
  const vendors = data.vendors;

  const addVendor = (input: Pick<Vendor, 'name' | 'categories' | 'email' | 'phone' | 'address'>) => {
    const vendor: Vendor = {
      ...input,
      id: generateId(),
      booked: false,
      quotes: [],
      contractUri: null,
      cancellationPolicy: '',
      payments: [],
      review: null,
      createdAt: new Date().toISOString(),
    };
    update((prev) => ({ ...prev, vendors: [...prev.vendors, vendor] }));
    return vendor;
  };

  const updateVendor = (id: string, patch: Partial<Vendor>) => {
    update((prev) => ({ ...prev, vendors: prev.vendors.map((v) => (v.id === id ? { ...v, ...patch } : v)) }));
  };

  const deleteVendor = (id: string) => {
    update((prev) => {
      const vendor = prev.vendors.find((v) => v.id === id);
      const paidPaymentIds = new Set(vendor?.payments.filter((p) => p.paid).map((p) => p.id));
      return {
        ...prev,
        vendors: prev.vendors.filter((v) => v.id !== id),
        transactions: prev.transactions.filter((t) => !paidPaymentIds.has(t.id)),
      };
    });
  };

  const addQuote = (vendorId: string, quote: Omit<VendorQuote, 'id'>) => {
    const newQuote: VendorQuote = { ...quote, id: generateId() };
    update((prev) => ({
      ...prev,
      vendors: prev.vendors.map((v) => (v.id === vendorId ? { ...v, quotes: [...v.quotes, newQuote] } : v)),
    }));
  };

  // Shared by addPayment (when a payment is created already-paid, e.g. an
  // advance handed over on the spot) and togglePayment (when an existing
  // scheduled payment is marked paid afterward) — either way, "paid" always
  // means "log it to Budget," so both paths funnel through here rather than
  // duplicating the category-resolution/transaction-shape logic.
  const logPaymentToBudget = (
    vendor: Vendor,
    payment: VendorPayment,
    transactions: Transaction[],
    budgetCategories: BudgetCategory[]
  ): { transactions: Transaction[]; budgetCategories: BudgetCategory[] } => {
    let categoryId = resolveBudgetCategoryId(vendor, budgetCategories);
    if (!categoryId) {
      // No budget categories exist at all (e.g. right after a data reset,
      // or an install that skipped seeding) — create a fallback Misc
      // category on the fly rather than silently failing to log this
      // payment to Budget while still marking it paid on the vendor side.
      const misc: BudgetCategory = { id: generateId(), name: 'Misc', allocated: 0 };
      budgetCategories = [...budgetCategories, misc];
      categoryId = misc.id;
    }
    if (transactions.some((t) => t.id === payment.id)) return { transactions, budgetCategories };
    const tx: Transaction = {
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
    };
    return { transactions: [tx, ...transactions], budgetCategories };
  };

  // Payments created already-paid (an advance handed over on the spot, not
  // something to remember to pay later) log to Budget immediately — the
  // same "paid means it's in Budget" rule togglePayment enforces, just
  // applied at creation instead of waiting for a later toggle.
  const addPayment = (vendorId: string, payment: Omit<VendorPayment, 'id'>) => {
    const newPayment: VendorPayment = { ...payment, id: generateId() };
    update((prev) => {
      const vendor = prev.vendors.find((v) => v.id === vendorId);
      if (!vendor) return prev;
      const vendors = prev.vendors.map((v) => (v.id === vendorId ? { ...v, payments: [...v.payments, newPayment] } : v));
      if (!newPayment.paid) return { ...prev, vendors };
      const { transactions, budgetCategories } = logPaymentToBudget(vendor, newPayment, prev.transactions, prev.budgetCategories);
      return { ...prev, vendors, transactions, budgetCategories };
    });
    return newPayment;
  };

  // Marking a payment "Paid" logs it as an actual Budget transaction (so
  // Total Spent / category breakdown reflect it); un-marking it removes
  // that transaction again. The transaction's id is deliberately set equal
  // to the payment's id — that makes this idempotent (no duplicates on
  // repeated toggling) without needing a separate link field.
  const togglePayment = (vendorId: string, paymentId: string) => {
    update((prev) => {
      const vendor = prev.vendors.find((v) => v.id === vendorId);
      const payment = vendor?.payments.find((p) => p.id === paymentId);
      if (!vendor || !payment) return prev;
      const nowPaid = !payment.paid;

      const vendors = prev.vendors.map((v) =>
        v.id === vendorId
          ? { ...v, payments: v.payments.map((p) => (p.id === paymentId ? { ...p, paid: nowPaid } : p)) }
          : v
      );

      let transactions = prev.transactions;
      let budgetCategories = prev.budgetCategories;
      if (nowPaid) {
        ({ transactions, budgetCategories } = logPaymentToBudget(vendor, { ...payment, paid: true }, transactions, budgetCategories));
      } else {
        transactions = transactions.filter((t) => t.id !== paymentId);
      }

      return { ...prev, vendors, transactions, budgetCategories };
    });
  };

  const setReview = (vendorId: string, rating: number, text: string) => {
    updateVendor(vendorId, { review: { rating, text } });
  };

  const quotesByCategory = (category: VendorCategory) =>
    vendors.filter((v) => v.categories.includes(category) && v.quotes.length > 0);

  const upcomingPayments = vendors
    .flatMap((v) => v.payments.map((p) => ({ ...p, vendorName: v.name, vendorId: v.id })))
    .filter((p) => !p.paid)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return { vendors, addVendor, updateVendor, deleteVendor, addQuote, addPayment, togglePayment, setReview, quotesByCategory, upcomingPayments };
}
