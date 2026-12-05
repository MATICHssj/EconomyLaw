import { addMonthsKey, daysBetween, monthEnd, monthStart, type ISODate, type MonthKey } from './dates';
import { percent } from './money';
import type { Budget, BudgetMethod, BudgetSplit, Category, SplitGroup, SplitKind } from './schemas';

export type BudgetStatus = 'ok' | 'warn' | 'over' | 'empty';

export interface BudgetLineProgress {
  categoryId: string;
  assignedCents: number;
  /** Lo que viene acumulado del mes anterior (solo con "rollover"). */
  carriedCents: number;
  spentCents: number;
  availableCents: number;
  pct: number;
  status: BudgetStatus;
}

export function lineStatus(spent: number, limit: number): BudgetStatus {
  if (limit <= 0) return spent > 0 ? 'over' : 'empty';
  const p = spent / limit;
  if (p >= 1) return 'over';
  if (p >= 0.8) return 'warn';
  return 'ok';
}

/**
 * Progreso de cada línea del presupuesto del mes. Con rollover, lo que sobró
 * (o faltó) el mes anterior se suma a lo disponible de este mes.
 */
export function budgetProgress(
  budget: Budget | undefined,
  spentByCategory: Record<string, number>,
  previous?: { budget: Budget | undefined; spentByCategory: Record<string, number> },
): BudgetLineProgress[] {
  if (!budget) return [];
  return Object.entries(budget.lines)
    .filter(([, line]) => line.assignedCents > 0 || line.rollover)
    .map(([categoryId, line]) => {
      let carried = 0;
      if (line.rollover && previous?.budget) {
        const prevLine = previous.budget.lines[categoryId];
        if (prevLine) carried = prevLine.assignedCents - (previous.spentByCategory[categoryId] ?? 0);
      }
      const spent = spentByCategory[categoryId] ?? 0;
      const limit = line.assignedCents + carried;
      return {
        categoryId,
        assignedCents: line.assignedCents,
        carriedCents: carried,
        spentCents: spent,
        availableCents: limit - spent,
        pct: percent(spent, limit),
        status: lineStatus(spent, limit),
      };
    })
    .sort((a, b) => b.pct - a.pct);
}

// ── Repartir por porcentajes (50/30/20, 70/20/10, el tuyo…) ─────────────────

export interface SplitPreset {
  id: string;
  /** "50/30/20" */
  label: string;
  /** Nombre corto: "La clásica", "Págate primero"… */
  title: string;
  /** Para quién sirve, en una línea. */
  forWho: string;
  groups: Array<Omit<SplitGroup, 'categoryIds'>>;
}

export const SPLIT_PRESETS: SplitPreset[] = [
  {
    id: '50-30-20',
    label: '50/30/20',
    title: 'La clásica',
    forWho: 'Si tus gastos fijos (renta, súper, servicios) caben en la mitad de lo que ganas.',
    groups: [
      { id: 'needs', label: 'Necesidades', pct: 50, kind: 'needs' },
      { id: 'wants', label: 'Gustos', pct: 30, kind: 'wants' },
      { id: 'savings', label: 'Ahorro y deudas', pct: 20, kind: 'savings' },
    ],
  },
  {
    id: '60-20-20',
    label: '60/20/20',
    title: 'Ciudad cara',
    forWho: 'Si la renta, el transporte o la familia se llevan más de la mitad.',
    groups: [
      { id: 'needs', label: 'Necesidades', pct: 60, kind: 'needs' },
      { id: 'wants', label: 'Gustos', pct: 20, kind: 'wants' },
      { id: 'savings', label: 'Ahorro y deudas', pct: 20, kind: 'savings' },
    ],
  },
  {
    id: '70-20-10',
    label: '70/20/10',
    title: 'Vivir, ahorrar y pagar',
    forWho: 'Si no quieres separar necesidades de gustos: 70 % para vivir, 20 % ahorro y 10 % deudas o ayudar.',
    groups: [
      { id: 'live', label: 'Para vivir', pct: 70, kind: 'other' },
      { id: 'savings', label: 'Ahorro', pct: 20, kind: 'savings' },
      { id: 'debts', label: 'Deudas o ayudar', pct: 10, kind: 'debts' },
    ],
  },
  {
    id: '80-20',
    label: '80/20',
    title: 'Págate primero',
    forWho: 'Si no quieres contar cada peso: apartas el 20 % en cuanto te cae y lo demás lo usas libre.',
    groups: [
      { id: 'savings', label: 'Ahorro primero', pct: 20, kind: 'savings' },
      { id: 'free', label: 'Lo demás, libre', pct: 80, kind: 'other' },
    ],
  },
  {
    id: '50-20-30',
    label: '50/20/30',
    title: 'Salir de deudas',
    forWho: 'Si traes tarjetas o préstamos caros: por un tiempo, más dinero a deudas y menos a gustos.',
    groups: [
      { id: 'needs', label: 'Necesidades', pct: 50, kind: 'needs' },
      { id: 'wants', label: 'Gustos', pct: 20, kind: 'wants' },
      { id: 'debts', label: 'Deudas', pct: 30, kind: 'debts' },
    ],
  },
];

