import { describe, expect, it } from 'vitest';
import {
  conceptTag,
  envelopeStatus,
  extraSuggestions,
  latestPaySplit,
  previewSplit,
} from './paysplit';
import { myShareOf, whoseForDate } from './people';
import type { Household, PaySplit, PaySplitItem, Transaction } from './schemas';

const item = (
  p: Partial<PaySplitItem> & Pick<PaySplitItem, 'id' | 'name' | 'kind' | 'mode'>,
): PaySplitItem => ({
  amountCents: 0,
  pct: 0,
  categoryId: null,
  accountId: null,
  goalId: null,
  ...p,
});

// Así reparte su quincena: ahorro, lo de su mamá, inversión, viajes y lo demás para sus gastos.
const plan: PaySplitItem[] = [
  item({ id: 'ahorro', name: 'Ahorro', kind: 'save', mode: 'pct', pct: 10 }),
  item({
    id: 'mama',
    name: 'Para mi mamá',
    kind: 'give',
    mode: 'fixed',
    amountCents: 150000,
    categoryId: 'family_support',
  }),
  item({ id: 'gastos', name: 'Gastos de la quincena', kind: 'spend', mode: 'rest' }),
  item({ id: 'inversion', name: 'Inversión', kind: 'save', mode: 'fixed', amountCents: 100000 }),
  item({ id: 'viajes', name: 'Viajes', kind: 'save', mode: 'fixed', amountCents: 80000 }),
];

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36).slice(2),
  kind: 'expense',
  amountCents: 10000,
  currency: 'MXN',
  amountMxnCents: p.amountCents ?? 10000,
  accountId: 'bbva',
  categoryId: 'food',
  tags: [],
  description: 'x',
  date: '2026-12-16',
  createdAt: '2026-12-16T12:00:00Z',
  updatedAt: '2026-12-16T12:00:00Z',
  source: 'app',
  status: 'cleared',
  reconciled: false,
  attachments: [],
  ...p,
});

