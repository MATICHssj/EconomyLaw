import { useMemo } from 'react';
import {
  assignToPot,
  cardMoney,
  cardPotsOverview,
  computeBalances,
  formatMoney,
  setAsides,
  newId,
  todayISO,
  type CardPot,
  type CardPotMember,
  type FoundPot,
  type PendingMove,
  type Transaction,
} from '@fina/core';
import { useData } from '@/stores/data';
import { useToday } from './finance';
import {
  balanceAdjustmentTx,
  clean,
  commitWithUndo,
  find,
  newAccount,
  type Change,
} from './actions';

/** "¿Quién debe qué?" calculado con todas tus tarjetas (las tuyas y las del hogar). */
export function useCardPots() {
  const accounts = useData((s) => s.data.accounts);
  const transactions = useData((s) => s.data.transactions);
  const pots = useData((s) => s.data.cardPots);
  const plans = useData((s) => s.data.installmentPlans);
  const today = useToday();
  return useMemo(() => {
    const balances = computeBalances(accounts, transactions);
    const overview = cardPotsOverview({ accounts, balances, pots, transactions });
    const money = cardMoney(overview, { accounts, balances, plans, transactions, today });
    return { balances, ...overview, money, setAsides: setAsides(money) };
  }, [accounts, transactions, pots, plans, today]);
}

export const newMember = (name: string, extra: Partial<CardPotMember> = {}): CardPotMember => ({
  id: newId(),
  name,
  isMe: false,
  weight: 1,
  ...extra,
});

type Tx = Transaction & { space: 'personal' | 'household' };

function reassign(tx: Tx, pot: CardPot | null): Change {
  const after = assignToPot(clean(tx) as Transaction, pot, tx.space === 'household');
  return {
    space: tx.space,
    col: 'transactions',
    before: clean(tx),
    after: { ...after, updatedAt: new Date().toISOString() },
  };
}

const txsOf = (potId: string) =>
  useData.getState().data.transactions.filter((t) => t.cardPotId === potId) as Tx[];

/** Guarda la parte y, si cambió cómo se reparte, recalcula tu parte de cada compra. */
export async function savePot(pot: CardPot, chargeIds: string[] = []): Promise<void> {
  const prev = find('cardPots', pot.id);
  const changes: Change[] = [
    { space: 'personal', col: 'cardPots', before: prev ? clean(prev) : null, after: pot },
  ];
  const weights = (p: CardPot) => p.members.map((m) => [m.id, m.isMe, m.weight]);
  if (prev && JSON.stringify(weights(prev)) !== JSON.stringify(weights(pot)))
    changes.push(
      ...txsOf(pot.id)
        .filter((t) => t.kind === 'expense')
        .map((t) => reassign(t, pot)),
    );
  for (const id of chargeIds) {
    const tx = find('transactions', id);
    if (tx) changes.push(reassign(tx, pot));
  }
  await commitWithUndo(changes, prev ? 'Cambios guardados' : `Listo: “${pot.name}”`);
}

export async function deletePot(pot: CardPot): Promise<void> {
  const changes = txsOf(pot.id).map((t) => reassign(t, null));
  changes.push({ space: 'personal', col: 'cardPots', before: clean(pot), after: null });
  await commitWithUndo(changes, `Se quitó “${pot.name}”. Sus movimientos se quedan.`);
}

export async function assignCharges(ids: string[], pot: CardPot | null): Promise<void> {
  const changes = ids
    .map((id) => find('transactions', id))
    .filter((t) => !!t)
    .map((t) => reassign(t, pot));
  if (!changes.length) return;
  const n = changes.length;
  await commitWithUndo(
    changes,
    `${n} ${n === 1 ? 'compra' : 'compras'} ${pot ? `en “${pot.name}”` : 'sin repartir'}`,
  );
}

const baseTx = (
  p: Pick<Transaction, 'kind' | 'amountCents' | 'accountId' | 'description' | 'date'>,
): Transaction => {
  const stamp = new Date().toISOString();
  return {
    id: newId(),
    currency: 'MXN',
    amountMxnCents: p.amountCents,
    toAccountId: null,
    categoryId: null,
    tags: [],
    createdAt: stamp,
    updatedAt: stamp,
    source: 'app',
    status: 'cleared',
    reconciled: false,
    attachments: [],
    ...p,
  };
};

