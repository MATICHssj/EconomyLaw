import { describe, expect, it } from 'vitest';
import {
  affordability,
  amortization,
  financingQuote,
  financingStatus,
  monthsToSave,
  moneyAtWork,
  paymentCount,
  prepaymentEffect,
} from './financing';
import { FinancingPlanSchema, type Account } from './schemas';
import type { CardStatement } from './credit';

const carPlan = () =>
  FinancingPlanSchema.parse({
    item: 'car',
    priceCents: 30_000_000,
    downPaymentCents: 6_000_000,
    financedCents: 24_000_000,
    months: 48,
    annualRate: 0.135,
    ivaOnInterest: true,
    firstPaymentDate: '2026-01-15',
  });

describe('compras a plazos', () => {
  it('auto de $300,000 con 20 % de enganche a 48 meses al 13.5 % + IVA', () => {
    const q = financingQuote({ priceCents: 30_000_000, downPaymentCents: 6_000_000, months: 48, annualRate: 0.135, ivaOnInterest: true, firstPaymentDate: '2026-01-15' });
    expect(q.financedCents).toBe(24_000_000);
    expect(Math.abs(q.paymentCents - 675_995)).toBeLessThanOrEqual(1);
    expect(q.count).toBe(48);
    expect(Math.abs(q.interestCents - 8_447_752)).toBeLessThan(200);
    expect(q.totalPaidCents).toBe(30_000_000 + q.interestCents);
    expect(q.extraPct).toBeCloseTo(28.2, 0);
    expect(q.lastDate).toBe('2029-12-15');
  });

  it('casa de $2,000,000 con 10 % de enganche a 20 años al 10.5 % (sin IVA)', () => {
    const q = financingQuote({ priceCents: 200_000_000, downPaymentCents: 20_000_000, months: 240, annualRate: 0.105, firstPaymentDate: '2026-02-01' });
    expect(Math.abs(q.paymentCents - 1_797_084)).toBeLessThanOrEqual(1);
    expect(q.count).toBe(240);
  });

  it('compu a 12 meses sin intereses ni enganche: pagas exactamente el precio', () => {
    const q = financingQuote({ priceCents: 1_800_000, downPaymentCents: 0, months: 12, annualRate: 0, firstPaymentDate: '2026-01-10' });
    expect(q.paymentCents).toBe(150_000);
    expect(q.interestCents).toBe(0);
    expect(q.extraCostCents).toBe(0);
  });

  it('crédito de tienda con abonos semanales', () => {
    expect(paymentCount(12, 'weekly')).toBe(52);
    const rows = amortization({ financedCents: 1_000_000, annualRate: 0.7, ivaOnInterest: true, months: 12, frequency: 'weekly', firstPaymentDate: '2026-01-05' });
    expect(rows).toHaveLength(52);
    expect(rows[1]!.date).toBe('2026-01-12');
    expect(rows.at(-1)!.balanceCents).toBe(0);
  });

  it('cuánto debes, lo que llevas pagado y los pagos vencidos', () => {
    const plan = { ...carPlan(), paidCount: 3 };
    const st = financingStatus(plan, '2026-06-01');
    expect(st.remainingCount).toBe(45);
    expect(st.next?.n).toBe(4);
    expect(st.overdueCount).toBe(2); // abril y mayo sin marcar
    expect(st.balanceCents).toBe(st.rows[2]!.balanceCents);
    expect(st.balanceCents).toBeLessThan(24_000_000);
  });

  it('abonar $50,000 a capital ahorra intereses y te quita pagos', () => {
    const r = prepaymentEffect({ ...carPlan(), paidCount: 6 }, 5_000_000, '2026-07-01');
    expect(r.interestSavedCents).toBeGreaterThan(1_000_000);
    expect(r.paymentsSaved).toBeGreaterThanOrEqual(8);
  });

  it('¿cabe en tu ingreso? y ¿cuánto tardarías ahorrando?', () => {
    expect(affordability(676_000, 3_000_000)?.level).toBe('ok');
    expect(affordability(676_000, 2_000_000)?.level).toBe('warn');
    expect(affordability(676_000, 1_500_000)?.level).toBe('high');
    expect(affordability(676_000, undefined)).toBeNull();
    expect(monthsToSave(1_800_000, 150_000)).toBe(12);
    expect(monthsToSave(30_000_000, 676_000, 0.1)!).toBeLessThan(39);
  });
});

