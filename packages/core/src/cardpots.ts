import { LIABILITY_TYPES } from './institutions';
import { addMonths } from './dates';
import { allocateCents, formatMoney } from './money';
import { normalizeText } from './ids';
import { planStatus } from './installments';
import type { Account, CardPot, CardPotMember, InstallmentPlan, PendingMove, Transaction } from './schemas';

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

// ——————————————————— Terminar a tiempo y cobrar ———————————————————

export interface PotPlan {
  dueDate: string;
  late: boolean;
  /** Pagos mensuales que caben de aquí a la fecha (mínimo 1). */
  months: number;
  perMonthCents: number;
  members: Array<{ member: CardPotMember; perMonthCents: number }>;
}

/** Cuánto hay que abonar cada mes para terminar en la fecha que eligieron. */
export function potPlan(s: PotSummary, today: string): PotPlan | null {
  const dueDate = s.pot.dueDate;
  if (!dueDate || s.owedCents <= 0) return null;
  let months = 0;
  while (months < 600 && addMonths(today, months + 1) <= dueDate) months++;
  months = Math.max(1, months);
  const each = (cents: number) => Math.ceil(Math.max(0, cents) / months);
  return {
    dueDate,
    late: dueDate < today,
    months,
    perMonthCents: each(s.owedCents),
    members: s.members.filter((m) => m.owesCents > 0).map((m) => ({ member: m.member, perMonthCents: each(m.owesCents) })),
  };
}

/** Mensaje amable para mandarle a alguien lo que le falta. */
export function owesMessage(p: Pick<PersonOwes, 'name' | 'items'>): string {
  const items = p.items.filter((i) => i.cents > 0);
  const extra = p.items.filter((i) => i.cents < 0);
  const total = p.items.reduce((s, i) => s + i.cents, 0);
  return [
    `Hola, ${p.name}. Te paso cómo vamos:`,
    ...items.map((i) => `• ${i.name}: faltan ${formatMoney(i.cents)}`),
    ...extra.map((i) => `• ${i.name}: a tu favor ${formatMoney(-i.cents)}`),
    ...(p.items.length > 1 ? [`Total: ${formatMoney(total)}`] : []),
  ].join('\n');
}

// ——————————————————— Dinero apartado para pagar la tarjeta ———————————————————

export interface MoneyItem {
  key: string;
  name: string;
  cents: number;
  potId?: string;
}

/**
 * ¿Dónde está el dinero de lo que se debe? Cada peso del saldo está en un lugar: ya apartado,
 * lo paga alguien más, lo pagas tú poco a poco, o sí está pero falta moverlo.
 */
export interface CardMoney {
  /** Cuenta donde se aparta; null = todavía no eliges una. */
  account: Account | null;
  cards: Account[];
  owedCents: number;
  haveCents: number;
  others: MoneyItem[];
  othersCents: number;
  mine: MoneyItem[];
  mineCents: number;
  pending: Array<PendingMove & { cardId: string }>;
  pendingCents: number;
  /** + falta ubicar o apartar · − sobra */
  leftCents: number;
}

const total = (list: Array<{ cents: number }>) => list.reduce((s, x) => s + x.cents, 0);

