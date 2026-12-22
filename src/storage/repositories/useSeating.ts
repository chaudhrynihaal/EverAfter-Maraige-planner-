import { useAppData } from '../AppDataContext';
import { SeatingTable, SeatingElementKind, SeatingShape, SeatingLayout } from '../types';
import { createDefaultSeatingPlan } from '../defaults';
import { generateId } from '../../utils/id';

export interface SeatingConflict {
  tableId: string;
  guestAId: string;
  guestAName: string;
  guestBId: string;
  guestBName: string;
}

const DEFAULT_SIZE: Record<string, { width: number; height: number }> = {
  'table-round': { width: 100, height: 100 },
  'table-square': { width: 90, height: 90 },
  'table-rectangle': { width: 150, height: 80 },
  'sofa-rectangle': { width: 140, height: 55 },
  'stage-rectangle': { width: 260, height: 110 },
};

const DEFAULT_CAPACITY: Record<string, number> = {
  'table-round': 8,
  'table-square': 4,
  'table-rectangle': 8,
  'sofa-rectangle': 3,
  'stage-rectangle': 0,
};

export function useSeating() {
  const { data, update } = useAppData();
  const { guests } = data;
  const plans = data.seatingPlans;
  const activePlanId = data.activeSeatingPlanId ?? plans[0]?.id ?? null;
  const activePlan = plans.find((p) => p.id === activePlanId) ?? plans[0];

  const hallWidth = activePlan?.hallWidth ?? 900;
  const hallHeight = activePlan?.hallHeight ?? 1200;
  const tables = activePlan?.tables ?? [];

  const updateActivePlan = (fn: (plan: SeatingLayout) => SeatingLayout) => {
    update((prev) => ({
      ...prev,
      seatingPlans: prev.seatingPlans.map((p) => (p.id === activePlanId ? fn(p) : p)),
    }));
  };

  const addPlan = (name: string) => {
    const plan = createDefaultSeatingPlan(name);
    update((prev) => ({
      ...prev,
      seatingPlans: [...prev.seatingPlans, plan],
      activeSeatingPlanId: plan.id,
    }));
    return plan;
  };

  const renamePlan = (planId: string, name: string) => {
    update((prev) => ({
      ...prev,
      seatingPlans: prev.seatingPlans.map((p) => (p.id === planId ? { ...p, name } : p)),
    }));
  };

  const deletePlan = (planId: string) => {
    update((prev) => {
      if (prev.seatingPlans.length <= 1) return prev; // always keep at least one plan
      const remainingIds = new Set(prev.seatingPlans.filter((p) => p.id !== planId).map((p) => p.id));
      const deletedTableIds = new Set(prev.seatingPlans.find((p) => p.id === planId)?.tables.map((t) => t.id) ?? []);
      const seatingPlans = prev.seatingPlans.filter((p) => p.id !== planId);
      const activeSeatingPlanId = prev.activeSeatingPlanId === planId ? seatingPlans[0].id : prev.activeSeatingPlanId;
      return {
        ...prev,
        seatingPlans,
        activeSeatingPlanId: remainingIds.has(activeSeatingPlanId ?? '') ? activeSeatingPlanId : seatingPlans[0].id,
        guests: prev.guests.map((g) => (g.tableId && deletedTableIds.has(g.tableId) ? { ...g, tableId: null } : g)),
      };
    });
  };

  const setActivePlan = (planId: string) => {
    update((prev) => ({ ...prev, activeSeatingPlanId: planId }));
  };

  const addElement = (kind: SeatingElementKind, shape: SeatingShape, label: string) => {
    const key = `${kind}-${shape}`;
    const size = DEFAULT_SIZE[key] ?? DEFAULT_SIZE['table-round'];
    const table: SeatingTable = {
      id: generateId(),
      kind,
      shape,
      x: hallWidth / 2 - size.width / 2 + (Math.random() * 80 - 40),
      y: kind === 'stage' ? 24 : hallHeight / 2 - size.height / 2 + (Math.random() * 80 - 40),
      width: size.width,
      height: size.height,
      rotation: 0,
      label,
      capacity: DEFAULT_CAPACITY[key] ?? 8,
    };
    updateActivePlan((plan) => ({ ...plan, tables: [...plan.tables, table] }));
    return table;
  };

  const updateTable = (id: string, patch: Partial<SeatingTable>) => {
    updateActivePlan((plan) => ({ ...plan, tables: plan.tables.map((t) => (t.id === id ? { ...t, ...patch } : t)) }));
  };

  const duplicateTable = (id: string) => {
    const source = tables.find((t) => t.id === id);
    if (!source) return;
    const copy: SeatingTable = { ...source, id: generateId(), x: source.x + 24, y: source.y + 24, label: `${source.label} copy` };
    updateActivePlan((plan) => ({ ...plan, tables: [...plan.tables, copy] }));
    return copy;
  };

  const deleteTable = (id: string) => {
    update((prev) => ({
      ...prev,
      seatingPlans: prev.seatingPlans.map((p) =>
        p.id === activePlanId ? { ...p, tables: p.tables.filter((t) => t.id !== id) } : p
      ),
      guests: prev.guests.map((g) => (g.tableId === id ? { ...g, tableId: null } : g)),
    }));
  };

  const setHallSize = (width: number, height: number) => {
    updateActivePlan((plan) => ({ ...plan, hallWidth: width, hallHeight: height }));
  };

  const assignGuestToTable = (guestId: string, tableId: string | null) => {
    update((prev) => ({ ...prev, guests: prev.guests.map((g) => (g.id === guestId ? { ...g, tableId } : g)) }));
  };

  // Section 10.2: scan every table (in the active plan) for guests who
  // appear on each other's "do not seat with" list.
  const findConflicts = (): SeatingConflict[] => {
    const conflicts: SeatingConflict[] = [];
    for (const table of tables) {
      const seated = guests.filter((g) => g.tableId === table.id);
      for (let i = 0; i < seated.length; i++) {
        for (let j = i + 1; j < seated.length; j++) {
          const a = seated[i];
          const b = seated[j];
          if (a.doNotSeatWith.includes(b.id) || b.doNotSeatWith.includes(a.id)) {
            conflicts.push({ tableId: table.id, guestAId: a.id, guestAName: a.fullName, guestBId: b.id, guestBName: b.fullName });
          }
        }
      }
    }
    return conflicts;
  };

  return {
    plans,
    activePlanId,
    addPlan,
    renamePlan,
    deletePlan,
    setActivePlan,
    tables,
    hallWidth,
    hallHeight,
    addElement,
    updateTable,
    duplicateTable,
    deleteTable,
    setHallSize,
    assignGuestToTable,
    findConflicts,
  };
}
