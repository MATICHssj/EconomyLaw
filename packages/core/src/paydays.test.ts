import { describe, expect, it } from 'vitest';
import { addDays, describePayday, nextPayday, paydaysPerMonth, previousPayday, type PaydaySchedule } from './dates';
import { incomeDates, lateIncome, monthlyEstimate, newIncomeSource, nextIncome, untilNextIncome, upcomingIncome } from './income';
import { addQuincenas, payPeriodWords, quincenaOf } from './control';
import { nextOccurrence } from './recurring';
import { ProfileSchema, type Transaction } from './schemas';

const run = (from: string, s: PaydaySchedule, n: number) => {
  const out: string[] = [];
  let d = nextPayday(from, s);
  while (d && out.length < n) {
    out.push(d);
    d = nextPayday(addDays(d, 1), s);
  }
  return out;
};
const pay = (date: string, cents = 800000) =>
  ({ kind: 'income', categoryId: 'salary', description: 'Pago', accountId: null, date, amountMxnCents: cents }) as unknown as Transaction;

describe('el dinero no siempre cae el 15 y último', () => {
  it('dos días del mes, los que sean', () => {
    expect(run('2026-12-01', { type: 'biweekly', days: [10, 25] }, 4)).toEqual(['2026-12-10', '2026-12-25', '2027-01-10', '2027-01-25']);
    expect(run('2027-02-01', { type: 'monthly', days: [28] }, 2)).toEqual(['2027-02-28', '2027-03-28']);
    expect(run('2027-02-01', { type: 'monthly', days: [31] }, 2)).toEqual(['2027-02-28', '2027-03-31']);
  });
  it('cada 14 días y cada 2 meses, contando desde un pago', () => {
    const s: PaydaySchedule = { type: 'every', every: 14, unit: 'days', anchor: '2026-12-04', days: [] };
    expect(run('2026-12-28', s, 3)).toEqual(['2027-01-01', '2027-01-15', '2027-01-29']);
    expect(run('2026-11-01', s, 2)).toEqual(['2026-11-06', '2026-11-20']);
    expect(previousPayday('2026-12-28', s)).toBe('2026-12-18');
    const p: PaydaySchedule = { type: 'every', every: 2, unit: 'months', anchor: '2026-11-03', days: [] };
    expect(run('2026-12-28', p, 2)).toEqual(['2027-01-03', '2027-03-03']);
    expect(paydaysPerMonth(p)).toBe(0.5);
  });
  it('varios días por semana', () => {
    expect(run('2026-12-28', { type: 'weekly', days: [1, 5] }, 3)).toEqual(['2026-12-28', '2027-01-01', '2027-01-04']);
  });
  it('si cae en fin de semana, el viernes antes o el lunes después', () => {
    // 15 ago 2026 = sábado; 31 ene 2027 = domingo; 1 ago 2026 = sábado.
    expect(run('2026-08-10', { type: 'biweekly', days: [15, 30], weekend: 'before' }, 1)).toEqual(['2026-08-14']);
    expect(run('2027-01-20', { type: 'biweekly', days: [15, 30], weekend: 'before' }, 1)).toEqual(['2027-01-29']);
    expect(run('2026-07-20', { type: 'monthly', days: [1], weekend: 'before' }, 2)).toEqual(['2026-07-31', '2026-09-01']);
    expect(run('2026-08-10', { type: 'biweekly', days: [15, 30], weekend: 'after' }, 1)).toEqual(['2026-08-17']);
  });
  it('nunca se atora: siempre hay un pago después y otro antes', () => {
    const all: PaydaySchedule[] = [
      { type: 'every', every: 1, unit: 'days', anchor: '2020-01-01', days: [], weekend: 'before' },
      { type: 'every', every: 45, unit: 'days', anchor: '2027-05-01', days: [], weekend: 'after' },
      { type: 'every', every: 6, unit: 'months', anchor: '2026-08-31', days: [] },
      { type: 'monthly', days: [1, 11, 21], weekend: 'before' },
    ];
    for (const s of all)
      for (let i = 0; i < 400; i++) {
        const d = addDays('2026-01-01', i);
        expect(nextPayday(d, s)! >= d).toBe(true);
        expect(previousPayday(d, s)! < d).toBe(true);
      }
  });
  it('se explica en palabras', () => {
    expect(describePayday({ type: 'biweekly', days: [30, 15] })).toBe('Los días 15 y último de cada mes');
    expect(describePayday({ type: 'weekly', days: [0, 5] })).toBe('Cada viernes y domingo');
    expect(describePayday({ type: 'every', every: 14, unit: 'days', days: [] })).toBe('Cada 14 días');
    expect(describePayday({ type: 'monthly', days: [31] })).toBe('Cada mes, el último día');
  });
});

