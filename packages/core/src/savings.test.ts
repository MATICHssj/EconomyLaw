import { describe, expect, it } from 'vitest';
import {
  aforeContributionPct,
  aforeProjection,
  aforeVoluntaryFor,
  hourlyIncome,
  newWish,
  payFirstPending,
  purchaseCheck,
  roundUpOf,
  roundUpStatus,
  SettingsSchema,
  TransactionSchema,
  wishDaysLeft,
  wishSummary,
  workTime,
  type Transaction,
} from './index';

const tx = (p: Partial<Transaction>): Transaction =>
  TransactionSchema.parse({
    id: p.id ?? Math.random().toString(36).slice(2),
    kind: 'expense',
    amountCents: p.amountMxnCents ?? 0,
    amountMxnCents: 0,
    accountId: 'a1',
    categoryId: null,
    description: 'x',
    date: '2026-12-01',
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...p,
  });

describe('ajustes de ahorro', () => {
  it('trae valores por defecto aunque no existan', () => {
    const s = SettingsSchema.parse({});
    expect(s.saving.payFirst).toMatchObject({ enabled: false, pct: 10 });
    expect(s.saving.roundUp).toMatchObject({ enabled: false, step: 10 });
    expect(s.saving.wishWaitDays).toBe(3);
    expect(s.saving.workHoursPerWeek).toBe(48);
  });
});

describe('horas de trabajo', () => {
  it('calcula lo que ganas por hora con 48 h a la semana', () => {
    // $20,800 al mes / 208 h = $100 la hora
    expect(hourlyIncome(2_080_000, 48)).toBe(10_000);
  });
  it('dice minutos, horas o días', () => {
    expect(workTime(5_000, 10_000)?.label).toBe('30 min de trabajo');
    expect(workTime(60_000, 10_000)?.label).toBe('6 horas de trabajo');
    expect(workTime(400_000, 10_000)?.label).toBe('5 días de trabajo');
    expect(workTime(1000, 0)).toBeNull();
  });
});

describe('lista de deseos', () => {
  it('espera los días elegidos', () => {
    const w = newWish({ id: 'w1', name: 'Tenis', priceCents: 180_000, today: '2026-12-01', waitDays: 3 });
    expect(w.readyOn).toBe('2026-12-04');
    expect(w.status).toBe('waiting');
    expect(wishDaysLeft(w, '2026-12-02')).toBe(2);
    expect(wishDaysLeft(w, '2026-12-05')).toBe(0);
  });
  it('"mejor no" cuenta como lo que no utilizaste', () => {
    const a = newWish({ id: 'a', name: 'Audífonos', priceCents: 90_000, today: '2026-12-03', waitDays: 3, impulse: true });
    const b = { ...newWish({ id: 'b', name: 'Chamarra', priceCents: 120_000, today: '2026-11-10', waitDays: 3 }), status: 'skipped' as const, decidedOn: '2026-11-14' };
    const c = newWish({ id: 'c', name: 'Libro', priceCents: 30_000, today: '2026-12-01', waitDays: 3 });
    const s = wishSummary([a, b, c], '2026-12-05');
    expect(s.notSpentCents).toBe(210_000);
    expect(s.notSpentMonthCents).toBe(90_000);
    expect(s.ready.map((w) => w.id)).toEqual(['c']);
  });
});

describe('alcancía de redondeo', () => {
  it('redondea al siguiente múltiplo', () => {
    expect(roundUpOf(4_300, 10)).toBe(700);
    expect(roundUpOf(5_000, 10)).toBe(0);
    expect(roundUpOf(12_345, 50)).toBe(2_655);
  });
  it('suma lo pendiente y descuenta lo que ya mandaste', () => {
    const txs = [
      tx({ amountMxnCents: 4_300, date: '2026-12-02' }),
      tx({ amountMxnCents: 8_550, date: '2026-12-03' }),
      tx({ amountMxnCents: 9_900, date: '2026-11-20' }), // antes de prenderla
      tx({ amountMxnCents: 1_000, kind: 'income', date: '2026-12-03' }),
      tx({ amountMxnCents: 500, kind: 'transfer', autoSave: 'roundup', date: '2026-12-04' }),
    ];
    const s = roundUpStatus(txs, { step: 10, since: '2026-12-01' });
    expect(s.count).toBe(2);
    expect(s.totalCents).toBe(700 + 450);
    expect(s.pendingCents).toBe(650);
  });
});