/** Las tarjetas que se pagan desde la misma cuenta van juntas; las demás, cada una por su lado. */
export function cardMoney(
  o: Pick<CardPotsOverview, 'cards' | 'pots'>,
  p: { accounts: Account[]; balances: Record<string, number>; plans?: InstallmentPlan[]; transactions?: Transaction[]; today?: string },
): CardMoney[] {
  const inPot = new Set((p.transactions ?? []).filter((t) => t.cardPotId && t.installmentPlanId).map((t) => t.installmentPlanId));
  const groups = new Map<string, CardMoney>();
  for (const c of o.cards) {
    const account =
      p.accounts.find((a) => a.id === c.account.setAsideAccountId && !a.archived && !LIABILITY_TYPES.has(a.type)) ?? null;
    const key = account?.id ?? c.account.id;
    let g = groups.get(key);
    if (!g) {
      g = {
        account,
        cards: [],
        owedCents: 0,
        haveCents: account ? (p.balances[account.id] ?? 0) : 0,
        others: [],
        othersCents: 0,
        mine: [],
        mineCents: 0,
        pending: [],
        pendingCents: 0,
        leftCents: 0,
      };
      groups.set(key, g);
    }
    g.cards.push(c.account);
    g.owedCents += c.owedCents;
    const add = (list: MoneyItem[], item: MoneyItem) => {
      const same = list.find((x) => x.key === item.key);
      if (same) same.cents += item.cents;
      else if (item.cents) list.push(item);
    };
    for (const part of c.parts) {
      const s = o.pots.find((x) => x.pot.id === part.pot.id);
      const others = (s?.members ?? []).filter((m) => !m.member.isMe && m.owesCents !== 0);
      const owed = s?.owedCents ?? 0;
      let rest = part.cents;
      // Si está en varias tarjetas, cada quien va en la misma proporción en todas.
      for (const m of others) {
        const cents = owed ? Math.round((part.cents * m.owesCents) / owed) : 0;
        rest -= cents;
        add(g.others, { key: `${part.pot.id}:${m.member.id}`, name: `${m.member.name}: ${part.pot.name}`, cents, potId: part.pot.id });
      }
      add(g.mine, { key: part.pot.id, name: part.pot.name, cents: rest, potId: part.pot.id });
    }
    // Tus compras a meses: solo lo que todavía no te cobran.
    if (p.today)
      for (const plan of p.plans ?? [])
        if (plan.accountId === c.account.id && !inPot.has(plan.id))
          add(g.mine, { key: `plan:${plan.id}`, name: `${plan.description} (a meses)`, cents: planStatus(plan, p.today).remainingCents });
    for (const m of c.account.pendingMoves ?? []) g.pending.push({ ...m, cardId: c.account.id });
  }
  for (const g of groups.values()) {
    g.others.sort((a, b) => b.cents - a.cents);
    g.mine.sort((a, b) => b.cents - a.cents);
    g.othersCents = total(g.others);
    g.mineCents = total(g.mine);
    g.pendingCents = total(g.pending);
    g.leftCents = g.owedCents - g.haveCents - g.othersCents - g.mineCents - g.pendingCents;
  }
  return [...groups.values()];
}

export interface SetAside {
  /** Cuenta donde se junta el dinero. */
  account: Account;
  cards: Account[];
  owedCents: number;
  haveCents: number;
  pendingCents: number;
  /** Lo que se paga poco a poco, tuyo o de alguien más: no hace falta apartarlo ya. */
  laterCents: number;
  /** + falta apartar · − sobra */
  gapCents: number;
}

/** Lo mismo, visto desde la cuenta donde apartas: ¿cuánto te falta juntar? */
export function setAsides(groups: CardMoney[]): SetAside[] {
  return groups.flatMap((g) =>
    g.account
      ? [
          {
            account: g.account,
            cards: g.cards,
            owedCents: g.owedCents,
            haveCents: g.haveCents,
            pendingCents: g.pendingCents,
            laterCents: g.othersCents + g.mineCents,
            gapCents: g.leftCents,
          },
        ]
      : [],
  );
}

// ——————————————————— Cómo llevas tus tarjetas ———————————————————

export const CARD_PARTS = {
  where: { label: '¿Dónde está el dinero?', hint: 'Lo que ya tienes, lo que paga alguien más, lo que pagas poco a poco y lo que falta mover.' },
  aside: { label: 'Dinero apartado', hint: 'Si lo que juntas alcanza para pagar.' },
  people: { label: 'Por persona', hint: 'Cuánto le falta a cada quien.' },
  pots: { label: 'Personas y cosas', hint: 'Viajes, compras y personas con sus abonos.' },
  cards: { label: 'Por tarjeta', hint: 'Lo que se debe en cada una y cuadrar con el banco.' },
  import: { label: 'Traer de mi Excel', hint: 'Cuentas a pagos que ya llevas en un archivo.' },
} as const;
export type CardPart = keyof typeof CARD_PARTS;

export const CARD_WAYS: Array<{ id: string; label: string; hint: string; parts: CardPart[] }> = [
  { id: 'simple', label: 'Solo mis tarjetas', hint: 'Lo que debes en cada una, sin repartir nada.', parts: ['cards'] },
  { id: 'people', label: 'Quién debe qué', hint: 'Repartes el saldo entre personas y cosas.', parts: ['aside', 'people', 'pots', 'cards', 'import'] },
  { id: 'where', label: '¿Dónde está el dinero?', hint: 'Cada peso que se debe: ya lo tienes, lo paga alguien más, lo pagas poco a poco o falta moverlo.', parts: ['where', 'cards'] },
  { id: 'mix', label: 'Combinación', hint: 'Dónde está el dinero y también cuánto lleva cada persona.', parts: ['where', 'people', 'pots', 'cards', 'import'] },
];

/** Las partes que ves, en tu orden. Sin elegir, sale "Quién debe qué". */
export function cardPartsOf(saved: string[]): CardPart[] {
  const mine = [...new Set(saved)].filter((x): x is CardPart => Object.hasOwn(CARD_PARTS, x));
  return mine.length ? mine : CARD_WAYS[1]!.parts;
}

/** ¿A cuál de las formas se parece? null = armada a tu gusto. */
export function cardWayOf(parts: CardPart[]): string | null {
  return CARD_WAYS.find((w) => w.parts.join() === parts.join())?.id ?? null;
}

