import { useEffect, useRef } from 'react';
import {
  monthlyEstimate,
  payFirstPending,
  roundUpStatus,
  todayISO,
  type Account,
  type Goal,
  type Profile,
  type SaveTarget,
  type Transaction,
} from '@fina/core';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';
import {
  applyChanges,
  clean,
  commitWithUndo,
  currentSpace,
  defaultAccountId,
  find,
  type Change,
} from './actions';

/** Ingreso del mes: el que pusiste en tu perfil o la suma de tus fuentes de ingreso. */
export function monthlyIncomeOf(profile: Profile | null | undefined): number {
  if (!profile) return 0;
  if (profile.monthlyIncomeCents) return profile.monthlyIncomeCents;
  return (profile.incomeSources ?? [])
    .filter((s) => s.active)
    .reduce((sum, s) => sum + monthlyEstimate(s), 0);
}

export function useMonthlyIncome(): number {
  return useData((s) => monthlyIncomeOf(s.profile));
}

/** Primera cuenta de ahorro o, si no hay, la primera meta: a donde va lo que apartas. */
export function defaultSaveTarget(accounts: Account[], goals: Goal[]): SaveTarget {
  const savings = accounts.find((a) => !a.archived && a.type === 'savings');
  if (savings) return { accountId: savings.id, goalId: null };
  const goal = goals.find((g) => !g.archived);
  if (goal) return { accountId: goal.accountId ?? null, goalId: goal.id };
  return { accountId: null, goalId: null };
}

export function saveTargetLabel(t: SaveTarget, accounts: Account[], goals: Goal[]): string {
  const goal = t.goalId ? goals.find((g) => g.id === t.goalId) : undefined;
  if (goal) return `tu meta “${goal.name}”`;
  const acc = t.accountId ? accounts.find((a) => a.id === t.accountId) : undefined;
  if (acc) return acc.name;
  return 'tu ahorro';
}

export function hasSaveTarget(t: SaveTarget): boolean {
  return !!(t.goalId || t.accountId);
}

/** Opciones para elegir a dónde va el ahorro: cuentas de ahorro/inversión y metas. */
export function saveTargetOptions(accounts: Account[], goals: Goal[]) {
  return [
    ...accounts
      .filter((a) => !a.archived && (a.type === 'savings' || a.type === 'investment'))
      .map((a) => ({ value: `a:${a.id}`, label: a.name })),
    ...goals
      .filter((g) => !g.archived)
      .map((g) => ({ value: `g:${g.id}`, label: `Meta: ${g.name}` })),
  ];
}

export const targetKey = (t: SaveTarget) =>
  t.goalId ? `g:${t.goalId}` : t.accountId ? `a:${t.accountId}` : '';

export function targetFromKey(key: string, goals: Goal[]): SaveTarget {
  if (key.startsWith('g:')) {
    const goal = goals.find((g) => g.id === key.slice(2));
    return { goalId: key.slice(2), accountId: goal?.accountId ?? null };
  }
  if (key.startsWith('a:')) return { accountId: key.slice(2), goalId: null };
  return { accountId: null, goalId: null };
}

/**
 * Cambios para apartar dinero: un traspaso a tu cuenta de ahorro y, si es una meta,
 * también suma a lo que llevas en la meta.
 */
export function setAsideChanges(p: {
  id: string;
  amountCents: number;
  fromAccountId: string | null;
  target: SaveTarget;
  kind: NonNullable<Transaction['autoSave']>;
  description: string;
  date?: string;
  space?: 'personal' | 'household';
}): Change[] {
  const space = p.space ?? currentSpace();
  const stamp = new Date().toISOString();
  const goal = p.target.goalId ? find('goals', p.target.goalId) : undefined;
  const toAccount = goal ? (goal.accountId ?? null) : p.target.accountId;
  const from = p.fromAccountId ?? defaultAccountId('debit');
  const tx: Transaction = {
    id: p.id,
    kind: 'transfer',
    amountCents: p.amountCents,
    currency: 'MXN',
    amountMxnCents: p.amountCents,
    accountId: from,
    toAccountId: toAccount && toAccount !== from ? toAccount : null,
    categoryId: null,
    tags: [],
    description: p.description,
    date: p.date ?? todayISO(),
    createdAt: stamp,
    updatedAt: stamp,
    source: 'app',
    status: 'cleared',
    reconciled: false,
    autoSave: p.kind,
    goalId: goal?.id,
    attachments: [],
  };
  const changes: Change[] = [{ space, col: 'transactions', before: null, after: tx }];
  if (goal) {
    const g = clean(goal);
    changes.push({
      space: goal.space,
      col: 'goals',
      before: g,
      after: { ...g, savedCents: g.savedCents + p.amountCents },
    });
  }
  return changes;
}

