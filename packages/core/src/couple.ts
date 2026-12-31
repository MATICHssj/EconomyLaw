import { z } from 'zod';
import { isIncome, isSpending, spendingAmount } from './balances';
import type { CardPotsOverview } from './cardpots';
import { monthEnd, monthStart, type ISODate, type MonthKey } from './dates';
import { LIABILITY_TYPES } from './institutions';
import { allocateCents } from './money';
import { normalizeText } from './ids';
import { FUND_TAG, myShareOf, splitWeights } from './people';
import type { Account, CoupleShare, Household, Investment, Transaction } from './schemas';

/** Dueño de una cuenta o inversión que es de los dos. */
export const BOTH = 'both';

export interface PersonMoney {
  uid: string;
  name: string;
  /** Lo que le entró. */
  earnedCents: number;
  /** Lo que utilizó de verdad: lo suyo más su parte de lo compartido. */
  spentCents: number;
  /** Lo que pagó con su dinero o su tarjeta, aunque fuera de los dos. */
  paidCents: number;
  /** Lo que tiene en cuentas y efectivo. */
  haveCents: number;
  investedCents: number;
  /** Lo que le toca pagar de las tarjetas. */
  cardsCents: number;
}

export interface CouplePanorama {
  people: PersonMoney[];
  together: Omit<PersonMoney, 'uid' | 'name'>;
  /** De lo que se debe en las tarjetas, lo que les toca a otras personas. */
  othersCardsCents: number;
}

type Shared<T> = T & { space?: 'personal' | 'household' };

/**
 * El dinero de cada quien y el de los dos juntos. En un solo teléfono, la cuenta dice de
 * quién es cada movimiento personal; con dos cuentas en la nube solo entra lo tuyo y lo
 * compartido (lo personal de tu pareja sigue siendo privado).
 */
