import { useMemo } from 'react';
import {
  conceptTag,
  envelopeStatus,
  daysBetween,
  isIncome,
  missingExtraCategories,
  myShareOf,
  newId,
  todayISO,
  type Goal,
  type PaySplit,
  type PaySplitItem,
  type PaySplitKind,
  type PaySplitLine,
  type Transaction,
} from '@fina/core';
import { useData, useDocs } from '@/stores/data';
import { useToday } from '@/lib/finance';
import {
  applyChanges,
  clean,
  commitWithUndo,
  cleanAny,
  defaultAccountId,
  find,
  type Change,
} from './actions';
import { setAsideChanges } from './saving';

/** Un renglón mientras repartes un pago (todavía se puede cambiar el monto o quitar). */
export interface DraftLine {
  key: string;
  itemId?: string;
  name: string;
  kind: PaySplitKind;
  amountCents: number;
  categoryId: string | null;
  accountId: string | null;
  goalId: string | null;
  /** "Lo que sobra": su monto se calcula solo. */
  rest?: boolean;
  /** Quitado solo esta vez. */
  off?: boolean;
}

/** Lo que va a "lo que sobra" con los montos que pusiste. */
export function draftRest(lines: DraftLine[], incomeCents: number): { rest: number; over: number } {
  const used = lines.filter((l) => !l.rest && !l.off).reduce((s, l) => s + l.amountCents, 0);
  return { rest: Math.max(0, incomeCents - used), over: Math.max(0, used - incomeCents) };
}

const NO_PLAN: PaySplitItem[] = [];

/** Tu reparto guardado (vacío si no lo has armado). */
export function usePaySplitPlan(): PaySplitItem[] {
  // Siempre el mismo arreglo vacío: uno nuevo en cada lectura haría que React se redibuje sin parar.
  return useData((s) => s.settings.paySplit?.items ?? NO_PLAN);
}

/** Valor para "crear una meta con este nombre" al elegir a dónde va un concepto. */
export const NEW_GOAL = '__new__';

/**
 * Guarda tu reparto. Crea las metas nuevas que pediste (viajes, el carro…) y, si algo
 * es "para alguien más", agrega la categoría "Apoyo a mi familia".
 */
export async function savePaySplitPlan(items: PaySplitItem[]): Promise<void> {
  const s = useData.getState();
  const stamp = new Date().toISOString();
  const goals: Goal[] = [];
  items = items.map((i) => {
    if (i.goalId !== NEW_GOAL) return i;
    const goal: Goal = {
      id: newId(),
      name: i.name.slice(0, 60),
      emoji: '🎯',
      targetCents: 0,
      targetDate: null,
      savedCents: 0,
      accountId: null,
      type: 'normal',
      createdAt: stamp,
      archived: false,
    };
    goals.push(goal);
    return { ...i, goalId: goal.id, accountId: null };
  });
  if (goals.length)
    await applyChanges(
      goals.map((doc) => ({
        space: 'personal' as const,
        col: 'goals' as const,
        before: null,
        after: doc,
      })),
    );
  if (items.some((i) => i.categoryId === 'family_support')) {
    const extra = missingExtraCategories(
      ['family_support'],
      s.data.categories.map((c) => c.id),
    );
    if (extra.length)
      await applyChanges(
        extra.map((doc) => ({
          space: 'personal' as const,
          col: 'categories' as const,
          before: null,
          after: doc,
        })),
      );
  }
  await s.updateSettings({ paySplit: { items } });
}

/**
 * El pago más reciente que falta repartir: un ingreso de $1,000 o más de los
 * últimos 5 días que no hayas repartido ni descartado.
 */
export function useIncomeToSplit(dismissedId?: string | null): Transaction | undefined {
  const txs = useDocs('transactions');
  const splits = useDocs('paySplits');
  const today = useToday();
  return useMemo(() => {
    const done = new Set(splits.map((s) => s.incomeTxId).filter(Boolean));
    return txs
      .filter(
        (t) =>
          isIncome(t) &&
          t.source !== 'demo' &&
          t.amountMxnCents >= 100_000 &&
          t.date <= today &&
          daysBetween(t.date, today) <= 5 &&
          !done.has(t.id) &&
          t.id !== dismissedId,
      )
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];
  }, [txs, splits, today, dismissedId]);
}

const pesos = (c: number) => `$${(c / 100).toLocaleString('es-MX', { maximumFractionDigits: 2 })}`;

