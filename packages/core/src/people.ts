import { allocateCents } from './money';
import type { DayWhose, Household, Loan, Split, Transaction } from './schemas';
import { isSpending, spendingAmount } from './balances';

// ——————————————————— Préstamos personales y gastos compartidos ———————————————————

export interface PersonBalance {
  person: string;
  /** + te deben, − les debes */
  netCents: number;
  items: Array<{ type: 'loan' | 'split'; id: string; description: string; amountCents: number }>;
}

/** Quién te debe y a quién le debes (préstamos + gastos compartidos sin pagar). */
export function balancesByPerson(loans: Loan[], splits: Split[]): PersonBalance[] {
  const map = new Map<string, PersonBalance>();
  const get = (name: string) => {
    const key = name.trim().toLowerCase();
    let pb = map.get(key);
    if (!pb) {
      pb = { person: name.trim(), netCents: 0, items: [] };
      map.set(key, pb);
    }
    return pb;
  };
  for (const l of loans) {
    if (l.closed) continue;
    const pending = l.amountCents - l.paidCents;
    if (pending <= 0) continue;
    const sign = l.direction === 'lent' ? 1 : -1;
    const pb = get(l.person);
    pb.netCents += sign * pending;
    pb.items.push({ type: 'loan', id: l.id, description: l.note || (sign > 0 ? 'Préstamo' : 'Te prestó'), amountCents: sign * pending });
  }
  for (const s of splits) {
    for (const p of s.participants) {
      if (p.isMe || p.paid) continue;
      const pb = get(p.name);
      pb.netCents += p.shareCents;
      pb.items.push({ type: 'split', id: s.id, description: s.description, amountCents: p.shareCents });
    }
  }
  return [...map.values()].filter((p) => p.netCents !== 0).sort((a, b) => Math.abs(b.netCents) - Math.abs(a.netCents));
}

/** Busca el préstamo abierto más antiguo con esa persona (para "Juan me pagó 200"). */
export function findOpenLoan(loans: Loan[], person: string, direction: 'lent' | 'borrowed'): Loan | undefined {
  const p = person.trim().toLowerCase();
  return loans
    .filter((l) => !l.closed && l.direction === direction && l.person.trim().toLowerCase() === p && l.paidCents < l.amountCents)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
}

// ——————————————————— Modo pareja / familia: "cuentas claras" ———————————————————

export interface CoupleBalance {
  totalSharedCents: number;
  members: Array<{ uid: string; name: string; paidCents: number; fairShareCents: number; diffCents: number }>;
  /** Transferencia sugerida para quedar a mano. */
  settlement: { fromUid: string; toUid: string; amountCents: number } | null;
}

/** Cuánto le toca a cada integrante de lo compartido (mismo orden que members). */
export function splitWeights(household: Household): number[] {
  const members = household.members;
  const provider = household.providerUid && members.includes(household.providerUid) ? household.providerUid : members[0];
  return members.map((m) => {
    switch (household.splitMode) {
      case 'income':
      case 'custom':
        return Math.max(0, household.weights[m] ?? 1);
      case 'one_provider':
        // Quien pone el dinero cubre todo lo compartido.
        return m === provider ? 1 : 0;
      default:
        return 1;
    }
  });
}

/**
 * Lo que te toca de un gasto del hogar: completo si es solo tuyo, nada si es solo de tu
 * pareja y tu parte (50/50, según ingreso…) si es de los dos. En "fondo común" los gastos
 * de los dos salen del fondo, no de tu bolsillo.
 */
export function myShareOf(t: Transaction, household: Household, uid: string | null | undefined): number {
  if (!isSpending(t)) return 0;
  const amount = spendingAmount(t);
  if (t.sharedFor) return t.sharedFor === uid ? amount : 0;
  if (household.splitMode === 'fund') return 0;
  const i = uid ? household.members.indexOf(uid) : -1;
  if (i < 0) return 0;
  return allocateCents(amount, splitWeights(household))[i] ?? 0;
}

/** ¿Cómo viene marcado un gasto nuevo ese día? (lo normal o lo que eligieron para hoy). */
export function whoseForDate(household: Pick<Household, 'usualWhose' | 'dayWhose'> | null | undefined, date: string): DayWhose {
  if (!household) return 'mine';
  if (household.dayWhose?.date === date) return household.dayWhose.whose;
  return household.usualWhose ?? 'mine';
}

