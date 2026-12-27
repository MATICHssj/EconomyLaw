import { describe, expect, it } from 'vitest';
import { computeBalances } from './balances';
import { cardPotsOverview } from './cardpots';
import { couplePanorama } from './couple';
import { AccountSchema, CardPotSchema, HouseholdSchema, InvestmentSchema, TransactionSchema, type Transaction } from './schemas';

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

  it('separa lo que ganó, gastó y pagó cada quien', () => {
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