/** Una compra nueva que ya nace en su parte. */
export async function addPotCharge(p: {
  pot: CardPot;
  cardId: string;
  amountCents: number;
  description: string;
  categoryId: string;
  date: string;
}): Promise<void> {
  const tx: Transaction = {
    ...baseTx({
      kind: 'expense',
      amountCents: p.amountCents,
      accountId: p.cardId,
      description: p.description,
      date: p.date,
    }),
    categoryId: p.categoryId,
    ...(p.pot.tripId ? { tripId: p.pot.tripId } : {}),
  };
  await commitWithUndo(
    [{ space: 'personal', col: 'transactions', before: null, after: assignToPot(tx, p.pot) }],
    `Guardado: ${p.description}`,
  );
}

/**
 * Un abono a esta parte.
 *  · `fromAccountId`: salió de una de tus cuentas hacia la tarjeta.
 *  · `toAccountId`: te lo dieron a ti (la tarjeta sigue igual y ahora te toca a ti pagarla).
 *  · ninguno: se pagó directo a la tarjeta.
 */
export async function addPotPayment(p: {
  pot: CardPot;
  member: CardPotMember;
  cardId: string | null;
  amountCents: number;
  date: string;
  fromAccountId?: string;
  toAccountId?: string;
}): Promise<void> {
  const who = p.member.isMe ? '' : ` de ${p.member.name}`;
  const description = `Abono${who}: ${p.pot.name}`.slice(0, 200);
  const extra = {
    cardPotId: p.pot.id,
    cardPotMemberId: p.member.id,
    ...(p.member.isMe ? {} : { person: p.member.name }),
  };
  const common = { amountCents: p.amountCents, description, date: p.date };
  const tx: Transaction = p.fromAccountId
    ? {
        ...baseTx({ ...common, kind: 'debt_payment', accountId: p.fromAccountId }),
        toAccountId: p.cardId,
        ...extra,
      }
    : p.member.isMe
      ? {
          ...baseTx({ ...common, kind: 'debt_payment', accountId: null }),
          toAccountId: p.cardId,
          ...extra,
        }
      : {
          ...baseTx({ ...common, kind: 'loan_collected', accountId: p.toAccountId ?? p.cardId }),
          ...extra,
        };
  await commitWithUndo(
    [{ space: 'personal', col: 'transactions', before: null, after: tx }],
    description,
  );
}

/** Deja la tarjeta con el saldo que marca la app del banco. */
export async function matchBank(
  cardId: string,
  bankOwedCents: number,
  balance: number,
): Promise<void> {
  const account = find('accounts', cardId);
  if (!account) return;
  const tx = balanceAdjustmentTx(account, balance, bankOwedCents);
  if (!tx) return;
  await commitWithUndo(
    [
      {
        space: account.space,
        col: 'transactions',
        before: null,
        after: { ...tx, date: todayISO() },
      },
    ],
    'Listo: ya cuadra con tu banco',
  );
}

/** Elige dónde se aparta el dinero de esas tarjetas; `accountId: null` crea una cuenta nueva. */
export async function chooseSetAside(p: {
  cardIds: string[];
  accountId: string | null;
  haveCents: number;
}): Promise<void> {
  const changes: Change[] = [];
  let id = p.accountId;
  if (!id) {
    const acc = newAccount({
      name: 'Apartado para tarjetas',
      type: 'savings',
      openingBalanceCents: p.haveCents,
    });
    id = acc.id;
    changes.push({ space: 'personal', col: 'accounts', before: null, after: acc });
  }
  for (const card of useData.getState().data.accounts.filter((a) => a.type === 'credit')) {
    // Las que ya no elegiste dejan de usar esta cuenta.
    const next = p.cardIds.includes(card.id)
      ? id
      : card.setAsideAccountId === id
        ? undefined
        : card.setAsideAccountId;
    if (next === card.setAsideAccountId) continue;
    const { setAsideAccountId: _old, ...rest } = clean(card);
    changes.push({
      space: card.space,
      col: 'accounts',
      before: clean(card),
      after: next ? { ...rest, setAsideAccountId: next } : rest,
    });
  }
  if (changes.length) await commitWithUndo(changes, 'Listo: ya sé dónde apartas para tu tarjeta');
}

// ——————————————————— Lo tengo, falta moverlo ———————————————————

/** Cambia la lista de "falta moverlo" de una tarjeta. */
function pendingChange(
  cardId: string,
  edit: (list: PendingMove[]) => PendingMove[],
): Change | null {
  const card = find('accounts', cardId);
  if (!card) return null;
  const before = clean(card);
  const { pendingMoves = [], ...rest } = before;
  const list = edit(pendingMoves);
  return {
    space: card.space,
    col: 'accounts',
    before,
    after: list.length ? { ...rest, pendingMoves: list } : rest,
  };
}