/** Los cuatro lugares donde puede estar el dinero (se les puede cambiar el nombre). */
export const MONEY_PLACES = {
  have: 'Ya lo tengo',
  others: 'Lo paga alguien más',
  mine: 'Lo pago poco a poco',
  pending: 'Lo tengo, falta moverlo',
} as const;
export type MoneyPlace = keyof typeof MONEY_PLACES;

// ——————————————————— Traer "cuentas a pagos" de un Excel ———————————————————

export interface FoundPot {
  id: string;
  name: string;
  purchases: Array<{ what: string; cents: number }>;
  payments: Array<{ date: string | null; cents: number; who: string | null }>;
  /** Nombres que aparecen junto a las compras o los abonos. */
  people: string[];
  totalCents: number;
  paidCents: number;
}

const head = (v: unknown) => (typeof v === 'string' ? normalizeText(v) : '');
const IS_WHAT = /^(compra|compras|concepto|que|detalle|articulo|descripcion)$/;
const IS_AMOUNT = /^(monto|importe|precio|costo|total)$/;
const IS_PAID = /^(abono|abonos|pago|pagos)$/;
const IS_WHO = /^(quien|persona|quien pago|quien abono)$/;
const money = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e8 ? Math.round(v * 100) : 0);
const label = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 60) : '');

/**
 * Busca bloques con una lista de compras (Compra, Monto) y debajo sus abonos (Fecha, Abono,
 * Quién). Puede haber varios lado a lado en la misma hoja.
 */
export function findPots(sheets: Array<{ name: string; rows: unknown[][] }>): FoundPot[] {
  const out: FoundPot[] = [];
  for (const { rows } of sheets) {
    rows.forEach((row, r) => {
      for (let c = 0; c + 1 < row.length; c++) {
        if (!IS_WHAT.test(head(row[c])) || !IS_AMOUNT.test(head(row[c + 1]))) continue;
        // El bloque llega hasta donde empieza el siguiente.
        let end = c + 2;
        while (end < row.length && !IS_WHAT.test(head(row[end]))) end++;
        const span = Array.from({ length: end - c }, (_, i) => c + i);
        const paidRow = rows.findIndex((x, i) => i > r && i <= r + 80 && span.some((k) => IS_PAID.test(head(x[k]))));
        if (paidRow < 0) continue;
        const paidCol = span.find((k) => IS_PAID.test(head(rows[paidRow]![k])))!;
        const whoCol = span.find((k) => IS_WHO.test(head(rows[paidRow]![k])));
        const dateCol = span.find((k) => head(rows[paidRow]![k]) === 'fecha');
        const ownerCol = span.find((k) => IS_WHO.test(head(row[k])));

        const purchases = rows
          .slice(r + 1, paidRow)
          .map((x) => ({ what: label(x[c]), cents: money(x[c + 1]) }))
          .filter((x) => x.cents !== 0 && !/^(total|abonado|falta)$/.test(normalizeText(x.what)));
        const totalCents = purchases.reduce((s, x) => s + x.cents, 0);
        if (totalCents <= 0) continue;
        const payments: FoundPot['payments'] = [];
        for (let i = paidRow + 1, gap = 0; i < rows.length && gap < 5; i++) {
          const x = rows[i]!;
          const cents = money(x[paidCol]);
          if (cents <= 0) {
            gap++;
            continue;
          }
          gap = 0;
          const d = dateCol === undefined ? null : x[dateCol];
          payments.push({
            cents,
            date: d instanceof Date && !Number.isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : null,
            who: (whoCol === undefined ? '' : label(x[whoCol])).slice(0, 40) || null,
          });
        }
        const names = new Map<string, string>();
        const addName = (n: string | null) => n && !names.has(normalizeText(n)) && names.set(normalizeText(n), n.slice(0, 40));
        if (ownerCol !== undefined) for (const x of rows.slice(r + 1, paidRow)) addName(label(x[ownerCol]));
        for (const p of payments) addName(p.who);

        // El nombre está arriba, en la primera columna del bloque: el texto más alto pegado a él.
        let name = '';
        for (let i = r - 1; i >= Math.max(0, r - 7); i--) {
          const t = label(rows[i]![c]);
          if (t && !/^(total|abonado|falta|resumen)$/.test(normalizeText(t))) {
            name = t;
            break;
          }
        }
        out.push({
          id: `p${out.length}`,
          name: name || purchases[0]!.what || 'Cuenta',
          purchases,
          payments,
          people: [...names.values()].slice(0, 10),
          totalCents,
          paidCents: payments.reduce((s, x) => s + x.cents, 0),
        });
      }
    });
  }
  return out;
}