/**
 * Reparte un pago: aparta en tu ahorro o metas, abona a tu tarjeta y anota lo que
 * das (lo de mamá, la renta). Lo "para gastar" se queda en tu cuenta como sobre.
 * Todo en un solo paso que se puede deshacer.
 */
export async function commitPaySplit(p: {
  lines: DraftLine[];
  incomeCents: number;
  incomeTxId?: string;
  fromAccountId: string | null;
  date?: string;
}): Promise<PaySplit> {
  const id = newId();
  const date = p.date ?? todayISO();
  const from = p.fromAccountId ?? defaultAccountId('debit');
  const stamp = new Date().toISOString();
  const { rest } = draftRest(p.lines, p.incomeCents);
  const changes: Change[] = [];
  const space = 'personal' as const;
  const lines: PaySplitLine[] = [];

  for (const l of p.lines) {
    if (l.off) continue;
    const amount = l.rest ? rest : l.amountCents;
    if (amount <= 0) continue;
    const base = {
      ...(l.itemId ? { itemId: l.itemId } : {}),
      name: l.name.trim().slice(0, 40) || 'Otro',
      kind: l.kind,
      amountCents: amount,
      categoryId: l.categoryId,
      accountId: l.accountId,
      goalId: l.goalId,
      ...(l.rest ? { rest: true } : {}),
    };
    let txId: string | undefined;
    if (l.kind === 'save' && (l.goalId || l.accountId)) {
      txId = newId();
      const ch = setAsideChanges({
        id: txId,
        amountCents: amount,
        fromAccountId: from,
        target: { accountId: l.accountId, goalId: l.goalId },
        kind: 'paysplit',
        description: `Reparto: ${base.name}`,
        date,
        space,
      });
      ch[0]!.after = { ...(ch[0]!.after as Transaction), paySplitId: id };
      changes.push(...ch);
    } else if (l.kind === 'card' && l.accountId) {
      const card = find('accounts', l.accountId);
      txId = newId();
      const tx: Transaction = {
        id: txId,
        kind: 'debt_payment',
        amountCents: amount,
        currency: 'MXN',
        amountMxnCents: amount,
        accountId: from,
        toAccountId: l.accountId,
        categoryId: null,
        tags: [],
        description: `Abono ${card?.name ?? 'a la tarjeta'}`,
        date,
        createdAt: stamp,
        updatedAt: stamp,
        source: 'app',
        status: 'cleared',
        reconciled: false,
        paySplitId: id,
        attachments: [],
      };
      changes.push({ space, col: 'transactions', before: null, after: tx });
    } else if (l.kind === 'give') {
      txId = newId();
      const tag = conceptTag(base.name);
      const tx: Transaction = {
        id: txId,
        kind: 'expense',
        amountCents: amount,
        currency: 'MXN',
        amountMxnCents: amount,
        accountId: from,
        toAccountId: null,
        categoryId: l.categoryId ?? 'family_support',
        tags: tag ? [tag] : [],
        description: base.name,
        date,
        createdAt: stamp,
        updatedAt: stamp,
        source: 'app',
        status: 'cleared',
        reconciled: false,
        paySplitId: id,
        attachments: [],
      };
      changes.push({ space, col: 'transactions', before: null, after: tx });
    }
    lines.push(txId ? { ...base, txId } : base);
  }
  mergeGoalChanges(changes);

  const split: PaySplit = {
    id,
    date,
    incomeCents: p.incomeCents,
    ...(p.incomeTxId ? { incomeTxId: p.incomeTxId } : {}),
    accountId: from,
    lines,
    createdAt: stamp,
  };
  changes.push({ space, col: 'paySplits', before: null, after: split });
  // "Lo de mamá" usa la categoría "Apoyo a mi familia": si no la tienes, se agrega.
  if (
    lines.some((l) => l.kind === 'give' && (l.categoryId ?? 'family_support') === 'family_support')
  ) {
    const have = useData.getState().data.categories.map((c) => c.id);
    for (const c of missingExtraCategories(['family_support'], have))
      changes.unshift({ space, col: 'categories', before: null, after: c });
  }
  const moved = lines.filter((l) => l.txId).length;
  await commitWithUndo(
    changes,
    moved
      ? `Repartiste ${pesos(p.incomeCents)}: ${moved} ${moved === 1 ? 'movimiento' : 'movimientos'} listos`
      : `Repartiste ${pesos(p.incomeCents)}`,
  );
  return split;
}

