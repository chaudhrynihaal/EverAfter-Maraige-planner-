import { useAppData } from '../AppDataContext';
import { BudgetCategory, Transaction } from '../types';
import { generateId } from '../../utils/id';

export function useBudget() {
  const { data, update } = useAppData();
  const { budgetCategories, transactions, totalBudget } = data;

  const setTotalBudget = (amount: number) => update((prev) => ({ ...prev, totalBudget: amount }));

  const addCategory = (name: string, allocated: number) => {
    const category: BudgetCategory = { id: generateId(), name, allocated };
    update((prev) => ({ ...prev, budgetCategories: [...prev.budgetCategories, category] }));
    return category;
  };

  const updateCategory = (id: string, patch: Partial<BudgetCategory>) => {
    update((prev) => ({
      ...prev,
      budgetCategories: prev.budgetCategories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  };

  // Reassigns any transactions still pointing at the deleted category to a
  // fallback (preferring one named "Misc") instead of orphaning them —
  // orphaned transactions would keep counting toward totalSpent while
  // silently vanishing from every per-category breakdown. Refuses to
  // delete the last remaining category (nowhere to reassign to) and
  // returns whether the delete actually happened, so the UI can tell the
  // user why nothing changed.
  const deleteCategory = (id: string): boolean => {
    const fallback =
      budgetCategories.find((c) => c.id !== id && c.name.trim().toLowerCase() === 'misc') ??
      budgetCategories.find((c) => c.id !== id);
    if (!fallback) return false;
    update((prev) => ({
      ...prev,
      budgetCategories: prev.budgetCategories.filter((c) => c.id !== id),
      transactions: prev.transactions.map((t) => (t.categoryId === id ? { ...t, categoryId: fallback.id } : t)),
    }));
    return true;
  };

  const addTransaction = (input: Omit<Transaction, 'id' | 'createdAt'>) => {
    const tx: Transaction = { ...input, id: generateId(), createdAt: new Date().toISOString() };
    update((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
    return tx;
  };

  const updateTransaction = (id: string, patch: Partial<Transaction>) => {
    update((prev) => ({ ...prev, transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  };

  const deleteTransaction = (id: string) => {
    update((prev) => ({ ...prev, transactions: prev.transactions.filter((t) => t.id !== id) }));
  };

  const markReimbursed = (id: string) => updateTransaction(id, { reimbursementStatus: 'Paid' });

  const totalSpent = transactions.reduce((sum, t) => sum + t.amount, 0);
  const remaining = totalBudget - totalSpent;

  const spendByCategory = budgetCategories.map((cat) => ({
    category: cat,
    spent: transactions.filter((t) => t.categoryId === cat.id).reduce((sum, t) => sum + t.amount, 0),
  }));

  const pendingReimbursements = transactions.filter((t) => t.isReimbursable && t.reimbursementStatus === 'Pending');

  // Group by a trimmed/case-insensitive key so "Mom", "mom", and "Mom "
  // (e.g. from a hand-edited or older backup import) roll up into one
  // total instead of splitting into separate people, while still
  // displaying a readable label (whichever casing was seen first).
  const owedTotals = new Map<string, { label: string; amount: number }>();
  for (const t of pendingReimbursements) {
    const label = t.paidBy.trim();
    const key = label.toLowerCase();
    const existing = owedTotals.get(key);
    if (existing) {
      existing.amount += t.amount;
    } else {
      owedTotals.set(key, { label, amount: t.amount });
    }
  }
  const owedByPayer: Record<string, number> = Object.fromEntries(
    [...owedTotals.values()].map((v) => [v.label, v.amount])
  );

  return {
    budgetCategories,
    transactions,
    totalBudget,
    setTotalBudget,
    addCategory,
    updateCategory,
    deleteCategory,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    markReimbursed,
    totalSpent,
    remaining,
    spendByCategory,
    pendingReimbursements,
    owedByPayer,
  };
}
