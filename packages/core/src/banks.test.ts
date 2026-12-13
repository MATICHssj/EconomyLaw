import { describe, expect, it } from 'vitest';
import {
  bankDashboard,
  computeBalances,
  generateDemoData,
  type Account,
  type Transaction,
} from './index';

const acc = (p: Partial<Account> & Pick<Account, 'id' | 'name' | 'type'>): Account => ({
  currency: 'MXN',
  openingBalanceCents: 0,
  color: '#64748b',
  icon: '💳',
  archived: false,
  aliases: [],
  createdAt: '2026-01-01',
  ...p,
});
let n = 0;
const tx = (p: Partial<Transaction> & Pick<Transaction, 'kind' | 'amountCents'>): Transaction => ({
  id: `t${n++}`,
  currency: 'MXN',
  amountMxnCents: p.amountCents,
  accountId: 'bbva',
  categoryId: null,
  tags: [],
  description: '',
  date: '2026-12-05',
  createdAt: '2026-12-05T10:00:00Z',
  updatedAt: '2026-12-05T10:00:00Z',
  source: 'app',
  status: 'cleared',
  reconciled: false,
  attachments: [],
  ...p,
});

describe('tu dinero por banco', () => {
  const accounts = [
    acc({
      id: 'bbva',
      name: 'BBVA Débito',
      type: 'debit',
      institution: 'bbva',
      openingBalanceCents: 1000000,
    }),
    acc({
      id: 'cash',
      name: 'Efectivo',
      type: 'cash',
      institution: 'cash',
      openingBalanceCents: 50000,
    }),
    acc({ id: 'nu', name: 'Tarjeta Nu', type: 'credit', institution: 'nu' }),
    acc({
      id: 'cajita',
      name: 'Cajita Nu',
      type: 'savings',
      institution: 'nu',
      openingBalanceCents: 200000,
    }),
    acc({ id: 'mio', name: 'Alcancía', type: 'cash', openingBalanceCents: 3000 }),
  ];
  const txs = [
    tx({ kind: 'income', amountCents: 1450000, categoryId: 'salary' }),
    tx({ kind: 'transfer', amountCents: 200000, toAccountId: 'cash' }),
    tx({ kind: 'transfer', amountCents: 100000, toAccountId: 'cash', date: '2026-12-10' }),
    tx({ kind: 'expense', amountCents: 80000, accountId: 'nu', categoryId: 'groceries' }),
    tx({ kind: 'debt_payment', amountCents: 80000, toAccountId: 'nu' }),
    tx({ kind: 'transfer', amountCents: 50000, accountId: 'nu', toAccountId: 'cajita' }),
    tx({
      kind: 'transfer',
      amountCents: 30000,
      toAccountId: null,
      goalId: 'g1',
      autoSave: 'paysplit',
    }),
    // Fuera del periodo: no cuenta.
    tx({ kind: 'transfer', amountCents: 999900, toAccountId: 'cash', date: '2026-11-30' }),
  ];
  const d = bankDashboard({
    accounts,
    transactions: txs,
    balances: computeBalances(accounts, txs),
    from: '2026-12-01',
    to: '2026-12-31',
    goals: [{ id: 'g1', name: 'Viajes' }],
  });

  it('agrupa por banco: el efectivo junto y las dos cuentas de Nu juntas', () => {
    expect(d.groups.map((g) => g.name)).toEqual(['Efectivo', 'BBVA', 'Nu']);
    const nu = d.groups.find((g) => g.key === 'nu')!;
    expect(nu.accounts.map((a) => a.account.id).sort()).toEqual(['cajita', 'nu']);
    expect(nu.owedCents).toBe(50000);
    expect(nu.haveCents).toBe(250000);
    // Lo que pasa dentro de Nu no cuenta como movido entre bancos.
    expect(nu.movedInCents).toBe(80000);
    expect(nu.movedOutCents).toBe(0);
    const bbva = d.groups.find((g) => g.key === 'bbva')!;
    expect(bbva).toMatchObject({ inCents: 1450000, movedOutCents: 410000, spentCents: 0 });
  });

  it('suma lo que mueves de una cuenta a otra y dice qué fue', () => {
    expect(d.flows.map((f) => [f.fromName, f.toName, f.kind, f.amountCents, f.count])).toEqual([
      ['BBVA Débito', 'Efectivo', 'withdrawal', 300000, 2],
      ['BBVA Débito', 'Tarjeta Nu', 'card', 80000, 1],
      ['Tarjeta Nu', 'Cajita Nu', 'saving', 50000, 1],
      ['BBVA Débito', 'Meta “Viajes”', 'saving', 30000, 1],
    ]);
    expect(d.flows[0]!.lastDate).toBe('2026-12-10');
    expect(d.movedCents).toBe(460000);
  });

  it('con los datos de ejemplo no truena y todo cuadra', () => {
    const demo = generateDemoData('2026-12-13', '2026-12-13T12:00:00.000Z');
    const bal = computeBalances(demo.accounts!, demo.transactions!);
    const r = bankDashboard({
      accounts: demo.accounts!,
      transactions: demo.transactions!,
      balances: bal,
      from: '2026-11-13',
      to: '2026-12-13',
    });
    expect(r.groups.length).toBeGreaterThan(2);
    expect(r.flows.length).toBeGreaterThan(0);
  });
});