/** Borra un reparto y lo que creó (lo apartado vuelve a tu cuenta). Se puede deshacer. */
export async function deletePaySplit(splitId: string): Promise<void> {
  const split = find('paySplits', splitId);
  if (!split) return;
  const s = useData.getState();
  const changes: Change[] = [];
  for (const t of s.data.transactions.filter((t) => t.paySplitId === splitId)) {
    changes.push({ space: t.space, col: 'transactions', before: cleanAny(t), after: null });
    if (t.goalId) {
      const goal = find('goals', t.goalId);
      if (goal) {
        const g = clean(goal);
        changes.push({
          space: goal.space,
          col: 'goals',
          before: g,
          after: { ...g, savedCents: g.savedCents - t.amountMxnCents },
        });
      }
    }
  }
  mergeGoalChanges(changes, true);
  changes.push({ space: split.space, col: 'paySplits', before: cleanAny(split), after: null });
  await commitWithUndo(changes, 'Reparto borrado (lo apartado regresó a tu cuenta)');
}

/**
 * Dos conceptos a la misma meta (p. ej. "Onix" y un "otro" para el carro):
 * junta sus cambios en uno solo para que se sumen los dos montos.
 */
function mergeGoalChanges(changes: Change[], floorAtZero = false): void {
  const first = new Map<string, Change>();
  for (let i = 0; i < changes.length; i++) {
    const c = changes[i]!;
    if (c.col !== 'goals' || !c.before || !c.after) continue;
    const before = c.before as Goal;
    const delta = (c.after as Goal).savedCents - before.savedCents;
    const kept = first.get(before.id);
    if (!kept) {
      first.set(before.id, c);
      continue;
    }
    const after = kept.after as Goal;
    kept.after = { ...after, savedCents: after.savedCents + delta };
    changes.splice(i--, 1);
  }
  if (floorAtZero)
    for (const c of first.values()) {
      const after = c.after as Goal;
      if (after.savedCents < 0) c.after = { ...after, savedCents: 0 };
    }
}

/** Renglones para repartir un pago con tu reparto (los montos se pueden cambiar). */
export function draftFromPlan(items: PaySplitItem[], incomeCents: number): DraftLine[] {
  let restGiven = false;
  return items.map((i) => {
    const isRest = i.mode === 'rest' && !restGiven;
    if (i.mode === 'rest') restGiven = true;
    return {
      key: i.id,
      itemId: i.id,
      name: i.name,
      kind: i.kind,
      amountCents:
        i.mode === 'fixed'
          ? i.amountCents
          : i.mode === 'pct'
            ? Math.round((incomeCents * i.pct) / 100)
            : 0,
      categoryId: i.categoryId,
      accountId: i.accountId,
      goalId: i.goalId,
      ...(isRest ? { rest: true } : {}),
    };
  });
}

/** Un concepto nuevo con valores normales según su tipo. */
export function newPlanItem(
  p: Partial<PaySplitItem> & Pick<PaySplitItem, 'name' | 'kind'>,
): PaySplitItem {
  return {
    id: newId().slice(0, 12),
    mode: 'fixed',
    amountCents: 0,
    pct: 0,
    categoryId: p.kind === 'give' ? 'family_support' : null,
    accountId: null,
    goalId: null,
    ...p,
  };
}

/** Sobres de un reparto: cuánto llevas de cada "para gastar". */
export function useEnvelopes(split: PaySplit | undefined) {
  // En pareja cuenta "tu parte" de lo de los dos, aunque estés viendo solo lo tuyo.
  const txs = useData((s) => s.data.transactions);
  const household = useData((s) => s.household);
  const uid = useData((s) => s.backend?.uid ?? null);
  const splits = useDocs('paySplits');
  const categories = useData((s) => s.data.categories);
  const today = useToday();
  return useMemo(() => {
    if (!split) return [];
    const next = splits
      .filter((s) => s.id !== split.id && s.date > split.date)
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    return envelopeStatus({
      split,
      transactions: txs,
      today,
      nextSplitDate: next?.date,
      parentOf: Object.fromEntries(categories.map((c) => [c.id, c.parentId])),
      shareOf: household
        ? (t) => (t.space === 'household' ? myShareOf(t, household, uid) : null)
        : undefined,
    });
  }, [split, splits, txs, categories, today, household, uid]);
}