describe('tu dinero trabajando', () => {
  const acc = (p: Partial<Account> & Pick<Account, 'id' | 'type'>): Account => ({
    name: p.id,
    currency: 'MXN',
    openingBalanceCents: 0,
    color: '#000',
    icon: '',
    archived: false,
    aliases: [],
    createdAt: '2026-01-01',
    ...p,
  });
  const st = (accountId: string, remaining: number): CardStatement =>
    ({ accountId, dueDate: '2026-12-20', remainingToPayCents: remaining }) as CardStatement;

  it('tarjeta cubierta: tu dinero gana mientras pagas el total', () => {
    const accounts = [
      acc({ id: 'nu', type: 'savings', yieldRate: 0.12 }),
      acc({ id: 'bbva', type: 'debit' }),
      acc({ id: 'tdc', type: 'credit', credit: { limitCents: 0, cutoffDay: 1, dueDay: 20, annualRate: 0.6, minPaymentRate: 0.05 } }),
    ];
    const balances = { nu: 10_000_000, bbva: 2_000_000, tdc: -3_000_000 };
    const r = moneyAtWork({ accounts, balances, statements: [st('tdc', 1_500_000)], today: '2026-12-01' });
    expect(r.monthlyYieldCents).toBe(100_000);
    expect(r.status).toBe('covered');
    expect(r.coverageCents).toBe(9_000_000);
    expect(r.best).toEqual({ name: 'nu', rate: 0.12 });
  });

  it('avisa si tienes que mover dinero del ahorro para el pago, o si no te alcanza', () => {
    const accounts = [acc({ id: 'nu', type: 'savings', yieldRate: 0.12 }), acc({ id: 'bbva', type: 'debit' }), acc({ id: 'tdc', type: 'credit' })];
    const move = moneyAtWork({ accounts, balances: { nu: 5_000_000, bbva: 500_000, tdc: -2_000_000 }, statements: [st('tdc', 1_200_000)], today: '2026-12-01' });
    expect(move.status).toBe('move');
    expect(move.moveCents).toBe(700_000);
    const short = moneyAtWork({ accounts, balances: { nu: 100_000, bbva: 100_000, tdc: -2_000_000 }, statements: [], today: '2026-12-01' });
    expect(short.status).toBe('short');
  });
});

describe('¿con cuál tarjeta pago hoy?', () => {
  it('la que acaba de cortar te da más días para pagar', async () => {
    const { bestCardToday, buyTodayWindow } = await import('./credit');
    // Corte el 5, pago el 25: si compras el 6 de diciembre, pagas hasta el 25 de enero.
    expect(buyTodayWindow({ cutoffDay: 5, dueDay: 25 }, '2026-12-06')).toEqual({ cutoff: '2027-01-05', due: '2027-01-25', days: 50 });
    // El mismo día del corte, la compra entra a ese corte.
    expect(buyTodayWindow({ cutoffDay: 6, dueDay: 26 }, '2026-12-06').due).toBe('2026-12-26');
    const card = (id: string, cutoffDay: number, dueDay: number, limitCents = 0) =>
      ({ id, name: id, type: 'credit', archived: false, credit: { cutoffDay, dueDay, limitCents, annualRate: 0.6, minPaymentRate: 0.05 } }) as never;
    const r = bestCardToday([card('nu', 5, 25), card('bbva', 28, 18), card('llena', 4, 24, 100_000)], { llena: -100_000 }, '2026-12-06');
    expect(r.map((c) => c.accountId)).toEqual(['nu', 'bbva']);
  });
});

describe('lo que debes, todo junto', () => {
  it('MSI, plazos, tarjeta (sin MSI) y personas, con cuándo terminas', async () => {
    const { debtOverview } = await import('./financing');
    const card = { id: 'nu', name: 'Nu', type: 'credit', archived: false, credit: { cutoffDay: 5, dueDay: 25, limitCents: 0, annualRate: 0.6, minPaymentRate: 0.05 } } as never;
    const tv = { id: 'tv', description: 'Pantalla', totalCents: 1_200_000, months: 12, paidMonths: 0, accountId: 'nu', startDate: '2026-10-10', annualRate: 0, createdAt: 'x' };
    const r = debtOverview({
      accounts: [card],
      balances: { nu: -1_500_000 },
      plans: [tv],
      debts: [{ id: 'auto', name: 'Auto', kind: 'car', balanceCents: 0, annualRate: 0.135, minPaymentCents: 0, createdAt: 'x', archived: false, plan: carPlan() }],
      loans: [{ id: 'l', person: 'Mi tía', direction: 'borrowed', amountCents: 300_000, paidCents: 100_000, closed: false }],
      today: '2026-12-02',
    });
    const msi = r.items.find((i) => i.kind === 'msi')!;
    expect(msi).toMatchObject({ name: 'Pantalla', where: 'Nu', monthlyCents: 100_000, paid: 2, total: 12, owedCents: 1_000_000, endDate: '2027-09-10' });
    expect(r.items.find((i) => i.kind === 'card')).toMatchObject({ owedCents: 500_000 });
    expect(r.items.find((i) => i.kind === 'person')).toMatchObject({ name: 'Mi tía', owedCents: 200_000 });
    expect(r.items.find((i) => i.kind === 'plazos')!.monthlyCents).toBeGreaterThan(600_000);
    expect(r.timeline).toHaveLength(12);
    expect(r.timeline[0]!.cents).toBeGreaterThan(100_000);
    expect(r.freeMonth).toBe('2030-01');
  });
});
