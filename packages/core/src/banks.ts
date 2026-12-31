import { INSTITUTION_MAP, LIABILITY_TYPES } from './institutions';
import type { ISODate } from './dates';
import type { Account, Goal, Transaction } from './schemas';

/** Un banco o app (BBVA, Nu, Mercado Pago, efectivo…) con sus cuentas. */
export interface BankGroup {
  /** Id de la institución o `acc:<id>` si la cuenta no tiene banco. */
  key: string;
  name: string;
  color: string;
  accounts: Array<{ account: Account; balanceCents: number }>;
  /** Lo que tienes ahí (débito, ahorro, efectivo…). */
  haveCents: number;
  /** Lo que debes ahí (tarjetas de crédito, préstamos). */
  owedCents: number;
  /** En el periodo: lo que te entró (sueldo, depósitos de otros). */
  inCents: number;
  /** En el periodo: lo que utilizaste o pagaste con esas cuentas. */
  spentCents: number;
  /** En el periodo: lo que llegó desde otro banco tuyo. */
  movedInCents: number;
  /** En el periodo: lo que mandaste a otro banco tuyo, a un apartado o a tu tarjeta. */
  movedOutCents: number;
}

export type FlowKind = 'transfer' | 'withdrawal' | 'card' | 'saving' | 'investment';

/** Dinero que moviste de una cuenta tuya a otra en el periodo (sumado). */
export interface MoneyFlow {
  fromAccountId: string;
  /** null: a un apartado sin cuenta (meta) o fuera de tus cuentas. */
  toAccountId: string | null;
  fromName: string;
  toName: string;
  kind: FlowKind;
  amountCents: number;
  count: number;
  lastDate: ISODate;
}

export interface BankDashboard {
  groups: BankGroup[];
  flows: MoneyFlow[];
  haveCents: number;
  owedCents: number;
  /** Total movido entre tus cuentas en el periodo. */
  movedCents: number;
}

const IN_KINDS = new Set<Transaction['kind']>(['income', 'loan_received', 'loan_collected']);
const OUT_KINDS = new Set<Transaction['kind']>(['expense', 'loan_given', 'loan_repaid', 'tanda']);
const MOVE_KINDS = new Set<Transaction['kind']>(['transfer', 'debt_payment', 'investment']);

export function bankKey(a: Pick<Account, 'id' | 'institution' | 'type'>): string {
  if (a.type === 'cash') return 'cash';
  return a.institution && INSTITUTION_MAP[a.institution] ? a.institution : `acc:${a.id}`;
}

function flowKind(t: Transaction, to: Account | undefined): FlowKind {
  if (t.kind === 'debt_payment' || (to && LIABILITY_TYPES.has(to.type))) return 'card';
  if (t.kind === 'investment' || to?.type === 'investment') return 'investment';
  if (t.autoSave || t.goalId || to?.type === 'savings') return 'saving';
  if (to?.type === 'cash') return 'withdrawal';
  return 'transfer';
}

/**
 * Tu dinero por banco o app: cuánto tienes (o debes) en cada uno y lo que se
 * movió entre ellos en el periodo.
 */
export function bankDashboard(p: {
  accounts: Account[];
  transactions: Transaction[];
  balances: Record<string, number>;
  from: ISODate;
  to: ISODate;
  goals?: Pick<Goal, 'id' | 'name'>[];
}): BankDashboard {
  const byId = new Map(p.accounts.map((a) => [a.id, a]));
  const groups = new Map<string, BankGroup>();
  const visible = p.accounts.filter((a) => !a.archived || (p.balances[a.id] ?? 0) !== 0);
  for (const a of visible) {
    const key = bankKey(a);
    let g = groups.get(key);
    if (!g) {
      const inst = INSTITUTION_MAP[key];
      g = {
        key,
        name: key === 'cash' ? 'Efectivo' : (inst?.name ?? a.name),
        color: inst?.color ?? a.color,
        accounts: [],
        haveCents: 0,
        owedCents: 0,
        inCents: 0,
        spentCents: 0,
        movedInCents: 0,
        movedOutCents: 0,
      };
      groups.set(key, g);
    }
    const bal = p.balances[a.id] ?? 0;
    g.accounts.push({ account: a, balanceCents: bal });
    if (LIABILITY_TYPES.has(a.type)) g.owedCents += Math.max(0, -bal);
    else g.haveCents += bal;
  }
  const groupOf = (id: string | null | undefined) => {
    const a = id ? byId.get(id) : undefined;
    return a ? groups.get(bankKey(a)) : undefined;
  };

  const goalName = new Map((p.goals ?? []).map((g) => [g.id, g.name]));
  const flows = new Map<string, MoneyFlow>();
  let moved = 0;
  for (const t of p.transactions) {
    if (t.date < p.from || t.date > p.to) continue;
    const amount = t.amountMxnCents;
    if (IN_KINDS.has(t.kind)) {
      const g = groupOf(t.accountId);
      if (g) g.inCents += amount;
      continue;
    }
    if (OUT_KINDS.has(t.kind)) {
      const g = groupOf(t.accountId);
      if (g) g.spentCents += amount;
      continue;
    }
    if (!MOVE_KINDS.has(t.kind) || !t.accountId) continue;
    const fromAcc = byId.get(t.accountId);
    if (!fromAcc) continue;
    const toAcc = t.toAccountId ? byId.get(t.toAccountId) : undefined;
    const fromG = groupOf(t.accountId);
    const toG = toAcc ? groupOf(toAcc.id) : undefined;
    // Dentro del mismo banco (Nu → Cajita Nu) no cambia cuánto tienes ahí.
    if (fromG && fromG !== toG) {
      fromG.movedOutCents += amount;
      if (toG) toG.movedInCents += amount;
    }
    moved += amount;
    const toKey = toAcc ? toAcc.id : t.goalId ? `g:${t.goalId}` : 'out';
    const key = `${fromAcc.id}>${toKey}`;
    const f = flows.get(key);
    if (f) {
      f.amountCents += amount;
      f.count += 1;
      if (t.date > f.lastDate) f.lastDate = t.date;
    } else
      flows.set(key, {
        fromAccountId: fromAcc.id,
        toAccountId: toAcc?.id ?? null,
        fromName: fromAcc.name,
        toName: toAcc
          ? toAcc.name
          : t.goalId
            ? `Meta “${goalName.get(t.goalId) ?? 'apartado'}”`
            : 'Fuera de tus cuentas',
        kind: flowKind(t, toAcc),
        amountCents: amount,
        count: 1,
        lastDate: t.date,
      });
  }

  const list = [...groups.values()].sort(
    (a, b) =>
      b.haveCents - a.haveCents || b.owedCents - a.owedCents || a.name.localeCompare(b.name),
  );
  for (const g of list)
    g.accounts.sort((a, b) => Math.abs(b.balanceCents) - Math.abs(a.balanceCents));
  return {
    groups: list,
    flows: [...flows.values()].sort((a, b) => b.amountCents - a.amountCents),
    haveCents: list.reduce((s, g) => s + Math.max(0, g.haveCents), 0),
    owedCents: list.reduce((s, g) => s + g.owedCents, 0),
    movedCents: moved,
  };
}

export const FLOW_KIND_LABEL: Record<FlowKind, string> = {
  transfer: 'Traspaso',
  withdrawal: 'Retiro',
  card: 'Pago de tarjeta',
  saving: 'Apartado',
  investment: 'Inversión',
};
