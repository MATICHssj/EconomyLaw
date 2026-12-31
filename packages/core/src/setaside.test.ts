import { describe, expect, it } from 'vitest';
import { cardMoney, cardPartsOf, cardPotsOverview, cardWayOf, findPots, owesMessage, potPlan, potSummary, setAsides } from './cardpots';
import { yearReview, yearsWithData } from './year';
import { computeBalances } from './balances';
import { fixedTerm } from './growth';
import { isSum, sumExpression } from './money';
import { AccountSchema, CardPotSchema, InstallmentPlanSchema, TransactionSchema, type Transaction } from './schemas';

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
  return setAsides(cardMoney(cardPotsOverview({ accounts, balances, pots, transactions: txs }), { accounts, balances }))[0]!;
};

describe('dinero apartado para la tarjeta', () => {
  it('cuadra cuando lo apartado más lo que falta de cada quien da el saldo', () => {
    expect(run([])).toMatchObject({ haveCents: 200000, laterCents: 150000, gapCents: 0 });
  });
  it('una compra nueva pide apartar ese dinero', () => {
    expect(run([tx({ kind: 'expense', accountId: 'azul', amountCents: 12000 })]).gapCents).toBe(12000);
  });
  it('si un abono llega a la cuenta apartada, sigue cuadrando', () => {
    const t = tx({ kind: 'loan_collected', accountId: 'ap', amountCents: 50000, cardPotId: 'sofa', cardPotMemberId: 'l' });
    expect(run([t])).toMatchObject({ haveCents: 250000, laterCents: 100000, gapCents: 0 });
  });
  it('pagar la tarjeta desde lo apartado no la descuadra', () => {
    expect(run([tx({ kind: 'debt_payment', accountId: 'ap', toAccountId: 'azul', amountCents: 80000 })]).gapCents).toBe(0);
  });
  it('sin cuenta elegida no estorba', () => {
    const only = [saved, { ...card, setAsideAccountId: undefined }];
    const balances = computeBalances(only, []);
    const o = cardPotsOverview({ accounts: only, balances, pots: [], transactions: [] });
    expect(setAsides(cardMoney(o, { accounts: only, balances }))).toEqual([]);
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

describe('terminar a tiempo y cobrar', () => {
  const two = CardPotSchema.parse({ ...pot, dueDate: '2027-04-10', members: [{ id: 'l', name: 'Luz' }, { id: 't', name: 'Teo' }] });
  it('dice cuánto toca al mes', () => {
    const s = potSummary(two, [], accounts);
    expect(potPlan(s, '2027-01-05')).toMatchObject({ months: 3, perMonthCents: 50000, late: false });
    expect(potPlan(s, '2027-01-05')!.members.map((m) => m.perMonthCents)).toEqual([25000, 25000]);
    expect(potPlan(s, '2027-05-01')).toMatchObject({ months: 1, late: true, perMonthCents: 150000 });
    expect(potPlan(potSummary(pot, [], accounts), '2027-01-05')).toBeNull();
  });
  it('arma el mensaje con lo que falta', () => {
    const items = [{ potId: 'a', name: 'Sofá', cents: 150000 }, { potId: 'b', name: 'Viaje', cents: -20000 }];
    expect(owesMessage({ name: 'Luz', items })).toBe('Hola, Luz. Te paso cómo vamos:\n• Sofá: faltan $1,500\n• Viaje: a tu favor $200\nTotal: $1,300');
  });
});

describe('tu año', () => {
  const e = (date: string, amountCents: number, categoryId = 'food') => tx({ kind: 'expense', date, amountCents, categoryId });
  const list = [e('2025-03-02', 40000), e('2026-01-10', 10000), e('2026-02-10', 30000, 'home'), tx({ kind: 'income', date: '2026-02-01', amountCents: 100000, categoryId: 'salary' }), e('2026-12-31', 5000), e('2027-01-15', 9900)];
  it('suma el año, sus meses y lo compara con el anterior', () => {
    const y = yearReview(list, [], 2026, '2027-01-02');
    expect(y).toMatchObject({ incomeCents: 100000, spentCents: 45000, savedCents: 55000, averageSpentCents: 15000, spentChangeCents: 5000 });
    expect(y.highest).toMatchObject({ key: '2026-02', spentCents: 30000 });
    expect(y.lowest).toMatchObject({ key: '2026-12' });
    expect(y.top[0]).toMatchObject({ categoryId: 'home', cents: 30000 });
  });
  it('no cuenta lo que todavía no pasa', () => {
    expect(yearReview(list, [], 2027, '2027-01-02').spentCents).toBe(0);
    expect(yearsWithData(list, '2026-12-31')).toEqual([2026, 2025]);
  });
});

describe('¿dónde está el dinero?', () => {
  it('pone cada peso del saldo en su lugar', () => {
    const c = acc({
      id: 'roja',
      name: 'Roja',
      type: 'credit',
      openingBalanceCents: -1000000,
      setAsideAccountId: 'ap',
      pendingMoves: [{ id: 'm', who: 'Teo', cents: 30000, note: 'gasolina', date: '2027-01-02' }],
    });
    const list = [saved, c];
    const tv = CardPotSchema.parse({ id: 'tv', name: 'Tele', kind: 'person', accountId: 'roja', openingCents: 600000, members: [{ id: 'a', name: 'Ana' }], createdAt: at });
    const trip = CardPotSchema.parse({ id: 'v', name: 'Viaje', accountId: 'roja', openingCents: 100001, members: [{ id: 'yo', name: 'Yo', isMe: true }, { id: 'l', name: 'Luz' }], createdAt: at });
    const plan = InstallmentPlanSchema.parse({ id: 'p', description: 'Silla', totalCents: 60000, months: 6, accountId: 'roja', startDate: '2026-12-15', createdAt: at });
    const balances = computeBalances(list, []);
    const o = cardPotsOverview({ accounts: list, balances, pots: [tv, trip], transactions: [] });
    const [g] = cardMoney(o, { accounts: list, balances, plans: [plan], today: '2027-01-02' });
    expect(g).toMatchObject({ owedCents: 1000000, haveCents: 200000, pendingCents: 30000 });
    expect(g!.othersCents + g!.mineCents).toBe(600000 + 100001 + 50000);
    expect(g!.others.map((x) => x.name)).toEqual(['Ana: Tele', 'Luz: Viaje']);
    expect(g!.mine.map((x) => x.name)).toEqual(['Viaje', 'Silla (a meses)']);
    expect(g!.leftCents).toBe(1000000 - 200000 - 30000 - 750001);
  });
  it('cada quien elige qué partes ve', () => {
    expect(cardWayOf(cardPartsOf([]))).toBe('people');
    expect(cardPartsOf(['where', 'inventada', 'cards'])).toEqual(['where', 'cards']);
    expect(cardWayOf(['cards', 'where'])).toBeNull();
  });
});
