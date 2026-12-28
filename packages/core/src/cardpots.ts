import { LIABILITY_TYPES } from './institutions';
import { allocateCents } from './money';
import type { Account, CardPot, CardPotMember, Transaction } from './schemas';

/**
 * "¿Quién debe qué?": el banco da un solo saldo por tarjeta; aquí se reparte entre
 * personas ("lo de mi hijo") y proyectos ("Viaje a Japón"), con los abonos de cada quien,
 * hasta que lo repartido cuadra con lo que dice el banco.
 */

const PAYMENT_KINDS = new Set<Transaction['kind']>(['debt_payment', 'transfer', 'loan_collected', 'income']);

/** Compra hecha con tarjeta (o crédito). */
export function isCardCharge(tx: Pick<Transaction, 'kind' | 'accountId'>, accounts: Account[]): boolean {
  if (tx.kind !== 'expense' || !tx.accountId) return false;
  const a = accounts.find((x) => x.id === tx.accountId);
  return !!a && LIABILITY_TYPES.has(a.type);
}

/** Cuánto te toca a ti de una compra de esta parte. */
export function myPotShare(pot: Pick<CardPot, 'members'>, amountCents: number): number {
  const parts = allocateCents(amountCents, pot.members.map((m) => m.weight));
  return pot.members.reduce((s, m, i) => s + (m.isMe ? (parts[i] ?? 0) : 0), 0);
}

/**
 * Pone (o quita, con null) una compra en una parte. Solo lo que te toca cuenta como gasto
 * tuyo. Los gastos divididos o "de los dos" conservan su propia forma de repartirse.
 */
export function assignToPot<T extends Transaction>(tx: T, pot: CardPot | null, ownSplit = false): T {
  const { cardPotId: prev, cardPotMemberId: _m, ...rest } = tx;
  const next = { ...rest } as T;
  const keepShare = !!tx.splitId || ownSplit;
  if (!keepShare && prev) delete next.myShareCents;
  if (!pot) return next;
  next.cardPotId = pot.id;
  if (!keepShare) {
    const mine = myPotShare(pot, tx.amountMxnCents);
    if (mine !== tx.amountMxnCents) next.myShareCents = mine;
    else delete next.myShareCents;
  }
  return next;
}

/** La parte ligada al viaje de esta compra, si se pagó con tarjeta. */
export function potForTripCharge(tx: Transaction, pots: CardPot[], accounts: Account[]): CardPot | null {
  if (!tx.tripId || !isCardCharge(tx, accounts)) return null;
  return pots.find((p) => p.tripId === tx.tripId && !p.archived) ?? null;
}

export interface PotMemberSummary {
  member: CardPotMember;
  shareCents: number;
  paidCents: number;
  /** + le falta · − pagó de más */
  owesCents: number;
}

export interface PotSummary {
  pot: CardPot;
  charges: Transaction[];
  payments: Transaction[];
  totalCents: number;
  paidCents: number;
  /** + falta · − se pagó de más */
  owedCents: number;
  members: PotMemberSummary[];
  /** Lo que falta en cada tarjeta. */
  byCard: Record<string, number>;
}

