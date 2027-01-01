import { expect, it } from 'vitest';
import { compareMonths, monthGrid, yearReview, type InstallmentPlan, type Transaction } from './index';

const tx = (p: Partial<Transaction>) =>
  ({ id: p.date! + p.categoryId, kind: 'expense', amountCents: 0, currency: 'MXN', description: 'x', tags: [], ...p, amountMxnCents: p.amountCents }) as Transaction;

it('mes a mes: categorías por mes, MSI repartido y nada del futuro', () => {
  const txs = [
    tx({ date: '2026-01-10', kind: 'income', categoryId: 'salary', amountCents: 100_00 }),
    tx({ date: '2026-01-31', categoryId: 'food', amountCents: 30_00 }),
    tx({ date: '2026-02-05', categoryId: 'food', amountCents: 20_00 }),
    tx({ date: '2026-01-05', categoryId: 'home', amountCents: 300_00, installmentPlanId: 'p' }),
    tx({ date: '2026-03-20', categoryId: 'food', amountCents: 999_00 }),
    tx({ date: '2025-12-31', categoryId: 'food', amountCents: 5_00 }),
  ];
  const plans = [{ id: 'p', months: 3 }] as InstallmentPlan[];
  const g = monthGrid(txs, plans, 2026, '2026-03-10');
  expect(g.rows.map((r) => [r.categoryId, r.cents.slice(0, 4), r.totalCents])).toEqual([
    ['home', [100_00, 100_00, 100_00, 0], 300_00],
    ['food', [30_00, 20_00, 0, 0], 50_00],
  ]);
  expect(g.leftCents.slice(0, 3)).toEqual([-30_00, -120_00, -100_00]);
  const y = yearReview(txs, plans, 2026, '2026-03-10');
  expect(g.totals).toEqual({ incomeCents: y.incomeCents, spentCents: y.spentCents, leftCents: y.savedCents });
});

it('comparar meses: si uno va a la mitad, los dos se cortan el mismo día', () => {
  const txs = [
    tx({ date: '2026-01-05', categoryId: 'food', amountCents: 100_00 }),
    tx({ date: '2026-01-25', categoryId: 'food', amountCents: 900_00 }),
    tx({ date: '2026-02-05', categoryId: 'food', amountCents: 150_00 }),
    tx({ date: '2026-02-06', categoryId: 'home', amountCents: 400_00 }),
  ];
  const half = compareMonths(txs, [], '2026-01', '2026-02', '2026-02-10');
  expect(half.untilDay).toBe(10);
  expect(half.rows).toEqual([
    { categoryId: 'home', a: 0, b: 400_00, diff: 400_00 },
    { categoryId: 'food', a: 100_00, b: 150_00, diff: 50_00 },
  ]);
  const full = compareMonths(txs, [], '2026-01', '2026-02', '2026-03-10');
  expect(full.untilDay).toBeNull();
  expect(full.a.spentCents).toBe(1000_00);
});