/**
 * Compara lo que cada quien pagó de los gastos comunes contra lo que "le toca"
 * (50/50, proporcional al ingreso o personalizado).
 */
export function coupleBalance(household: Household, sharedTransactions: Transaction[]): CoupleBalance {
  const members = household.members;
  const spending = sharedTransactions.filter((t) => isSpending(t));
  const total = spending.reduce((s, t) => s + t.amountMxnCents, 0);
  const paid: Record<string, number> = Object.fromEntries(members.map((m) => [m, 0]));
  // Lo que es solo de una persona (p. ej. "te pagué tu cena") le toca completo a ella.
  const onlyFor: Record<string, number> = Object.fromEntries(members.map((m) => [m, 0]));
  let splitTotal = 0;
  for (const t of spending) {
    const who = t.paidBy && t.paidBy in paid ? t.paidBy : t.createdBy;
    const payer = who && who in paid ? who : members[0]!;
    paid[payer] = (paid[payer] ?? 0) + t.amountMxnCents;
    if (t.sharedFor && t.sharedFor in onlyFor) onlyFor[t.sharedFor] = onlyFor[t.sharedFor]! + t.amountMxnCents;
    else splitTotal += t.amountMxnCents;
  }
  const shares = allocateCents(splitTotal, splitWeights(household));
  const rows = members.map((uid, i) => {
    const fair = (shares[i] ?? 0) + (onlyFor[uid] ?? 0);
    return {
      uid,
      name: household.memberNames[uid] ?? 'Integrante',
      paidCents: paid[uid] ?? 0,
      fairShareCents: fair,
      diffCents: (paid[uid] ?? 0) - fair,
    };
  });
  let settlement: CoupleBalance['settlement'] = null;
  // "Todo es de los dos" y "fondo común": no se llevan cuentas de quién le debe a quién.
  const tracksDebts = household.splitMode !== 'pooled' && household.splitMode !== 'fund';
  if (rows.length >= 2 && tracksDebts) {
    const sorted = [...rows].sort((a, b) => a.diffCents - b.diffCents);
    const debtor = sorted[0]!;
    const creditor = sorted[sorted.length - 1]!;
    const amount = Math.min(-debtor.diffCents, creditor.diffCents);
    if (amount > 0) settlement = { fromUid: debtor.uid, toUid: creditor.uid, amountCents: amount };
  }
  return { totalSharedCents: total, members: rows, settlement };
}

/** Etiqueta con la que se marcan las aportaciones al fondo común. */
export const FUND_TAG = 'aporte';

export interface HouseholdMonth extends CoupleBalance {
  mode: Household['splitMode'];
  /** Fondo común: aportado por cada quien, lo acordado y el saldo del fondo. */
  fund: {
    byMember: Array<{ uid: string; name: string; contributedCents: number; targetCents: number; missingCents: number }>;
    contributedCents: number;
    spentCents: number;
    balanceCents: number;
  } | null;
}

/** Resumen del mes del hogar según cómo se organizan con el dinero. */
export function householdMonth(household: Household, sharedTransactions: Transaction[]): HouseholdMonth {
  const base = coupleBalance(household, sharedTransactions);
  if (household.splitMode !== 'fund') return { ...base, mode: household.splitMode, fund: null };
  const contributions = sharedTransactions.filter((t) => t.kind === 'income' && t.tags.includes(FUND_TAG));
  const byMember = household.members.map((uid) => {
    const contributedCents = contributions
      .filter((t) => (t.paidBy ?? t.createdBy) === uid)
      .reduce((s, t) => s + t.amountMxnCents, 0);
    const targetCents = household.fundTargets?.[uid] ?? 0;
    return {
      uid,
      name: household.memberNames[uid] ?? 'Integrante',
      contributedCents,
      targetCents,
      missingCents: Math.max(0, targetCents - contributedCents),
    };
  });
  const contributedCents = byMember.reduce((s, m) => s + m.contributedCents, 0);
  return {
    ...base,
    mode: 'fund',
    fund: {
      byMember,
      contributedCents,
      spentCents: base.totalSharedCents,
      balanceCents: contributedCents - base.totalSharedCents,
    },
  };
}