const pesos = (c: number) => `$${Math.round(c / 100).toLocaleString('es-MX')}`;

/**
 * Págate primero automático: de cada ingreso nuevo se aparta tu porcentaje.
 * El ingreso queda marcado; si deshaces, se borra el apartado pero no se vuelve a crear.
 */
export async function processPayFirst(): Promise<number> {
  const s = useData.getState();
  const cfg = s.settings.saving?.payFirst;
  if (!cfg?.enabled || !hasSaveTarget(cfg)) return 0;
  const pending = payFirstPending(s.data.transactions, cfg, todayISO());
  if (!pending.length) return 0;
  const changes: Change[] = [];
  const created: Change[] = [];
  let total = 0;
  for (const { income, amountCents } of pending) {
    const inc = find('transactions', income.id);
    if (!inc) continue;
    const mark: Change = {
      space: inc.space,
      col: 'transactions',
      before: clean(inc),
      after: { ...clean(inc), paidFirst: true },
    };
    // Si el ingreso cayó directo en tu cuenta de ahorro, ya está apartado.
    if (!cfg.goalId && cfg.accountId && income.accountId === cfg.accountId) {
      changes.push(mark);
      continue;
    }
    const save = setAsideChanges({
      id: `pf_${income.id}`,
      amountCents,
      fromAccountId: income.accountId,
      target: cfg,
      kind: 'payfirst',
      description: 'Ahorro: me pagué primero',
      date: income.date,
      space: inc.space,
    });
    created.push(...save);
    changes.push(...save, mark);
    total += amountCents;
  }
  if (!changes.length) return 0;
  await applyChanges(changes);
  if (!created.length) return 0;
  const goals = s.data.goals;
  const accounts = s.data.accounts;
  toast(
    `Te pagaste primero: apartamos ${pesos(total)} en ${saveTargetLabel(cfg, accounts, goals)}.`,
    'success',
    [
      {
        label: 'Deshacer',
        onClick: () => {
          const undo = [...created]
            .reverse()
            .map((c) => ({ ...c, before: c.after, after: c.before }));
          void applyChanges(undo).then(() => toast('Listo, no se apartó.'));
        },
      },
    ],
  );
  return created.filter((c) => c.col === 'transactions').length;
}

/** Revisa en segundo plano: cuando entra un ingreso nuevo, aparta lo de "págate primero". */
export function useAutoSaveProcessor() {
  const ready = useData((s) => s.ready);
  const txs = useData((s) => s.data.transactions);
  const enabled = useData((s) => !!s.settings.saving?.payFirst?.enabled);
  const busy = useRef(false);
  useEffect(() => {
    if (!ready || !enabled) return;
    const t = setTimeout(() => {
      if (busy.current) return;
      busy.current = true;
      void processPayFirst()
        .catch(() => 0)
        .finally(() => (busy.current = false));
    }, 1200);
    return () => clearTimeout(t);
  }, [ready, enabled, txs]);
}

/** Manda a tu ahorro lo juntado en la alcancía de redondeo. */
export async function moveRoundUp(): Promise<void> {
  const s = useData.getState();
  const cfg = s.settings.saving.roundUp;
  const st = roundUpStatus(s.data.transactions, cfg);
  if (!st.pendingCents || !hasSaveTarget(cfg)) return;
  await commitWithUndo(
    setAsideChanges({
      id: `ru_${Date.now().toString(36)}`,
      amountCents: st.pendingCents,
      fromAccountId: defaultAccountId('debit'),
      target: cfg,
      kind: 'roundup',
      description: 'Alcancía de redondeo',
    }),
    `Apartaste ${pesos(st.pendingCents)} de tu alcancía`,
  );
}

/** Manda a tu ahorro lo que no utilizaste (o lo que te sobró del mes). */
export async function moveToSavings(p: {
  amountCents: number;
  target: SaveTarget;
  kind: 'notspent' | 'leftover';
  id?: string;
  description: string;
}): Promise<void> {
  if (p.amountCents <= 0 || !hasSaveTarget(p.target)) return;
  await commitWithUndo(
    setAsideChanges({
      id: p.id ?? `${p.kind === 'leftover' ? 'lo' : 'ns'}_${Date.now().toString(36)}`,
      amountCents: p.amountCents,
      fromAccountId: defaultAccountId('debit'),
      target: p.target,
      kind: p.kind,
      description: p.description,
    }),
    `Apartaste ${pesos(p.amountCents)}`,
  );
}