export function couplePanorama(p: {
  household: Household;
  meUid: string;
  accounts: Shared<Account>[];
  balances: Record<string, number>;
  transactions: Shared<Transaction>[];
  investments: Investment[];
  cards: CardPotsOverview;
  from: ISODate;
  to: ISODate;
  /** Lo que cada integrante comparte de su dinero personal (dos cuentas). */
  summaries?: MemberSummary[];
  month?: MonthKey;
}): CouplePanorama {
  const { household: h, meUid } = p;
  const uids = h.members;
  const blank = () => ({ earnedCents: 0, spentCents: 0, paidCents: 0, haveCents: 0, investedCents: 0, cardsCents: 0 });
  const rows = new Map(uids.map((uid) => [uid, blank()]));
  const me = uids.includes(meUid) ? meUid : uids[0]!;
  type Key = keyof ReturnType<typeof blank>;
  const add = (owner: string | undefined, key: Key, cents: number) => {
    if (owner === BOTH) {
      allocateCents(Math.abs(cents), uids.map(() => 1)).forEach((c, i) => (rows.get(uids[i]!)![key] += cents < 0 ? -c : c));
    } else (rows.get(owner ?? me) ?? rows.get(me)!)[key] += cents;
  };
  const accountById = new Map(p.accounts.map((a) => [a.id, a]));
  /** De quién es la cuenta. Una del hogar sin dueño es de los dos. */
  const ownerOf = (id: string | null | undefined): string | undefined => {
    const a = id ? accountById.get(id) : undefined;
    return a?.ownerUid ?? (a?.space === 'household' ? BOTH : undefined);
  };

  for (const t of p.transactions) {
    if (t.date < p.from || t.date > p.to) continue;
    const shared = t.space === 'household';
    const actor = t.paidBy ?? t.createdBy;
    if (isIncome(t)) {
      // Una aportación al fondo común es dinero que ya era de alguien, no un ingreso nuevo.
      if (!t.tags.includes(FUND_TAG)) add(ownerOf(t.accountId) ?? (shared ? actor : undefined), 'earnedCents', t.amountMxnCents);
      continue;
    }
    if (!isSpending(t)) continue;
    if (!shared) {
      add(ownerOf(t.accountId), 'spentCents', spendingAmount(t));
      add(ownerOf(t.accountId), 'paidCents', t.amountMxnCents);
      continue;
    }
    add(actor && rows.has(actor) ? actor : undefined, 'paidCents', t.amountMxnCents);
    if (t.sharedFor) add(t.sharedFor, 'spentCents', spendingAmount(t));
    else
      allocateCents(spendingAmount(t), splitWeights(h)).forEach((c, i) => (rows.get(uids[i]!)!.spentCents += c));
  }

  for (const a of p.accounts) {
    if (a.archived || LIABILITY_TYPES.has(a.type)) continue;
    add(ownerOf(a.id), a.type === 'investment' ? 'investedCents' : 'haveCents', p.balances[a.id] ?? 0);
  }
  for (const i of p.investments) if (!i.archived) add(i.ownerUid, 'investedCents', i.currentValueCents);

  // Tarjetas: lo repartido es de quien le toca; lo demás, de quien es la tarjeta.
  let othersCardsCents = 0;
  // Quien ya estaba en un reparto antes del modo pareja se reconoce por su nombre.
  const byName = new Map(uids.filter((u) => u !== me).map((u) => [normalizeText(h.memberNames[u] ?? ''), u]));
  for (const s of p.cards.pots) {
    for (const m of s.members) {
      const uid = m.member.isMe ? me : (m.member.uid ?? byName.get(normalizeText(m.member.name)));
      if (uid && rows.has(uid)) add(uid, 'cardsCents', m.owesCents);
      else othersCardsCents += m.owesCents;
    }
  }
  for (const c of p.cards.cards) add(ownerOf(c.account.id), 'cardsCents', c.restCents);

  // Lo personal de los demás: solo los totales que cada quien eligió compartir.
  for (const s of p.summaries ?? []) {
    if (s.uid === me || !uids.includes(s.uid)) continue;
    for (const part of [p.month ? s.months[p.month] : undefined, s.now])
      for (const [uid, figures] of Object.entries(part ?? {})) {
        const row = rows.get(uid);
        if (row) for (const k of Object.keys(figures) as Key[]) row[k] += figures[k] ?? 0;
      }
  }

  const together = blank();
  for (const r of rows.values()) for (const k of Object.keys(together) as Key[]) together[k] += r[k];
  return {
    people: uids.map((uid) => ({ uid, name: h.memberNames[uid] ?? 'Integrante', ...rows.get(uid)! })),
    together,
    othersCardsCents,
  };
}

// ——————————————————— Dos cuentas: compartir solo totales ———————————————————

const cents = z.number().int();
const byMember = <T extends z.ZodRawShape>(shape: T) => z.record(z.string(), z.object(shape));

/**
 * Lo que una persona comparte de su dinero personal: totales, nunca movimientos. Va por
 * integrante porque algo tuyo puede tocarle a tu pareja (p. ej. su parte en tu tarjeta).
 */
export const MemberSummarySchema = z.object({
  uid: z.string(),
  updatedAt: z.string(),
  months: z
    .record(z.string(), byMember({ earnedCents: cents.optional(), spentCents: cents.optional(), paidCents: cents.optional() }))
    .default({}),
  now: byMember({ haveCents: cents.optional(), investedCents: cents.optional(), cardsCents: cents.optional() }).default({}),
  cards: z.array(z.object({ name: z.string().max(60), owedCents: cents })).max(20).default([]),
  /** Qué grupos comparte (para decir "no lo comparte" en vez de $0). */
  shares: z.array(z.enum(['earned', 'spent', 'have', 'cards'])).default([]),
});
export type MemberSummary = z.infer<typeof MemberSummarySchema>;