export async function addPending(cardId: string, move: Omit<PendingMove, 'id' | 'date'>) {
  const c = pendingChange(cardId, (l) =>
    [...l, { ...move, id: newId(), date: todayISO() }].slice(-60),
  );
  if (c) await commitWithUndo([c], 'Anotado: falta moverlo');
}

export async function removePending(cardId: string, id: string) {
  const c = pendingChange(cardId, (l) => l.filter((x) => x.id !== id));
  if (c) await commitWithUndo([c], 'Se quitó de la lista');
}

/**
 * "Ya lo movimos": lo tuyo sale de la cuenta que elijas y lo de los demás entra directo. Llega
 * a donde apartas o, si no apartas, a la tarjeta.
 */
export async function settlePending(
  moves: Array<PendingMove & { cardId: string }>,
  p: { targetId: string | null; fromAccountId: string | null },
): Promise<void> {
  const changes: Change[] = [];
  for (const cardId of new Set(moves.map((m) => m.cardId))) {
    const ids = moves.filter((m) => m.cardId === cardId).map((m) => m.id);
    const c = pendingChange(cardId, (l) => l.filter((x) => !ids.includes(x.id)));
    if (c) changes.push(c);
  }
  for (const m of moves) {
    const to = p.targetId ?? m.cardId;
    if (!m.who && (!p.fromAccountId || p.fromAccountId === to)) continue;
    const tx = baseTx({
      kind: m.who ? 'loan_collected' : p.targetId ? 'transfer' : 'debt_payment',
      amountCents: m.cents,
      accountId: m.who ? to : p.fromAccountId,
      description: [m.who ? `Lo de ${m.who}` : 'Para la tarjeta', m.note]
        .filter(Boolean)
        .join(': '),
      date: todayISO(),
    });
    changes.push({
      space: 'personal',
      col: 'transactions',
      before: null,
      after: m.who ? { ...tx, person: m.who } : { ...tx, toAccountId: to },
    });
  }
  await commitWithUndo(
    changes,
    moves.length === 1 ? 'Listo: ya se movió' : 'Listo: ya se movió todo',
  );
}

export type PotPayer = 'me' | 'other' | 'group';

/**
 * Trae cuentas a pagos de un Excel con todo y abonos. Los abonos viejos no tocan ninguna
 * cuenta: el saldo de la tarjeta ya los trae descontados.
 */
export async function importPots(
  list: Array<{ found: FoundPot; payer: PotPayer }>,
  opts: { cardId: string | null; me: string; myName: string },
): Promise<void> {
  const changes: Change[] = [];
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  for (const { found, payer } of list) {
    const members =
      payer === 'me'
        ? [newMember(opts.myName, { isMe: true })]
        : payer === 'other'
          ? [newMember(found.name.slice(0, 40))]
          : found.people.map((n) => newMember(n, { isMe: same(n, opts.me) }));
    const pot: CardPot = {
      id: newId(),
      name: found.name,
      kind: payer === 'other' ? 'person' : 'project',
      accountId: opts.cardId,
      openingCents: found.totalCents,
      members,
      archived: found.totalCents <= found.paidCents,
      createdAt: new Date().toISOString(),
      note:
        found.purchases
          .map((x) => `${x.what || 'Compra'} ${formatMoney(x.cents)}`)
          .join(' · ')
          .slice(0, 300) || undefined,
    };
    changes.push({ space: 'personal', col: 'cardPots', before: null, after: pot });
    for (const p of found.payments) {
      const member =
        members.find((m) => p.who && same(m.name, p.who)) ??
        members.find((m) => m.isMe) ??
        members[0]!;
      changes.push({
        space: 'personal',
        col: 'transactions',
        before: null,
        after: {
          ...baseTx({
            kind: member.isMe ? 'debt_payment' : 'loan_collected',
            amountCents: p.cents,
            accountId: null,
            description: `Abono${member.isMe ? '' : ` de ${member.name}`}: ${pot.name}`,
            date: p.date ?? todayISO(),
          }),
          cardPotId: pot.id,
          cardPotMemberId: member.id,
          source: 'import',
          ...(member.isMe ? {} : { person: member.name }),
        },
      });
    }
  }
  const n = list.length;
  await commitWithUndo(changes, `Listo: ${n} ${n === 1 ? 'cuenta' : 'cuentas'} con sus abonos`);
}
