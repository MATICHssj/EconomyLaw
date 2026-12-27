import { isIncome, isSpending, spendingAmount } from './balances';
import type { CardPotsOverview } from './cardpots';
import type { ISODate } from './dates';
import { LIABILITY_TYPES } from './institutions';
import { allocateCents } from './money';
import { normalizeText } from './ids';
import { FUND_TAG, splitWeights } from './people';
import type { Account, Household, Investment, Transaction } from './schemas';

/** Dueño de una cuenta o inversión que es de los dos. */
export const BOTH = 'both';

export interface PersonMoney {
  uid: string;
  name: string;
  /** Lo que le entró. */
  earnedCents: number;
  /** Lo que gastó de verdad: lo suyo más su parte de lo compartido. */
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

  const together = blank();
  for (const r of rows.values()) for (const k of Object.keys(together) as Key[]) together[k] += r[k];
  return {
    people: uids.map((uid) => ({ uid, name: h.memberNames[uid] ?? 'Integrante', ...rows.get(uid)! })),
    together,
    othersCardsCents,
  };
}