/** Arma lo que verá tu pareja. null = no compartes nada. */
export function buildMemberSummary(p: {
  household: Household;
  meUid: string;
  share: CoupleShare;
  accounts: Shared<Account>[];
  balances: Record<string, number>;
  transactions: Shared<Transaction>[];
  investments: Investment[];
  cards: CardPotsOverview;
  months: MonthKey[];
  updatedAt: string;
}): MemberSummary | null {
  const shares = (['earned', 'spent', 'have', 'cards'] as const).filter((k) => p.share[k]);
  if (!shares.length) return null;
  // Lo del hogar ya lo ven los dos: aquí solo va lo personal, para no contarlo dos veces.
  const accounts = p.accounts.filter((a) => a.space !== 'household');
  const mine = new Set(accounts.map((a) => a.id));
  const cardList = p.cards.cards.filter((c) => mine.has(c.account.id));
  const base = {
    household: p.household,
    meUid: p.meUid,
    accounts,
    balances: p.balances,
    transactions: p.transactions.filter((t) => t.space !== 'household'),
    investments: p.investments,
    cards: { ...p.cards, cards: cardList },
  };
  const out: MemberSummary = { uid: p.meUid, updatedAt: p.updatedAt, months: {}, now: {}, cards: [], shares };
  let last: CouplePanorama | null = null;
  for (const month of p.months) {
    last = couplePanorama({ ...base, from: monthStart(month), to: monthEnd(month) });
    out.months[month] = Object.fromEntries(
      last.people.map((r) => [
        r.uid,
        {
          ...(p.share.earned && { earnedCents: r.earnedCents }),
          ...(p.share.spent && { spentCents: r.spentCents, paidCents: r.paidCents }),
        },
      ]),
    );
  }
  for (const r of last?.people ?? [])
    out.now[r.uid] = {
      ...(p.share.have && { haveCents: r.haveCents, investedCents: r.investedCents }),
      ...(p.share.cards && { cardsCents: r.cardsCents }),
    };
  if (p.share.cards)
    out.cards = cardList
      .filter((c) => c.owedCents > 0)
      .slice(0, 20)
      .map((c) => ({ name: c.account.name, owedCents: c.owedCents }));
  return out;
}

/**
 * Panel Personal: solo tus cuentas y, de lo compartido, solo tu parte. Es para calcular;
 * no uses estos movimientos para editar (los montos ya vienen repartidos).
 */
export function myMoneyView<A extends Shared<Account>, T extends Shared<Transaction>>(p: {
  household: Household;
  meUid: string;
  accounts: A[];
  transactions: T[];
}): { accounts: A[]; transactions: T[] } {
  const { household: h, meUid: me } = p;
  const isPartner = (uid: string | undefined) => !!uid && uid !== me && h.members.includes(uid);
  const isBoth = (a: A) => a.ownerUid === BOTH || (a.space === 'household' && !a.ownerUid);
  // Una tarjeta de los dos se queda: su fecha de pago también es tuya.
  const accounts = p.accounts.filter((a) => !isPartner(a.ownerUid) && (!isBoth(a) || a.type === 'credit'));
  const kept = new Set(accounts.map((a) => a.id));
  const byId = new Map(p.accounts.map((a) => [a.id, a]));
  const half = (c: number) => allocateCents(c, h.members.map(() => 1))[h.members.indexOf(me)] ?? 0;
  const transactions: T[] = [];
  for (const t of p.transactions) {
    const account = t.accountId ? byId.get(t.accountId) : undefined;
    const real = isIncome(t) || isSpending(t);
    if (!real) {
      transactions.push(t);
      continue;
    }
    if (t.space === 'household') {
      if (isSpending(t)) transactions.push({ ...t, myShareCents: myShareOf(t, h, me) });
      else if ((account && kept.has(account.id)) || (!t.tags.includes(FUND_TAG) && !isPartner(t.paidBy ?? t.createdBy) && !(account && isBoth(account))))
        transactions.push(t);
      else if (account && isBoth(account) && !t.tags.includes(FUND_TAG))
        transactions.push({ ...t, amountMxnCents: half(t.amountMxnCents) });
      continue;
    }
    if (account && isPartner(account.ownerUid)) continue;
    if (account && isBoth(account)) {
      if (isSpending(t)) transactions.push({ ...t, myShareCents: half(spendingAmount(t)) });
      else transactions.push(kept.has(account.id) ? t : { ...t, amountMxnCents: half(t.amountMxnCents) });
      continue;
    }
    transactions.push(t);
  }
  return { accounts, transactions };
}