export const DEFAULT_SPLIT_PRESET = '50-30-20';

export const SPLIT_KIND_INFO: Record<SplitKind, { label: string; hint: string }> = {
  needs: { label: 'Necesidades', hint: 'Renta, súper, servicios, transporte, escuela, salud.' },
  wants: { label: 'Gustos', hint: 'Salidas, antojos, ropa, suscripciones, viajes.' },
  savings: { label: 'Ahorro', hint: 'Lo que apartas a metas, ahorro o inversión.' },
  debts: { label: 'Deudas', hint: 'Abonos a tarjetas, préstamos y créditos.' },
  other: { label: 'Todo lo demás', hint: 'Cualquier gasto que no caiga en otro grupo.' },
};

export const BUDGET_METHOD_INFO: Record<BudgetMethod, { label: string; short: string; hint: string }> = {
  category: {
    label: 'Topes por categoría',
    short: 'Por categoría',
    hint: 'Pones un máximo a lo que quieras vigilar (comida, salidas…) y te aviso al 80 % y al 100 %.',
  },
  split: {
    label: 'Por porcentajes',
    short: 'Por porcentajes',
    hint: 'Partes tu ingreso en grupos: 50/30/20, 70/20/10, págate primero o los porcentajes que tú quieras.',
  },
  zero: {
    label: 'Base cero (sobres)',
    short: 'Base cero',
    hint: 'Le das un trabajo a cada peso hasta que no quede nada sin asignar. Lo que sobra de un sobre pasa al otro mes.',
  },
};

export function presetGroups(id: string): SplitGroup[] {
  const p = SPLIT_PRESETS.find((x) => x.id === id) ?? SPLIT_PRESETS[0]!;
  return p.groups.map((g) => ({ ...g, categoryIds: [] }));
}

/** Tus grupos (o 50/30/20 si nunca lo cambiaste). */
export function splitGroupsOf(split?: BudgetSplit): SplitGroup[] {
  return split?.groups?.length ? split.groups : presetGroups(DEFAULT_SPLIT_PRESET);
}

/** "50/30/20" o "45/35/20" para el tuyo. */
export function splitLabel(split?: BudgetSplit): string {
  const groups = splitGroupsOf(split);
  const preset = SPLIT_PRESETS.find((p) => p.id === split?.preset);
  if (preset && sameSplit(groups, preset.groups)) return preset.label;
  if (!split) return SPLIT_PRESETS[0]!.label;
  return groups.map((g) => g.pct).join('/');
}

/** Nombre para mostrar: "50/30/20 · La clásica" o "Tu reparto 45/35/20". */
export function splitTitle(split?: BudgetSplit): string {
  const groups = splitGroupsOf(split);
  const preset = SPLIT_PRESETS.find((p) => p.id === (split?.preset ?? DEFAULT_SPLIT_PRESET));
  if (preset && sameSplit(groups, preset.groups)) return `${preset.label} · ${preset.title}`;
  return `Tu reparto ${groups.map((g) => g.pct).join('/')}`;
}

function sameSplit(a: Array<Pick<SplitGroup, 'pct' | 'kind' | 'label'>>, b: typeof a): boolean {
  return (
    a.length === b.length &&
    a.every((g, i) => g.pct === b[i]!.pct && g.kind === b[i]!.kind && g.label === b[i]!.label)
  );
}

