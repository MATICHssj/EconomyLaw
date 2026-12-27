import { describe, expect, it } from 'vitest';
import { assignToPot, cardPotsOverview, myPotShare, potForTripCharge, potSummary } from './cardpots';
import { computeBalances } from './balances';
import { generateDemoData } from './demo';
import { AccountSchema, CardPotSchema, TransactionSchema, type Transaction } from './schemas';

const at = '2026-12-01T10:00:00Z';
const card = AccountSchema.parse({ id: 'azul', name: 'Azul', type: 'credit', openingBalanceCents: -300000, credit: { limitCents: 5000000, cutoffDay: 5, dueDay: 25 }, createdAt: at });
const debit = AccountSchema.parse({ id: 'debito', name: 'Débito', type: 'debit', openingBalanceCents: 1000000, createdAt: at });
const accounts = [card, debit];
let n = 0;
const tx = (p: Partial<Transaction>): Transaction =>
  TransactionSchema.parse({ id: `t${n++}`, kind: 'expense', amountMxnCents: p.amountCents, accountId: 'azul', categoryId: 'other', description: 'x', date: '2026-12-05', createdAt: at, updatedAt: at, ...p });
const trip = CardPotSchema.parse({
  id: 'viaje', name: 'Viaje', accountId: 'azul', tripId: 'v1', createdAt: at,
  members: [{ id: 'yo', name: 'Yo', isMe: true }, { id: 'sam', name: 'Sam' }, { id: 'luz', name: 'Luz' }],
});
const son = CardPotSchema.parse({ id: 'hijo', name: 'Lo de Leo', kind: 'person', accountId: 'azul', openingCents: 100000, members: [{ id: 'leo', name: 'Leo' }], createdAt: at });

const overview = (transactions: Transaction[]) =>
  cardPotsOverview({ accounts, balances: computeBalances(accounts, transactions), pots: [trip, son], transactions });

describe('¿quién debe qué?', () => {
  it('solo tu parte cuenta como gasto tuyo y se puede quitar', () => {
    const flight = assignToPot(tx({ amountCents: 100000 }), trip);
    expect(flight.myShareCents).toBe(33334);
    expect(myPotShare(son, 5000)).toBe(0);
    const back = assignToPot(flight, null);
    expect(back.myShareCents).toBeUndefined();
    expect(back.cardPotId).toBeUndefined();
  });
  it('un gasto ya dividido o de los dos conserva su reparto', () => {
    const t = assignToPot(tx({ amountCents: 90000, splitId: 's', myShareCents: 30000 }), trip);
    expect(t.myShareCents).toBe(30000);
    expect(assignToPot(tx({ amountCents: 90000 }), trip, true).myShareCents).toBeUndefined();
  });
  it('cada quien ve lo que abonó y lo que le falta', () => {
    const txs = [
      assignToPot(tx({ amountCents: 90000 }), trip),
      tx({ kind: 'loan_collected', amountCents: 30000, cardPotId: 'viaje', cardPotMemberId: 'sam' }),
      tx({ kind: 'debt_payment', accountId: 'debito', toAccountId: 'azul', amountCents: 10000, cardPotId: 'viaje', cardPotMemberId: 'yo' }),
    ];
    const s = potSummary(trip, txs, accounts);
    expect(s.owedCents).toBe(50000);
    expect(s.members.map((m) => m.owesCents)).toEqual([20000, 0, 30000]);
    expect(s.byCard).toEqual({ azul: 50000 });
  });
  it('lo repartido más lo tuyo da el saldo de la tarjeta', () => {
    const o = overview([assignToPot(tx({ amountCents: 90000 }), trip), tx({ amountCents: 20000 })]);
    const c = o.cards[0]!;
    expect(c.owedCents).toBe(410000);
    expect(c.parts.map((x) => [x.pot.id, x.cents])).toEqual([['hijo', 100000], ['viaje', 90000]]);
    expect(c.restCents).toBe(220000);
    expect(o.othersCents).toBe(160000);
    expect(o.mineCents).toBe(250000);
    expect(o.mineCents + o.othersCents).toBe(o.owedCents);
  });
  it('si te lo dan a ti y no a la tarjeta, esa deuda pasa a ser tuya', () => {
    const o = overview([tx({ kind: 'loan_collected', accountId: 'debito', amountCents: 100000, cardPotId: 'hijo', cardPotMemberId: 'leo' })]);
    expect(o.cards[0]!.owedCents).toBe(300000);
    expect(o.othersCents).toBe(0);
    expect(o.cards[0]!.restCents).toBe(300000);
  });
  it('avisa cuando se repartió más de lo que se debe', () => {
    const o = overview([tx({ kind: 'debt_payment', accountId: 'debito', toAccountId: 'azul', amountCents: 250000 })]);
    expect(o.cards[0]!.restCents).toBe(-50000);
  });
  it('las compras del viaje con tarjeta entran solas a su parte', () => {
    expect(potForTripCharge(tx({ amountCents: 1, tripId: 'v1' }), [trip], accounts)?.id).toBe('viaje');
    expect(potForTripCharge(tx({ amountCents: 1, tripId: 'v1', accountId: 'debito' }), [trip], accounts)).toBeNull();
  });
});

describe('datos de ejemplo', () => {
  it.each(['2026-01-02', '2026-06-15', '2026-12-27'])('en %s lo repartido no pasa del saldo', (today) => {
    const d = generateDemoData(today, `${today}T10:00:00Z`);
    const o = cardPotsOverview({ accounts: d.accounts!, balances: computeBalances(d.accounts!, d.transactions!), pots: d.cardPots!, transactions: d.transactions! });
    expect(o.pots).toHaveLength(3);
    for (const c of o.cards) expect(c.restCents).toBeGreaterThanOrEqual(0);
  });
});