describe('reparte tu quincena', () => {
  it('reparte el pago: fijos, porcentaje y lo que sobra', () => {
    const r = previewSplit(plan, 1450000);
    const by = Object.fromEntries(r.lines.map((l) => [l.item.id, l.amountCents]));
    expect(by).toEqual({
      ahorro: 145000,
      mama: 150000,
      inversion: 100000,
      viajes: 80000,
      gastos: 975000,
    });
    expect(r.restCents).toBe(975000);
    expect(r.overCents).toBe(0);
    expect(r.hasRest).toBe(true);
    // Si el pago no alcanza para lo fijo, dice por cuánto te pasas.
    const short = previewSplit(plan, 300000);
    expect(short.overCents).toBe(30000 + 150000 + 100000 + 80000 - 300000);
    expect(short.restCents).toBe(0);
  });

  it('"Lo de mi mamá" se ve como #mamá', () => {
    expect(conceptTag('Lo de mi mamá')).toBe('mamá');
    expect(conceptTag('Para mi mamá')).toBe('mamá');
    expect(conceptTag('Onix')).toBe('onix');
  });

  it('sobres: cuánto te queda de gasolina y de tus gastos de la quincena', () => {
    const split: PaySplit = {
      id: 's1',
      date: '2026-12-15',
      incomeCents: 1450000,
      accountId: 'bbva',
      createdAt: '2026-12-15T10:00:00Z',
      lines: [
        {
          name: 'Gastos de la quincena',
          kind: 'spend',
          amountCents: 800000,
          categoryId: null,
          accountId: null,
          goalId: null,
          rest: true,
        },
        {
          name: 'Gasolina',
          kind: 'spend',
          amountCents: 120000,
          categoryId: 'gas',
          accountId: null,
          goalId: null,
        },
        {
          name: 'Para mi mamá',
          kind: 'give',
          amountCents: 150000,
          categoryId: 'family_support',
          accountId: null,
          goalId: null,
          txId: 'm',
        },
      ],
    };
    const txs = [
      tx({ amountCents: 50000, amountMxnCents: 50000, categoryId: 'gas', date: '2026-12-16' }),
      tx({ amountCents: 30000, amountMxnCents: 30000, categoryId: 'food', date: '2026-12-17' }),
      tx({
        amountCents: 20000,
        amountMxnCents: 20000,
        categoryId: 'tacos_sub',
        date: '2026-12-18',
      }),
      // Lo de mamá salió del reparto: no cuenta como gasto de la quincena.
      tx({
        id: 'm',
        amountCents: 150000,
        amountMxnCents: 150000,
        categoryId: 'family_support',
        paySplitId: 's1',
        date: '2026-12-15',
      }),
      // El servicio del carro se pagó con lo apartado en la meta: tampoco cuenta.
      tx({
        amountCents: 250000,
        amountMxnCents: 250000,
        categoryId: 'car',
        goalId: 'g-onix',
        date: '2026-12-20',
      }),
      // Los vuelos del viaje van en el presupuesto del viaje, no en los gastos de la quincena.
      tx({
        amountCents: 620000,
        amountMxnCents: 620000,
        categoryId: 'travel',
        tripId: 't1',
        date: '2026-12-19',
      }),
      // Antes del pago y después del siguiente reparto: no cuentan.
      tx({ amountCents: 99900, amountMxnCents: 99900, categoryId: 'food', date: '2026-12-14' }),
      tx({ amountCents: 99900, amountMxnCents: 99900, categoryId: 'gas', date: '2026-12-31' }),
    ];
    const env = envelopeStatus({
      split,
      transactions: txs,
      today: '2026-12-31',
      nextSplitDate: '2026-12-30',
      parentOf: { tacos_sub: 'food' },
    });
    expect(env).toEqual([
      {
        name: 'Gastos de la quincena',
        categoryId: null,
        budgetCents: 800000,
        spentCents: 50000,
        leftCents: 750000,
        sharedCents: 0,
      },
      {
        name: 'Gasolina',
        categoryId: 'gas',
        budgetCents: 120000,
        spentCents: 50000,
        leftCents: 70000,
        sharedCents: 0,
      },
    ]);
  });

  it('en pareja: ayer compartieron todo (cuenta tu mitad) y hoy cada quien lo suyo', () => {
    const hh: Household = {
      id: 'h',
      name: 'Casa',
      members: ['yo', 'sam'],
      memberNames: { yo: 'Ale', sam: 'Sam' },
      splitMode: 'equal',
      weights: {},
      fundTargets: {},
      createdBy: 'yo',
      createdAt: '2026-12-01T00:00:00Z',
    };
    const split: PaySplit = {
      id: 's1',
      date: '2026-12-15',
      createdAt: '2026-12-15T10:00:00Z',
      incomeCents: 1450000,
      accountId: 'bbva',
      lines: [
        {
          name: 'Gastos de la quincena',
          kind: 'spend',
          amountCents: 600000,
          categoryId: null,
          accountId: null,
          goalId: null,
          rest: true,
        },
      ],
    };
    type T = Transaction & { space: 'personal' | 'household' };
    const txs: T[] = [
      // Ayer: compartieron todo. El súper lo pagó Sam y la cena tú: a ti te toca la mitad.
      { ...tx({ amountCents: 120000, date: '2026-12-16', paidBy: 'sam' }), space: 'household' },
      { ...tx({ amountCents: 80000, date: '2026-12-16', createdBy: 'yo' }), space: 'household' },
      // Hoy: cada quien lo suyo. Lo tuyo cuenta completo; lo de Sam, nada.
      { ...tx({ amountCents: 30000, date: '2026-12-17' }), space: 'personal' },
      {
        ...tx({ amountCents: 45000, date: '2026-12-17', paidBy: 'sam', sharedFor: 'sam' }),
        space: 'household',
      },
    ];
    const [env] = envelopeStatus({
      split,
      transactions: txs,
      today: '2026-12-17',
      shareOf: (t) => (t.space === 'household' ? myShareOf(t, hh, 'yo') : null),
    });
    expect(env).toMatchObject({ spentCents: 130000, sharedCents: 100000, leftCents: 470000 });
    // Solo, sin pareja: todo cuenta completo (como siempre).
    const [solo] = envelopeStatus({ split, transactions: txs.slice(2, 3), today: '2026-12-17' });
    expect(solo).toMatchObject({ spentCents: 30000, sharedCents: 0 });
  });

  it('qué viene marcado al anotar: lo normal o lo que eligieron para hoy', () => {
    expect(whoseForDate(null, '2026-12-17')).toBe('mine');
    expect(whoseForDate({ usualWhose: 'both' }, '2026-12-17')).toBe('both');
    const today = {
      usualWhose: 'both' as const,
      dayWhose: { date: '2026-12-17', whose: 'mine' as const },
    };
    expect(whoseForDate(today, '2026-12-17')).toBe('mine');
    expect(whoseForDate(today, '2026-12-18')).toBe('both');
  });

  it('los "otros" de antes aparecen para agregarlos rápido, con el último monto', () => {
    const base = { incomeCents: 1450000, accountId: 'bbva', lines: [] } as const;
    const splits: PaySplit[] = [
      {
        ...base,
        id: 'a',
        date: '2026-11-30',
        createdAt: '2026-11-30T10:00:00Z',
        lines: [
          {
            itemId: 'ahorro',
            name: 'Ahorro',
            kind: 'save',
            amountCents: 145000,
            categoryId: null,
            accountId: null,
            goalId: null,
          },
          {
            name: 'Abono a la tarjeta',
            kind: 'card',
            amountCents: 200000,
            categoryId: null,
            accountId: 'nu',
            goalId: null,
          },
          {
            name: 'Onix',
            kind: 'save',
            amountCents: 50000,
            categoryId: null,
            accountId: null,
            goalId: 'g-onix',
          },
        ],
      },
      {
        ...base,
        id: 'b',
        date: '2026-12-15',
        createdAt: '2026-12-15T10:00:00Z',
        lines: [
          {
            name: 'abono a la tarjeta',
            kind: 'card',
            amountCents: 300000,
            categoryId: null,
            accountId: 'nu',
            goalId: null,
          },
        ],
      },
    ];
    const s = extraSuggestions(splits, plan);
    expect(s.map((x) => [x.name, x.amountCents])).toEqual([
      ['abono a la tarjeta', 300000],
      ['Onix', 50000],
    ]);
    expect(latestPaySplit(splits)?.id).toBe('b');
  });
});
