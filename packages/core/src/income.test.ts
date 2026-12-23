import { describe, expect, it } from 'vitest';
import {
  incomeSummary,
  matchIncomeSource,
  monthlyEstimate,
  newIncomeSource,
  nextIncome,
  sourcesForPersonas,
  untilNextIncome,
} from './income';
import { examplesFor, lessonsFor, missingPersonaCategories, profilePersonas, suggestedLevelFor } from './personas';
import type { Transaction } from './schemas';

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36).slice(2),
  kind: 'income',
  amountCents: 0,
  amountMxnCents: p.amountCents ?? 0,
  currency: 'MXN',
  accountId: null,
  categoryId: 'salary',
  tags: [],
  description: '',
  date: '2026-12-01',
  createdAt: 'x',
  updatedAt: 'x',
  source: 'app',
  status: 'cleared',
  reconciled: false,
  attachments: [],
  ...p,
});

describe('varios tipos de persona a la vez', () => {
  it('estudiante que trabaja: fuentes, ejemplos, lecciones, categorías y nivel', () => {
    const both = ['student', 'employee'] as const;
    expect(sourcesForPersonas([...both]).map((s) => s.kind)).toEqual(['allowance', 'salary']);
    expect(examplesFor([...both]).slice(0, 2)).toEqual(['lonche 45', 'galleta 30']);
    expect(lessonsFor([...both])).toContain('domingo-rinde');
    expect(lessonsFor([...both])).toContain('503020');
    expect(suggestedLevelFor([...both])).toBe('organized');
    expect(suggestedLevelFor(['student'])).toBe('basic');
    expect(missingPersonaCategories([...both], []).map((c) => c.id)).toContain('scholarship');
    expect(profilePersonas({ persona: 'retired' })).toEqual(['retired']);
    expect(profilePersonas({ persona: 'retired', personas: ['business', 'employee'] })).toEqual(['business', 'employee']);
  });
});

describe('fuentes de ingreso', () => {
  const oxxo = newIncomeSource('salary', { name: 'Sueldo Oxxo', amountCents: 450_000 });
  const cine = newIncomeSource('salary', { name: 'Sueldo Cinépolis', amountCents: 300_000, schedule: { type: 'weekly', days: [5] } });
  const ventas = newIncomeSource('commission', { name: 'Comisiones', amountCents: 800_000, minMonthlyCents: 300_000 });
  const tortas = newIncomeSource('business', { name: 'Tortas Doña Mary', amountCents: 1_200_000, tag: 'tortas' });

  it('mes normal y mes flojo (base para planear)', () => {
    expect(monthlyEstimate(oxxo)).toBe(900_000);
    expect(monthlyEstimate(cine)).toBe(1_300_000);
    expect(monthlyEstimate(ventas)).toBe(800_000);
    expect(monthlyEstimate(ventas, true)).toBe(300_000);
    expect(monthlyEstimate(oxxo, true)).toBe(900_000);
    // Negocio sin mínimo: planeamos con el 60 % de un mes normal.
    expect(monthlyEstimate(tortas, true)).toBe(720_000);
  });

  it('el próximo dinero es el que cae primero', () => {
    // 2026-12-02 es miércoles: el viernes 4 cae Cinépolis, antes que la quincena del 15.
    const n = nextIncome([oxxo, cine, ventas], '2026-12-02')!;
    expect(n.source.id).toBe(cine.id);
    expect(n.date).toBe('2026-12-04');
    expect(untilNextIncome(n, true)).toBe('hasta tu pago (Sueldo Cinépolis) el viernes');
    expect(nextIncome([ventas, tortas], '2026-12-02')).toBeNull();
  });

  it('el día que te pagan, tu próximo dinero es el siguiente pago', () => {
    // Viernes 4: hoy cae Cinépolis; el siguiente es el viernes 11 (antes de la quincena del 15).
    expect(nextIncome([cine], '2026-12-04')?.date).toBe('2026-12-11');
    // Día 15: la siguiente quincena es el 31.
    expect(nextIncome([oxxo], '2026-12-15')?.date).toBe('2026-12-31');
  });

  it('reconoce de qué ingreso vino cada depósito', () => {
    const all = [oxxo, cine, ventas, tortas];
    expect(matchIncomeSource(all, tx({ categoryId: 'salary', description: 'Quincena oxxo' }))).toBe(oxxo.id);
    expect(matchIncomeSource(all, tx({ categoryId: 'salary', description: 'Pago cinepolis' }))).toBe(cine.id);
    expect(matchIncomeSource(all, tx({ categoryId: 'commissions', description: 'Comisiones' }))).toBe(ventas.id);
    expect(matchIncomeSource(all, tx({ categoryId: 'sales', description: 'Vendí' }))).toBe(tortas.id);
    expect(matchIncomeSource(all, tx({ kind: 'expense', categoryId: 'food' }))).toBeUndefined();
  });

  it('resumen del mes: recibido, base, lo extra de comisiones y la ganancia del negocio', () => {
    const txs = [
      tx({ categoryId: 'salary', description: 'Quincena oxxo', amountCents: 450_000, date: '2026-12-01' }),
      tx({ categoryId: 'commissions', description: 'Comisiones', amountCents: 500_000, date: '2026-12-01' }),
      tx({ categoryId: 'commissions', description: 'Comisiones', amountCents: 200_000, date: '2026-11-10' }),
      tx({ categoryId: 'commissions', description: 'Comisiones', amountCents: 900_000, date: '2026-10-10' }),
      tx({ categoryId: 'sales', description: 'Vendí', amountCents: 300_000, date: '2026-12-02' }),
      tx({ kind: 'expense', categoryId: 'business', description: 'Pan y jamón', tags: ['tortas'], amountCents: 120_000, date: '2026-12-02' }),
    ];
    const s = incomeSummary([oxxo, ventas, tortas], txs, '2026-12-02');
    const by = (id: string) => s.sources.find((x) => x.source.id === id)!;
    expect(by(oxxo.id).receivedThisMonthCents).toBe(450_000);
    expect(by(ventas.id)).toMatchObject({ receivedThisMonthCents: 500_000, minCents: 200_000, maxCents: 900_000, avgCents: 550_000 });
    expect(by(tortas.id)).toMatchObject({ businessExpensesCents: 120_000, profitCents: 180_000 });
    expect(s.extraOverBaseCents).toBe(200_000);
    expect(s.hasVariable).toBe(true);
  });
});
