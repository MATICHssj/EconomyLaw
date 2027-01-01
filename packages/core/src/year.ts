import { isSpending, monthlyTotals, spendingAmount, summarizePeriod, topEntries } from './balances';
import type { InstallmentPlan, Transaction } from './schemas';

export interface YearReview {
  year: number;
  incomeCents: number;
  spentCents: number;
  savedCents: number;
  /** Los 12 meses, aunque no tengan nada. */
  months: Array<{ key: string; incomeCents: number; spentCents: number }>;
  /** Promedio de gasto de los meses con gasto. */
  averageSpentCents: number;
  highest: { key: string; spentCents: number } | null;
  lowest: { key: string; spentCents: number } | null;
  top: Array<{ categoryId: string; cents: number; share: number }>;
  biggest: Transaction[];
  /** Diferencia de gasto contra el año anterior, si hay datos de ese año. */
  spentChangeCents: number | null;
}

/** Años con movimientos, del más nuevo al más viejo. */
export function yearsWithData(transactions: Transaction[], today: string): number[] {
  const limit = Number(today.slice(0, 4));
  return [...new Set(transactions.map((t) => Number(t.date.slice(0, 4))))].filter((y) => y <= limit).sort((a, b) => b - a);
}

/** Tu año en números. Hasta `today`: lo que aún no pasa no cuenta. */
export function yearReview(transactions: Transaction[], plans: InstallmentPlan[], year: number, today: string): YearReview {
  const from = `${year}-01-01`;
  const end = `${year}-12-31`;
  const to = end < today ? end : today;
  const period = summarizePeriod(transactions, plans, from, to);
  const totals = monthlyTotals(transactions, plans);
  const thisMonth = today.slice(0, 7);
  const months = Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    if (key > thisMonth) return { key, incomeCents: 0, spentCents: 0 };
    if (key === thisMonth) {
      const s = summarizePeriod(transactions, plans, `${key}-01`, to);
      return { key, incomeCents: s.incomeCents, spentCents: s.spentCents };
    }
    return { key, incomeCents: totals[key]?.income ?? 0, spentCents: totals[key]?.spent ?? 0 };
  });
  const active = months.filter((m) => m.spentCents > 0).sort((a, b) => b.spentCents - a.spentCents);
  // Se compara contra las mismas fechas del año pasado.
  const before = summarizePeriod(transactions, plans, `${year - 1}-01-01`, `${year - 1}${to.slice(4)}`);
  const beforeHasData = transactions.some((t) => t.date.startsWith(`${year - 1}-`) && isSpending(t));
  return {
    year,
    incomeCents: period.incomeCents,
    spentCents: period.spentCents,
    savedCents: period.incomeCents - period.spentCents,
    months,
    averageSpentCents: active.length ? Math.round(active.reduce((s, m) => s + m.spentCents, 0) / active.length) : 0,
    highest: active[0] ?? null,
    lowest: active.length > 1 ? active[active.length - 1]! : null,
    top: topEntries(period.byCategory, 6).map(([categoryId, cents]) => ({
      categoryId,
      cents,
      share: period.spentCents > 0 ? cents / period.spentCents : 0,
    })),
    biggest: transactions
      .filter((t) => isSpending(t) && t.date >= from && t.date <= to)
      .sort((a, b) => spendingAmount(b) - spendingAmount(a))
      .slice(0, 5),
    spentChangeCents: beforeHasData ? period.spentCents - before.spentCents : null,
  };
}

export interface MonthGrid {
  year: number;
  months: string[];
  /** Un renglón por categoría con gasto en el año, de mayor a menor. */
  rows: Array<{ categoryId: string; cents: number[]; totalCents: number }>;
  incomeCents: number[];
  spentCents: number[];
  leftCents: number[];
  totals: { incomeCents: number; spentCents: number; leftCents: number };
}

/** Tu año como hoja de cálculo: categorías por mes. Hasta `today`, igual que `yearReview`. */
export function monthGrid(transactions: Transaction[], plans: InstallmentPlan[], year: number, today: string): MonthGrid {
  const months = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
  const periods = months.map((key) => {
    const end = `${key}-31`;
    return summarizePeriod(transactions, plans, `${key}-01`, end < today ? end : today);
  });
  const ids = new Set(periods.flatMap((p) => Object.keys(p.byCategory)));
  const sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
  const rows = [...ids]
    .map((categoryId) => {
      const cents = periods.map((p) => p.byCategory[categoryId] ?? 0);
      return { categoryId, cents, totalCents: sum(cents) };
    })
    .filter((r) => r.totalCents !== 0)
    .sort((a, b) => b.totalCents - a.totalCents);
  const incomeCents = periods.map((p) => p.incomeCents);
  const spentCents = periods.map((p) => p.spentCents);
  return {
    year,
    months,
    rows,
    incomeCents,
    spentCents,
    leftCents: incomeCents.map((v, i) => v - spentCents[i]!),
    totals: { incomeCents: sum(incomeCents), spentCents: sum(spentCents), leftCents: sum(incomeCents) - sum(spentCents) },
  };
}

export interface MonthDiff {
  rows: Array<{ categoryId: string; a: number; b: number; diff: number }>;
  a: { incomeCents: number; spentCents: number };
  b: { incomeCents: number; spentCents: number };
  /** Hasta qué día se comparan los dos meses; null = completos. */
  untilDay: number | null;
}

/**
 * Qué cambió entre dos meses, de lo que más se movió a lo que menos. Si uno es
 * el mes en curso, los dos se cortan en el mismo día para que la comparación sea pareja.
 */
export function compareMonths(transactions: Transaction[], plans: InstallmentPlan[], a: string, b: string, today: string): MonthDiff {
  const untilDay = [a, b].includes(today.slice(0, 7)) ? Number(today.slice(8, 10)) : null;
  const day = String(untilDay ?? 31).padStart(2, '0');
  const pa = summarizePeriod(transactions, plans, `${a}-01`, `${a}-${day}`);
  const pb = summarizePeriod(transactions, plans, `${b}-01`, `${b}-${day}`);
  const ids = new Set([...Object.keys(pa.byCategory), ...Object.keys(pb.byCategory)]);
  const rows = [...ids]
    .map((categoryId) => {
      const x = pa.byCategory[categoryId] ?? 0;
      const y = pb.byCategory[categoryId] ?? 0;
      return { categoryId, a: x, b: y, diff: y - x };
    })
    .sort((x, y) => Math.abs(y.diff) - Math.abs(x.diff) || y.b - x.b);
  const pick = (p: typeof pa) => ({ incomeCents: p.incomeCents, spentCents: p.spentCents });
  return { rows, a: pick(pa), b: pick(pb), untilDay };
}
