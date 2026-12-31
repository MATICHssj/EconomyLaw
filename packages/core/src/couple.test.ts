import { describe, expect, it } from 'vitest';
import { computeBalances, summarizePeriod } from './balances';
import { cardPotsOverview } from './cardpots';
import { buildMemberSummary, couplePanorama, MemberSummarySchema, myMoneyView } from './couple';
import { AccountSchema, CardPotSchema, HouseholdSchema, InvestmentSchema, SettingsSchema, TransactionSchema, type Transaction } from './schemas';

const at = '2026-12-01T10:00:00Z';
const household = HouseholdSchema.parse({ id: 'h', name: 'Casa', members: ['ale', 'sam'], memberNames: { ale: 'Ale', sam: 'Sam' }, createdBy: 'ale', createdAt: at });
const acc = (p: object) => AccountSchema.parse({ name: 'x', type: 'debit', createdAt: at, ...p });
const accounts = [
  acc({ id: 'mia', openingBalanceCents: 100000 }),
  acc({ id: 'suya', openingBalanceCents: 50000, ownerUid: 'sam' }),
  acc({ id: 'juntos', openingBalanceCents: 20001, ownerUid: 'both' }),
  acc({ id: 'tdc', type: 'credit', openingBalanceCents: -90000 }),
];
const tx = (p: Partial<Transaction> & { space?: 'personal' | 'household' }) => ({
  ...TransactionSchema.parse({ id: Math.random().toString(36), kind: 'expense', amountMxnCents: p.amountCents, accountId: 'mia', categoryId: 'food', description: 'x', date: '2026-12-05', createdAt: at, updatedAt: at, ...p }),
  space: p.space ?? ('personal' as const),
});

describe('panorama de la pareja', () => {
  const transactions = [
    tx({ kind: 'income', amountCents: 500000, categoryId: 'salary' }),
    tx({ kind: 'income', amountCents: 300000, categoryId: 'salary', accountId: 'suya' }),
    tx({ amountCents: 10000 }),
    tx({ amountCents: 7000, accountId: 'suya' }),
    tx({ amountCents: 20000, space: 'household', createdBy: 'ale' }),
    tx({ amountCents: 3000, space: 'household', createdBy: 'ale', sharedFor: 'sam' }),
    tx({ amountCents: 99900, date: '2026-11-30' }),
  ];
  const pots = [
    CardPotSchema.parse({ id: 'p', name: 'Viaje', accountId: 'tdc', openingCents: 60000, createdAt: at, members: [{ id: '1', name: 'Yo', isMe: true }, { id: '2', name: 'sam' }, { id: '3', name: 'Luz' }] }),
  ];
  const balances = computeBalances(accounts, transactions);
  const r = couplePanorama({
    household, meUid: 'ale', accounts, balances, transactions,
    investments: [InvestmentSchema.parse({ id: 'i', name: 'CETES', type: 'cetes', currentValueCents: 40000, ownerUid: 'both', createdAt: at, updatedAt: at })],
    cards: cardPotsOverview({ accounts, balances, pots, transactions }),
    from: '2026-12-01', to: '2026-12-31',
  });
  const [ale, sam] = r.people;

  it('separa lo que ganó, utilizó y pagó cada quien', () => {
    expect([ale!.earnedCents, sam!.earnedCents]).toEqual([500000, 300000]);
    expect([ale!.spentCents, sam!.spentCents]).toEqual([20000, 20000]);
    expect([ale!.paidCents, sam!.paidCents]).toEqual([33000, 7000]);
    expect(r.together.spentCents).toBe(40000);
    expect(r.together.paidCents).toBe(40000);
  });
  it('lo de los dos se reparte y juntos no se pierde ni un centavo', () => {
    expect(r.together.haveCents).toBe(balances.mia! + balances.suya! + balances.juntos!);
    expect([ale!.investedCents, sam!.investedCents]).toEqual([20000, 20000]);
  });
  it('en tarjetas, a cada quien lo que le toca y aparte lo de otras personas', () => {
    expect([ale!.cardsCents, sam!.cardsCents, r.othersCardsCents]).toEqual([50000, 20000, 20000]);
    expect(r.together.cardsCents + r.othersCardsCents).toBe(90000);
  });
});

