import { isIncome, spendingItems } from './balances';
import type { ISODate } from './dates';
import type { Category, InstallmentPlan, Transaction } from './schemas';

/**
 * Resumen de tus finanzas en un periodo, fácil de leer y listo para Excel:
 * lo que te entró, lo que utilizaste, en qué, de dónde, por mes y lo más grande.
 * Los MSI cuentan por mensualidad (lo que de verdad pagas cada mes).
 */
export type ReportScope = 'all' | 'expenses' | 'income';

export interface ReportLine {
  id: string;
  name: string;
  cents: number;
  pct: number;
  count: number;
}

export interface Report {
  from: ISODate;
  to: ISODate;
  scope: ReportScope;
  incomeCents: number;
  spentCents: number;
  balanceCents: number;
  /** Qué parte de lo que te entró te quedó (puede ser negativa). */
  savedPct: number | null;
  days: number;
  avgDailySpentCents: number;
  spendingByCategory: ReportLine[];
  incomeByCategory: ReportLine[];
  byMonth: Array<{ month: string; incomeCents: number; spentCents: number; balanceCents: number }>;
  topMerchants: ReportLine[];
  largestExpenses: Array<{ date: ISODate; description: string; categoryName: string; cents: number }>;
  /** Movimientos del periodo (según lo que elegiste incluir), del más viejo al más nuevo. */
  transactions: Transaction[];
}

const daysBetweenInclusive = (from: ISODate, to: ISODate) =>
  Math.max(1, Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000) + 1);

function lines(map: Map<string, { cents: number; count: number }>, total: number, name: (id: string) => string): ReportLine[] {
  return [...map.entries()]
    .map(([id, v]) => ({ id, name: name(id), cents: v.cents, count: v.count, pct: total ? Math.round((v.cents / total) * 1000) / 10 : 0 }))
    .sort((a, b) => b.cents - a.cents);
}

export function buildReport(p: {
  transactions: Transaction[];
  plans?: InstallmentPlan[];
  categories: Pick<Category, 'id' | 'name' | 'parentId'>[];
  from: ISODate;
  to: ISODate;
  scope: ReportScope;
}): Report {
  const catName = new Map(p.categories.map((c) => [c.id, c.name]));
  const name = (id: string) => catName.get(id) ?? (id === 'other' ? 'Otros' : id === 'other_income' ? 'Otros ingresos' : 'Sin categoría');
  const inRange = (d: ISODate) => d >= p.from && d <= p.to;

  const spending = p.scope === 'income' ? [] : spendingItems(p.transactions, p.plans ?? [], { from: p.from, to: p.to });
  const income = p.scope === 'expenses' ? [] : p.transactions.filter((t) => isIncome(t) && inRange(t.date));

  const spentCents = spending.reduce((s, i) => s + i.amountCents, 0);
  const incomeCents = income.reduce((s, t) => s + t.amountMxnCents, 0);

  const byCat = new Map<string, { cents: number; count: number }>();
  const byMerchant = new Map<string, { cents: number; count: number }>();
  for (const it of spending) {
    const c = byCat.get(it.categoryId) ?? { cents: 0, count: 0 };
    c.cents += it.amountCents;
    c.count += 1;
    byCat.set(it.categoryId, c);
    const m = (it.tx.merchant || it.tx.description || '').trim();
    if (m) {
      const key = m.toLowerCase();
      const v = byMerchant.get(key) ?? { cents: 0, count: 0 };
      v.cents += it.amountCents;
      v.count += 1;
      byMerchant.set(key, v);
    }
  }
  const merchantName = new Map<string, string>();
  for (const it of spending) {
    const m = (it.tx.merchant || it.tx.description || '').trim();
    if (m && !merchantName.has(m.toLowerCase())) merchantName.set(m.toLowerCase(), m);
  }
  const incCat = new Map<string, { cents: number; count: number }>();
  for (const t of income) {
    const id = t.categoryId ?? 'other_income';
    const c = incCat.get(id) ?? { cents: 0, count: 0 };
    c.cents += t.amountMxnCents;
    c.count += 1;
    incCat.set(id, c);
  }

  const months = new Map<string, { incomeCents: number; spentCents: number }>();
  const month = (d: ISODate) => {
    const k = d.slice(0, 7);
    if (!months.has(k)) months.set(k, { incomeCents: 0, spentCents: 0 });
    return months.get(k)!;
  };
  for (const it of spending) month(it.date).spentCents += it.amountCents;
  for (const t of income) month(t.date).incomeCents += t.amountMxnCents;

  const days = daysBetweenInclusive(p.from, p.to);
  const txs = p.transactions
    .filter((t) => inRange(t.date))
    .filter((t) =>
      p.scope === 'all' ? true : p.scope === 'income' ? t.kind === 'income' : t.kind === 'expense',
    )
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));

  return {
    from: p.from,
    to: p.to,
    scope: p.scope,
    incomeCents,
    spentCents,
    balanceCents: incomeCents - spentCents,
    savedPct: incomeCents && p.scope === 'all' ? Math.round(((incomeCents - spentCents) / incomeCents) * 100) : null,
    days,
    avgDailySpentCents: Math.round(spentCents / days),
    spendingByCategory: lines(byCat, spentCents, name),
    incomeByCategory: lines(incCat, incomeCents, name),
    byMonth: [...months.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([m, v]) => ({ month: m, ...v, balanceCents: v.incomeCents - v.spentCents })),
    topMerchants: lines(byMerchant, spentCents, (k) => merchantName.get(k) ?? k).slice(0, 10),
    largestExpenses: [...spending]
      .sort((a, b) => b.amountCents - a.amountCents)
      .slice(0, 10)
      .map((it) => ({ date: it.date, description: it.tx.description, categoryName: name(it.categoryId), cents: it.amountCents })),
    transactions: txs,
  };
}