/** Revisa que el reparto tenga sentido. Devuelve el problema en palabras o null. */
export function splitProblem(groups: SplitGroup[]): string | null {
  if (!groups.length) return 'Agrega al menos un grupo.';
  if (groups.length > 6) return 'Máximo 6 grupos.';
  if (groups.some((g) => !g.label.trim())) return 'Ponle nombre a cada grupo.';
  const total = groups.reduce((s, g) => s + g.pct, 0);
  if (total !== 100)
    return total < 100
      ? `Te falta repartir ${100 - total} % (debe sumar 100 %).`
      : `Te pasaste por ${total - 100} % (debe sumar 100 %).`;
  return null;
}

/** Cuánto le toca a cada grupo con un ingreso dado (para ejemplos y para "reparte tu quincena"). */
export function splitAmounts(
  groups: SplitGroup[],
  incomeCents: number,
): Array<{ id: string; label: string; pct: number; cents: number }> {
  let used = 0;
  return groups.map((g, i) => {
    const cents =
      i === groups.length - 1 ? incomeCents - used : Math.round((incomeCents * g.pct) / 100);
    used += cents;
    return { id: g.id, label: g.label, pct: g.pct, cents };
  });
}

const FALLBACK: Record<SplitKind, SplitKind[]> = {
  needs: ['needs', 'other', 'wants'],
  wants: ['wants', 'other', 'needs'],
  savings: ['savings', 'debts', 'other'],
  debts: ['debts', 'savings', 'other'],
  other: ['other', 'wants', 'needs'],
};

/** En qué grupo cae una categoría: primero las que tú asignaste, luego por su tipo. */
export function splitGroupFor(
  groups: SplitGroup[],
  categoryId: string,
  kind: SplitKind,
): SplitGroup | undefined {
  const mine = groups.find((g) => g.categoryIds.includes(categoryId));
  if (mine) return mine;
  for (const k of FALLBACK[kind]) {
    const g = groups.find((x) => x.kind === k);
    if (g) return g;
  }
  return groups.find((g) => g.kind !== 'savings' && g.kind !== 'debts') ?? groups[0];
}

export interface SplitGroupProgress {
  id: string;
  label: string;
  kind: SplitKind;
  targetPct: number;
  targetCents: number;
  actualCents: number;
  actualPct: number;
  /** Lo que te queda (o te falta apartar, en ahorro y deudas). */
  leftCents: number;
  status: BudgetStatus;
}

export interface SplitResult {
  incomeCents: number;
  groups: SplitGroupProgress[];
}

/**
 * Cómo vas con tu reparto este mes. En ahorro y deudas lo "malo" es quedarse
 * corto; en los demás grupos, pasarse.
 */
export function splitBudget(
  incomeCents: number,
  spentByCategory: Record<string, number>,
  categories: Category[],
  groups: SplitGroup[],
  extra: { savedCents?: number; debtPaidCents?: number } = {},
): SplitResult {
  const byId = new Map(categories.map((c) => [c.id, c]));
  // Las subcategorías sin tipo toman el de su categoría principal.
  const kindOf = (id: string) => {
    const c = byId.get(id);
    if (c && c.group === 'none' && c.parentId) return byId.get(c.parentId)?.group;
    return c?.group;
  };
  const totals = new Map<string, number>(groups.map((g) => [g.id, 0]));
  const add = (g: SplitGroup | undefined, cents: number) => {
    if (g && cents) totals.set(g.id, (totals.get(g.id) ?? 0) + cents);
  };
  for (const [catId, amount] of Object.entries(spentByCategory)) {
    const k = kindOf(catId);
    // Un ajuste de saldo no es gasto real.
    if (k === 'income' || catId === 'adjustment') continue;
    const kind: SplitKind = k === 'needs' || k === 'wants' || k === 'savings' ? k : 'wants';
    add(splitGroupFor(groups, catId, kind), amount);
  }
  add(splitGroupFor(groups, '__saved', 'savings'), extra.savedCents ?? 0);
  add(splitGroupFor(groups, '__debts', 'debts'), extra.debtPaidCents ?? 0);
  return {
    incomeCents,
    groups: groups.map((g) => {
      const targetCents = Math.round((incomeCents * g.pct) / 100);
      const actual = totals.get(g.id) ?? 0;
      const keep = g.kind === 'savings' || g.kind === 'debts';
      return {
        id: g.id,
        label: g.label,
        kind: g.kind,
        targetPct: g.pct,
        targetCents,
        actualCents: actual,
        actualPct: percent(actual, incomeCents),
        leftCents: targetCents - actual,
        status: keep
          ? actual >= targetCents
            ? 'ok'
            : actual >= targetCents * 0.5
              ? 'warn'
              : 'over'
          : lineStatus(actual, targetCents),
      };
    }),
  };
}