export function potSummary(pot: CardPot, transactions: Transaction[], accounts: Account[]): PotSummary {
  const liability = new Set(accounts.filter((a) => LIABILITY_TYPES.has(a.type)).map((a) => a.id));
  const own = transactions.filter((t) => t.cardPotId === pot.id);
  const newest = (a: Transaction, b: Transaction) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
  const charges = own.filter((t) => t.kind === 'expense').sort(newest);
  const payments = own.filter((t) => PAYMENT_KINDS.has(t.kind)).sort(newest);
  const totalCents = pot.openingCents + charges.reduce((s, t) => s + t.amountMxnCents, 0);
  const paidCents = payments.reduce((s, t) => s + t.amountMxnCents, 0);

  const shares = pot.members.map(() => 0);
  const add = (cents: number) =>
    allocateCents(cents, pot.members.map((m) => m.weight)).forEach((c, i) => (shares[i] = (shares[i] ?? 0) + c));
  // Compra por compra, igual que "tu parte" en cada gasto: así nunca difieren por un centavo.
  add(pot.openingCents);
  for (const t of charges) add(t.amountMxnCents);
  const fallback = pot.members.find((m) => m.isMe) ?? pot.members[0]!;
  const paidBy: Record<string, number> = {};
  for (const t of payments) {
    const id = pot.members.some((m) => m.id === t.cardPotMemberId) ? t.cardPotMemberId! : fallback.id;
    paidBy[id] = (paidBy[id] ?? 0) + t.amountMxnCents;
  }
  const members = pot.members.map((member, i) => {
    const shareCents = shares[i] ?? 0;
    const paid = paidBy[member.id] ?? 0;
    return { member, shareCents, paidCents: paid, owesCents: shareCents - paid };
  });

  // ¿En qué tarjeta está lo que falta?
  const byCard: Record<string, number> = {};
  const move = (id: string | null | undefined, cents: number) => {
    if (id && cents) byCard[id] = (byCard[id] ?? 0) + cents;
  };
  const firstCard = charges.find((t) => t.accountId && liability.has(t.accountId))?.accountId ?? null;
  const home = pot.accountId ?? firstCard;
  move(home, pot.openingCents);
  for (const t of charges) if (t.accountId && liability.has(t.accountId)) move(t.accountId, t.amountMxnCents);
  for (const t of payments) {
    const card = [t.toAccountId, t.accountId].find((id) => id && liability.has(id));
    // Si te lo dieron a ti (no a la tarjeta), deja de ser suyo y pasa a ser tuyo.
    move(card ?? home, -t.amountMxnCents);
  }
  return { pot, charges, payments, totalCents, paidCents, owedCents: totalCents - paidCents, members, byCard };
}

export interface CardBreakdown {
  account: Account;
  owedCents: number;
  parts: Array<{ pot: CardPot; cents: number }>;
  /** Lo que nadie más debe: compras tuyas o sin repartir. Negativo = repartiste más de lo que se debe. */
  restCents: number;
  limitCents: number;
  availableCents: number;
}

export interface PersonOwes {
  key: string;
  name: string;
  isMe: boolean;
  uid?: string;
  cents: number;
  items: Array<{ potId: string; name: string; cents: number }>;
}

export interface CardPotsOverview {
  owedCents: number;
  /** Lo que te toca a ti: tu parte de cada cosa más lo que no se ha repartido. */
  mineCents: number;
  othersCents: number;
  cards: CardBreakdown[];
  pots: PotSummary[];
  people: PersonOwes[];
}

export function cardPotsOverview(p: {
  accounts: Account[];
  balances: Record<string, number>;
  pots: CardPot[];
  transactions: Transaction[];
}): CardPotsOverview {
  const pots = p.pots.map((pot) => potSummary(pot, p.transactions, p.accounts));
  const cards: CardBreakdown[] = p.accounts
    .filter((a) => a.type === 'credit' && !a.archived)
    .map((account) => {
      const owedCents = -(p.balances[account.id] ?? 0);
      const parts = pots
        .map((s) => ({ pot: s.pot, cents: s.byCard[account.id] ?? 0 }))
        .filter((x) => x.cents !== 0)
        .sort((a, b) => b.cents - a.cents);
      const limitCents = account.credit?.limitCents ?? 0;
      return {
        account,
        owedCents,
        parts,
        restCents: owedCents - parts.reduce((s, x) => s + x.cents, 0),
        limitCents,
        availableCents: Math.max(0, limitCents - Math.max(0, owedCents)),
      };
    })
    .sort((a, b) => b.owedCents - a.owedCents);

  const people = new Map<string, PersonOwes>();
  for (const s of pots) {
    for (const m of s.members) {
      const key = m.member.isMe ? 'me' : (m.member.uid ?? m.member.name.trim().toLowerCase());
      let person = people.get(key);
      if (!person) {
        person = { key, name: m.member.isMe ? 'Tú' : m.member.name.trim(), isMe: m.member.isMe, uid: m.member.uid, cents: 0, items: [] };
        people.set(key, person);
      }
      person.cents += m.owesCents;
      if (m.owesCents) person.items.push({ potId: s.pot.id, name: s.pot.name, cents: m.owesCents });
    }
  }
  const owedCents = cards.reduce((s, c) => s + Math.max(0, c.owedCents), 0);
  const list = [...people.values()].filter((x) => x.items.length).sort((a, b) => b.cents - a.cents);
  const othersCents = list.filter((x) => !x.isMe).reduce((s, x) => s + x.cents, 0);
  return { owedCents, othersCents, mineCents: owedCents - othersCents, cards, pots, people: list };
}