describe('págate primero automático', () => {
  const cfg = { enabled: true, pct: 10, minIncomeCents: 100_000, since: '2026-12-01' };
  it('aparta de ingresos nuevos y grandes, una sola vez', () => {
    const txs = [
      tx({ id: 'i1', kind: 'income', amountMxnCents: 1_000_000, date: '2026-12-15' }),
      tx({ id: 'i2', kind: 'income', amountMxnCents: 50_000, date: '2026-12-15' }), // chiquito
      tx({ id: 'i3', kind: 'income', amountMxnCents: 900_000, date: '2026-11-30' }), // antes
      tx({ id: 'i4', kind: 'income', amountMxnCents: 800_000, date: '2026-12-10', paidFirst: true }),
      tx({ id: 'i5', kind: 'income', amountMxnCents: 700_000, date: '2026-12-11' }),
      tx({ id: 'pf_i5', kind: 'transfer', amountMxnCents: 70_000, date: '2026-12-11', autoSave: 'payfirst' }),
    ];
    const p = payFirstPending(txs, cfg, '2026-12-16');
    expect(p.map((x) => [x.income.id, x.amountCents])).toEqual([['i1', 100_000]]);
    expect(payFirstPending(txs, { ...cfg, enabled: false }, '2026-12-16')).toEqual([]);
  });
});

describe('¿me lo compro?', () => {
  const base = { freeCents: 600_000, days: 10, monthlyIncomeCents: 2_080_000 };
  it('sí te alcanza', () => {
    const r = purchaseCheck({ ...base, priceCents: 50_000 });
    expect(r.verdict).toBe('yes');
    expect(r.leftPerDayCents).toBe(55_000);
    expect(r.reasons.join(' ')).toContain('5 horas de trabajo');
  });
  it('te dejaría apretado', () => {
    expect(purchaseCheck({ ...base, priceCents: 400_000 }).verdict).toBe('wait');
  });
  it('compra grande: mejor espera', () => {
    const r = purchaseCheck({ ...base, freeCents: 2_000_000, priceCents: 500_000 });
    expect(r.verdict).toBe('wait');
    expect(r.title).toContain('grande');
  });
  it('no te alcanza y dice cuándo sí', () => {
    const r = purchaseCheck({ ...base, priceCents: 900_000, monthlySaveCents: 150_000 });
    expect(r.verdict).toBe('no');
    expect(r.monthsToSave).toBe(2);
    expect(r.reasons[0]).toContain('$3,000');
  });
  it('a meses solo cuenta la mensualidad de hoy', () => {
    const r = purchaseCheck({ ...base, priceCents: 1_200_000, msiMonths: 12, msiMonthlyCents: 200_000 });
    expect(r.monthlyCents).toBe(100_000);
    expect(r.verdict).not.toBe('no');
    expect(r.reasons.join(' ')).toContain('12 meses');
  });
});

describe('calculadora de Afore', () => {
  it('las aportaciones suben hasta 15 % en 2030', () => {
    expect(aforeContributionPct(2022)).toBe(6.5);
    expect(aforeContributionPct(2026)).toBeGreaterThan(10);
    expect(aforeContributionPct(2026)).toBeLessThan(11);
    expect(aforeContributionPct(2035)).toBe(15);
  });
  const input = {
    age: 30,
    retireAge: 65,
    monthlySalaryCents: 2_000_000,
    balanceCents: 5_000_000,
    voluntaryMonthlyCents: 0,
    realReturn: 0.035,
    year: 2026,
  };
  it('proyecta saldo y pensión en pesos de hoy', () => {
    const r = aforeProjection(input);
    expect(r.years).toBe(35);
    expect(r.balanceCents).toBeGreaterThan(r.fromMandatoryCents);
    expect(r.replacementPct).toBeGreaterThan(20);
    expect(r.replacementPct).toBeLessThan(100);
    expect(r.extraPer500Cents).toBeGreaterThan(0);
  });
  it('cotizar menos tiempo baja la pensión', () => {
    const a = aforeProjection(input);
    const b = aforeProjection({ ...input, density: 0.5 });
    expect(b.monthlyPensionCents).toBeLessThan(a.monthlyPensionCents);
  });
  it('más ahorro voluntario, más pensión', () => {
    const a = aforeProjection(input);
    const b = aforeProjection({ ...input, voluntaryMonthlyCents: 100_000 });
    expect(b.monthlyPensionCents).toBeGreaterThan(a.monthlyPensionCents);
  });
  it('calcula cuánto ahorrar para una meta de pensión', () => {
    const need = aforeVoluntaryFor(input, 2_000_000);
    expect(need).toBeGreaterThan(0);
    const r = aforeProjection({ ...input, voluntaryMonthlyCents: need! });
    expect(r.monthlyPensionCents).toBeGreaterThanOrEqual(2_000_000);
  });
});
