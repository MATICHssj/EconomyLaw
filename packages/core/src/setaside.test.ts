import { describe, expect, it } from 'vitest';
import { cardPotsOverview, findPots, setAsides } from './cardpots';
import { computeBalances } from './balances';
import { fixedTerm } from './growth';
import { isSum, sumExpression } from './money';
import { AccountSchema, CardPotSchema, TransactionSchema, type Transaction } from './schemas';

const at = '2027-01-02T10:00:00Z';
const acc = (p: object) => AccountSchema.parse({ createdAt: at, ...p });
const saved = acc({ id: 'ap', name: 'Apartado', type: 'savings', openingBalanceCents: 200000 });
const card = acc({ id: 'azul', name: 'Azul', type: 'credit', openingBalanceCents: -350000, setAsideAccountId: 'ap' });
const accounts = [saved, card];
const pot = CardPotSchema.parse({ id: 'sofa', name: 'Sofá', accountId: 'azul', openingCents: 150000, members: [{ id: 'l', name: 'Luz' }], createdAt: at });
const tx = (p: Partial<Transaction>): Transaction =>
  TransactionSchema.parse({ id: Math.random().toString(), amountMxnCents: p.amountCents, accountId: null, categoryId: null, description: 'x', date: '2027-01-03', createdAt: at, updatedAt: at, ...p });
const run = (txs: Transaction[], pots = [pot]) => {
  const balances = computeBalances(accounts, txs);
  return setAsides(cardPotsOverview({ accounts, balances, pots, transactions: txs }), accounts, balances)[0]!;
};

describe('dinero apartado para la tarjeta', () => {
  it('cuadra cuando lo apartado más lo que falta de cada quien da el saldo', () => {
    expect(run([])).toMatchObject({ haveCents: 200000, needCents: 200000, gapCents: 0 });
  });
  it('una compra nueva pide apartar ese dinero', () => {
    expect(run([tx({ kind: 'expense', accountId: 'azul', amountCents: 12000 })]).gapCents).toBe(12000);
  });
  it('si un abono llega a la cuenta apartada, sigue cuadrando', () => {
    const t = tx({ kind: 'loan_collected', accountId: 'ap', amountCents: 50000, cardPotId: 'sofa', cardPotMemberId: 'l' });
    expect(run([t])).toMatchObject({ haveCents: 250000, needCents: 250000, gapCents: 0 });
  });
  it('pagar la tarjeta desde lo apartado no la descuadra', () => {
    expect(run([tx({ kind: 'debt_payment', accountId: 'ap', toAccountId: 'azul', amountCents: 80000 })]).gapCents).toBe(0);
  });
  it('sin cuenta elegida no estorba', () => {
    const only = [saved, { ...card, setAsideAccountId: undefined }];
    const balances = computeBalances(only, []);
    expect(setAsides(cardPotsOverview({ accounts: only, balances, pots: [], transactions: [] }), only, balances)).toEqual([]);
  });
});

describe('montos como suma', () => {
  it('suma y resta como en Excel', () => {
    expect(sumExpression('80+40')).toBe(12000);
    expect(sumExpression('=255.79 + 282.24 - 100')).toBe(43803);
    expect(sumExpression('1,250.50')).toBe(125050);
    expect(sumExpression('80+')).toBe(8000);
    expect(sumExpression('0.1+0.2')).toBe(30);
    expect(sumExpression('')).toBeNull();
    expect(sumExpression('80++40')).toBeNull();
    expect(isSum('80+40')).toBe(true);
    expect(isSum('80+')).toBe(false);
  });
});

describe('inversión a plazo', () => {
  it('descuenta el impuesto por los días invertidos', () => {
    const r = fixedTerm({ amountCents: 5000000, annualRate: 0.1, days: 73, startDate: '2027-01-01', withholdingRate: 0.005 });
    expect(r).toMatchObject({ interestCents: 100000, taxCents: 5000, netCents: 95000, endDate: '2027-03-15' });
    expect(r.netAnnualRate).toBeCloseTo(0.095, 6);
    expect(fixedTerm({ amountCents: 5000000, annualRate: 0.1, days: 73, startDate: '2027-01-01', daily: true }).interestCents).toBeGreaterThan(100000);
  });
});

describe('cuentas a pagos desde Excel', () => {
  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  const rows: unknown[][] = [
    ['Mis pagos'],
    ['Desliza a la derecha'],
    ['Playa', null, null, null, null, 'Sofá', null, null, null, null, 'Vacía'],
    ['Total', 9000, null, null, null, 'Total', 6000],
    ['Abonado', 4000, null, null, null, 'Abonado', 500],
    ['Falta', 5000, null, null, null, 'Falta', 5500],
    [],
    ['Compra', 'Monto', 'Quién', 'Ha pagado', null, 'Compra', 'Monto', 'Quién', 'Ha pagado', null, 'Compra', 'Monto', 'Quién'],
    ['Hotel', 6000, 'Luz', 3000, null, 'Sofá', 6000, 'Luz', 0, null, null, null, 'Luz'],
    ['Avión', 3000, 'Teo', 1000],
    [],
    ['Fecha', 'Abono', 'Quién', 'Falta', null, 'Fecha', 'Abono', 'Quién', 'Falta', null, 'Fecha', 'Abono', 'Quién'],
    [d('2026-09-16'), 3000, 'Luz', 6000, null, d('2026-11-28'), 500],
    [d('2026-09-28'), 1000, 'Teo', 5000],
  ];
  it('lee varios bloques lado a lado y se salta los vacíos', () => {
    const pots = findPots([{ name: 'Pagos', rows }]);
    expect(pots.map((p) => [p.name, p.totalCents, p.paidCents])).toEqual([['Playa', 900000, 400000], ['Sofá', 600000, 50000]]);
    expect(pots[0]!.people).toEqual(['Luz', 'Teo']);
    expect(pots[0]!.payments[1]).toEqual({ cents: 100000, date: '2026-09-28', who: 'Teo' });
    expect(pots[1]!.payments[0]!.who).toBeNull();
  });
});
