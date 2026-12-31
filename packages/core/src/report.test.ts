import { describe, expect, it } from 'vitest';
import { buildReport } from './report';
import type { Transaction } from './schemas';

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36).slice(2),
  kind: 'expense',
  amountCents: p.amountMxnCents ?? 0,
  amountMxnCents: 0,
  currency: 'MXN',
  accountId: null,
  categoryId: 'food',
  tags: [],
  description: 'x',
  date: '2026-11-10',
  createdAt: 'x',
  updatedAt: 'x',
  source: 'app',
  status: 'cleared',
  reconciled: false,
  attachments: [],
  ...p,
});

const categories = [
  { id: 'food', name: 'Comida', parentId: null },
  { id: 'transport', name: 'Transporte', parentId: null },
  { id: 'salary', name: 'Sueldo', parentId: null },
];

describe('resumen de tus finanzas', () => {
  const txs = [
    tx({ kind: 'income', categoryId: 'salary', amountMxnCents: 1_000_000, description: 'Quincena', date: '2026-11-15' }),
    tx({ categoryId: 'food', amountMxnCents: 30_000, description: 'Tacos', merchant: 'Taquería', date: '2026-11-03' }),
    tx({ categoryId: 'food', amountMxnCents: 20_000, description: 'Tacos', merchant: 'Taquería', date: '2026-11-20' }),
    tx({ categoryId: 'transport', amountMxnCents: 50_000, description: 'Uber', date: '2026-12-01' }),
    tx({ categoryId: 'adjustment', amountMxnCents: 99_000, description: 'Ajuste', date: '2026-11-02' }),
  ];

  it('todo: totales, en qué se fue, de dónde llegó, por mes y lo más grande', () => {
    const r = buildReport({ transactions: txs, categories, from: '2026-11-01', to: '2026-12-31', scope: 'all' });
    expect(r).toMatchObject({ incomeCents: 1_000_000, spentCents: 100_000, balanceCents: 900_000, savedPct: 90 });
    expect(r.spendingByCategory.map((l) => [l.name, l.cents, l.pct])).toEqual([
      ['Comida', 50_000, 50],
      ['Transporte', 50_000, 50],
    ]);
    expect(r.incomeByCategory[0]).toMatchObject({ name: 'Sueldo', cents: 1_000_000 });
    expect(r.byMonth).toEqual([
      { month: '2026-11', incomeCents: 1_000_000, spentCents: 50_000, balanceCents: 950_000 },
      { month: '2026-12', incomeCents: 0, spentCents: 50_000, balanceCents: -50_000 },
    ]);
    expect(r.topMerchants[0]).toMatchObject({ name: 'Taquería', cents: 50_000, count: 2 });
    expect(r.largestExpenses[0]).toMatchObject({ description: 'Uber', cents: 50_000 });
    expect(r.transactions).toHaveLength(5);
  });

  it('solo lo que utilizaste o solo lo que recibiste', () => {
    const g = buildReport({ transactions: txs, categories, from: '2026-11-01', to: '2026-11-30', scope: 'expenses' });
    expect(g).toMatchObject({ incomeCents: 0, spentCents: 50_000, savedPct: null });
    expect(g.transactions.every((t) => t.kind === 'expense')).toBe(true);
    const i = buildReport({ transactions: txs, categories, from: '2026-11-01', to: '2026-11-30', scope: 'income' });
    expect(i).toMatchObject({ incomeCents: 1_000_000, spentCents: 0 });
    expect(i.transactions).toHaveLength(1);
  });
});