describe('cada quien en su teléfono', () => {
  // Lo compartido lo ven los dos; lo personal solo está en el teléfono de cada quien.
  const shared = [
    tx({ amountCents: 20000, space: 'household', createdBy: 'ale', accountId: 'a1' }),
    tx({ amountCents: 6000, space: 'household', createdBy: 'sam', accountId: 's1' }),
  ];
  const ale = {
    accounts: [acc({ id: 'a1', openingBalanceCents: 100000 })],
    transactions: [...shared, tx({ kind: 'income', amountCents: 500000, categoryId: 'salary', accountId: 'a1' }), tx({ amountCents: 9000, accountId: 'a1' })],
    pots: [],
  };
  const sam = {
    accounts: [acc({ id: 's1', openingBalanceCents: 70000 }), acc({ id: 'stdc', name: 'Azul', type: 'credit', openingBalanceCents: -30000 })],
    transactions: [...shared, tx({ kind: 'income', amountCents: 300000, categoryId: 'salary', accountId: 's1' }), tx({ amountCents: 4000, accountId: 's1' })],
    pots: [CardPotSchema.parse({ id: 'p', name: 'Ale', kind: 'person', accountId: 'stdc', openingCents: 10000, createdAt: at, members: [{ id: '1', name: 'Ale' }] })],
  };
  const view = (d: typeof ale | typeof sam) => {
    const balances = computeBalances(d.accounts, d.transactions);
    return { household, accounts: d.accounts, balances, transactions: d.transactions, investments: [], cards: cardPotsOverview({ ...d, balances }) };
  };
  const all = { earned: true, spent: true, have: true, cards: true };
  const summary = (uid: string, d: typeof ale | typeof sam, share = all) =>
    buildMemberSummary({ ...view(d), meUid: uid, share, months: ['2026-11', '2026-12'], updatedAt: at });
  const seen = (uid: string, d: typeof ale | typeof sam, summaries: NonNullable<ReturnType<typeof summary>>[]) =>
    couplePanorama({ ...view(d), meUid: uid, summaries, month: '2026-12', from: '2026-12-01', to: '2026-12-31' });

  it('los dos teléfonos ven los mismos números', () => {
    const both = [summary('ale', ale)!, summary('sam', sam)!];
    const a = seen('ale', ale, both);
    const s = seen('sam', sam, both);
    expect(a.people).toEqual(s.people);
    expect(a.together).toEqual(s.together);
    expect(a.together).toEqual({ earnedCents: 800000, spentCents: 39000, paidCents: 39000, haveCents: 936000 - 5000, investedCents: 0, cardsCents: 30000 });
    expect(a.people[0]!.cardsCents).toBe(10000);
  });
  it('sin permiso no sale nada, y solo sale lo que se prende', () => {
    expect(summary('sam', sam, SettingsSchema.parse({}).coupleShare)).toBeNull();
    const only = summary('sam', sam, { earned: false, spent: true, have: false, cards: false })!;
    expect(MemberSummarySchema.parse(only)).toEqual(only);
    expect(only.months['2026-12']!.sam).toEqual({ spentCents: 4000, paidCents: 4000 });
    expect(only.now.sam).toEqual({});
    expect(only.cards).toEqual([]);
    expect(JSON.stringify(summary('sam', sam))).not.toContain('description');
  });
  it('ignora a quien ya no está en el hogar', () => {
    const gone = { ...summary('sam', sam)!, uid: 'otra' };
    expect(seen('ale', ale, [gone]).together.earnedCents).toBe(500000);
  });
});

describe('panel Personal', () => {
  const list = [
    tx({ amountCents: 7000, accountId: 'suya' }),
    tx({ amountCents: 10000 }),
    tx({ amountCents: 20000, space: 'household', createdBy: 'ale' }),
    tx({ amountCents: 3000, space: 'household', createdBy: 'sam', sharedFor: 'sam', accountId: null }),
    tx({ kind: 'income', amountCents: 90000, categoryId: 'salary', accountId: 'suya' }),
    tx({ kind: 'income', amountCents: 50000, categoryId: 'salary' }),
  ];
  it('solo tus cuentas y tu parte, sin mover tu saldo', () => {
    const v = myMoneyView({ household, meUid: 'ale', accounts, transactions: list });
    expect(v.accounts.map((a) => a.id)).toEqual(['mia', 'tdc']);
    const m = summarizePeriod(v.transactions, [], '2026-12-01', '2026-12-31');
    expect([m.spentCents, m.incomeCents]).toEqual([20000, 50000]);
    expect(computeBalances(v.accounts, v.transactions).mia).toBe(computeBalances(accounts, list).mia);
  });
});