describe('pagos adelantados, atrasados o en otra fecha', () => {
  const sueldo = newIncomeSource('salary', { amountCents: 800000 });
  it('si ya te cayó antes, el próximo es el siguiente', () => {
    expect(nextIncome([sueldo], '2026-12-13')!.date).toBe('2026-12-15');
    expect(nextIncome([sueldo], '2026-12-13', [pay('2026-12-12')])!.date).toBe('2026-12-31');
    // Un depósito chico no es tu pago; tampoco el de la quincena anterior.
    expect(nextIncome([sueldo], '2026-12-13', [pay('2026-12-12', 50000)])!.date).toBe('2026-12-15');
    expect(nextIncome([sueldo], '2026-12-13', [pay('2026-11-30')])!.date).toBe('2026-12-15');
  });
  it('"esta vez cae otro día" cambia solo ese pago', () => {
    const late = { ...sueldo, nextDate: '2026-12-18' };
    expect(incomeDates(late, '2026-12-14', '2027-01-31')).toEqual(['2026-12-18', '2026-12-31', '2027-01-15', '2027-01-31']);
    const early = { ...sueldo, nextDate: '2026-12-11' };
    expect(incomeDates(early, '2026-12-10', '2027-01-15')).toEqual(['2026-12-11', '2026-12-31', '2027-01-15']);
    expect(nextIncome([early], '2026-12-12')!.date).toBe('2026-12-31');
    expect(untilNextIncome(nextIncome([late], '2026-12-14')!)).toBe('hasta tu pago del 18');
  });
  it('sin fecha fija, puede decir cuándo espera el siguiente', () => {
    const f = newIncomeSource('freelance', { amountCents: 500000, nextDate: '2027-01-08' });
    expect(nextIncome([f], '2026-12-28')!.date).toBe('2027-01-08');
    expect(nextIncome([f], '2027-01-08')).toBeNull();
  });
  it('avisa si uno ya tocaba y no está anotado', () => {
    const s = [sueldo];
    expect(lateIncome(sueldo, s, [pay('2026-11-30')], '2026-12-18')).toBe('2026-12-15');
    expect(lateIncome(sueldo, s, [pay('2026-12-14')], '2026-12-18')).toBeNull();
    expect(lateIncome(sueldo, s, [], '2026-12-18')).toBeNull();
  });
  it('junta varias fuentes, cada una en su día, y calcula el mes', () => {
    const cat = newIncomeSource('salary', { name: 'Fábrica', amountCents: 400000, schedule: { type: 'every', every: 14, unit: 'days', anchor: '2026-12-04', days: [] } });
    expect(upcomingIncome([sueldo, cat], '2026-12-29', '2027-01-15').map((x) => `${x.source.name} ${x.date}`)).toEqual([
      'Sueldo 2026-12-31', 'Fábrica 2027-01-01', 'Sueldo 2027-01-15', 'Fábrica 2027-01-15',
    ]);
    expect(monthlyEstimate(cat)).toBe(Math.round((400000 * 365) / 12 / 14));
  });
});

describe('periodos de pago a pago', () => {
  it('15 y último siguen siendo las quincenas del calendario', () => {
    expect(quincenaOf('2026-12-10', { type: 'biweekly', days: [15, 30] })).toEqual(quincenaOf('2026-12-10'));
  });
  it('otros días: de tu pago al día antes del siguiente', () => {
    const s: PaydaySchedule = { type: 'biweekly', days: [10, 25] };
    const q = quincenaOf('2026-12-28', s);
    expect([q.from, q.to]).toEqual(['2026-12-25', '2027-01-09']);
    expect([addQuincenas(q, -1, s).from, addQuincenas(q, 1, s).to]).toEqual(['2026-12-10', '2027-01-24']);
    expect(payPeriodWords(s).now).toBe('esta quincena');
    const w: PaydaySchedule = { type: 'weekly', days: [5] };
    expect(quincenaOf('2026-12-28', w)).toMatchObject({ from: '2026-12-25', to: '2026-12-31' });
    expect(payPeriodWords(w).now).toBe('esta semana');
    expect(payPeriodWords({ type: 'monthly', days: [5] }).title).toBe('De pago a pago');
  });
  it('un recordatorio quincenal conserva sus días', () => {
    expect(nextOccurrence('2026-12-10', 'biweekly')).toBe('2026-12-25');
    expect(nextOccurrence('2026-12-25', 'biweekly')).toBe('2027-01-10');
    expect(nextOccurrence('2026-12-04', 'fortnightly')).toBe('2026-12-18');
  });
  it('los perfiles de antes siguen valiendo', () => {
    expect(ProfileSchema.parse({ payday: { type: 'biweekly', days: [15, 30] }, createdAt: 'x' }).payday).toEqual({ type: 'biweekly', days: [15, 30] });
  });
});
