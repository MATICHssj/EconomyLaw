import { useMemo } from 'react';
import {
  assignToPot,
  cardPotsOverview,
  computeBalances,
  newId,
  todayISO,
  type CardPot,
  type CardPotMember,
  type Transaction,
} from '@fina/core';
import { useData } from '@/stores/data';
import { balanceAdjustmentTx, clean, commitWithUndo, find, type Change } from './actions';

/** "¿Quién debe qué?" calculado con todas tus tarjetas (las tuyas y las del hogar). */
export function useCardPots() {
  const accounts = useData((s) => s.data.accounts);
  const transactions = useData((s) => s.data.transactions);
  const pots = useData((s) => s.data.cardPots);
  return useMemo(() => {
    const balances = computeBalances(accounts, transactions);
    return { balances, ...cardPotsOverview({ accounts, balances, pots, transactions }) };
  }, [accounts, transactions, pots]);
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