export interface FiftyThirtyTwenty {
  incomeCents: number;
  groups: Array<{
    group: 'needs' | 'wants' | 'savings';
    label: string;
    targetPct: number;
    targetCents: number;
    actualCents: number;
    actualPct: number;
    status: BudgetStatus;
  }>;
}

/**
 * Método 50/30/20: 50 % necesidades, 30 % gustos, 20 % ahorro/deudas.
 * "Ahorro" incluye categorías de grupo savings (ahorro, inversiones, abonos extra).
 */
export function fiftyThirtyTwenty(
  incomeCents: number,
  spentByCategory: Record<string, number>,
  categories: Category[],
  savedCents = 0,
): FiftyThirtyTwenty {
  const r = splitBudget(incomeCents, spentByCategory, categories, presetGroups('50-30-20'), {
    savedCents,
  });
  return {
    incomeCents,
    groups: r.groups.map((g) => ({
      group: g.kind as 'needs' | 'wants' | 'savings',
      label: g.label,
      targetPct: g.targetPct,
      targetCents: g.targetCents,
      actualCents: g.actualCents,
      actualPct: g.actualPct,
      status: g.status,
    })),
  };
}

export interface ZeroBasedState {
  /** Ingresos del mes + lo que sobró sin asignar del mes anterior. */
  availableToAssignCents: number;
  assignedCents: number;
  /** "Dinero por asignar" (estilo YNAB). Negativo = asignaste de más. */
  toAssignCents: number;
}

/** Presupuesto base cero: dale un trabajo a cada peso. */
export function zeroBasedState(
  budget: Budget | undefined,
  incomeThisMonthCents: number,
  carryOverCents = 0,
): ZeroBasedState {
  const assigned = budget ? Object.values(budget.lines).reduce((s, l) => s + l.assignedCents, 0) : 0;
  const available = incomeThisMonthCents + carryOverCents;
  return { availableToAssignCents: available, assignedCents: assigned, toAssignCents: available - assigned };
}

/** Copia las líneas de un presupuesto a otro mes (botón "Copiar mes anterior"). */
export function copyBudget(from: Budget, toKey: MonthKey): Budget {
  return { ...from, id: toKey, lines: structuredClone(from.lines) };
}

/** Sugiere un presupuesto a partir del promedio de gasto de los últimos meses (redondeado a $50). */
export function suggestBudgetLines(
  spentByMonth: Array<Record<string, number>>,
): Record<string, { assignedCents: number; rollover: boolean }> {
  const totals: Record<string, number> = {};
  for (const m of spentByMonth) for (const [k, v] of Object.entries(m)) totals[k] = (totals[k] ?? 0) + v;
  const n = Math.max(1, spentByMonth.length);
  const out: Record<string, { assignedCents: number; rollover: boolean }> = {};
  for (const [k, v] of Object.entries(totals)) {
    if (k === 'review' || k === 'adjustment') continue;
    const avg = v / n;
    const rounded = Math.ceil(avg / 5000) * 5000;
    if (rounded > 0) out[k] = { assignedCents: rounded, rollover: false };
  }
  return out;
}

/** Días que faltan para terminar el mes (incluye hoy). */
export function daysLeftInMonth(today: ISODate): number {
  return daysBetween(today, monthEnd(today.slice(0, 7))) + 1;
}

export function previousMonthKey(key: MonthKey): MonthKey {
  return addMonthsKey(key, -1);
}

export function monthRange(key: MonthKey): { from: ISODate; to: ISODate } {
  return { from: monthStart(key), to: monthEnd(key) };
}
