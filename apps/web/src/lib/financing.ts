import {
  DebtSchema,
  FINANCING_INFO,
  financingStatus,
  newId,
  todayISO,
  type Debt,
  type FinancingPlan,
  type Transaction,
} from '@fina/core';
import {
  applyChanges,
  clean,
  commitWithUndo,
  currentSpace,
  defaultAccountId,
  find,
  installmentPlanFromForm,
  type Change,
} from '@/lib/actions';
import { getDocs } from '@/stores/data';
import type { Space } from '@/lib/backend/types';

/**
 * Compras a plazos (auto, casa, compu…). Cada pago se anota en dos partes:
 * lo que va a capital (en la categoría de lo que compraste) y los intereses +
 * seguro (en "Comisiones e intereses"), para que veas cuánto te cuesta el crédito.
 */

const now = () => new Date().toISOString();

function expense(p: {
  amountCents: number;
  accountId: string | null;
  categoryId: string;
  description: string;
  date: string;
  tags?: string[];
}): Transaction {
  const stamp = now();
  return {
    id: newId(),
    kind: 'expense',
    amountCents: p.amountCents,
    currency: 'MXN',
    amountMxnCents: p.amountCents,
    accountId: p.accountId,
    toAccountId: null,
    categoryId: p.categoryId,
    tags: p.tags ?? ['plazos'],
    description: p.description,
    date: p.date,
    createdAt: stamp,
    updatedAt: stamp,
    source: 'app',
    status: 'cleared',
    reconciled: false,
    attachments: [],
  };
}

export interface NewFinancing {
  name: string;
  plan: FinancingPlan;
  /** Anotar el enganche como gasto (desde la cuenta de pago). */
  recordDownPayment: boolean;
}

/** Guarda una compra a crédito (banco, agencia, tienda) con su plan de pagos. */
export async function createFinancing({
  name,
  plan,
  recordDownPayment,
}: NewFinancing): Promise<Debt> {
  const space = currentSpace();
  const info = FINANCING_INFO[plan.item];
  const st = financingStatus(plan, todayISO());
  const debt = DebtSchema.parse({
    id: newId(),
    name: name.trim() || info.label,
    kind: info.debtKind,
    balanceCents: st.balanceCents,
    annualRate: plan.annualRate,
    minPaymentCents: st.next?.paymentCents ?? 0,
    accountId: null,
    plan,
    createdAt: now(),
  });
  const changes: Change[] = [{ space, col: 'debts', before: null, after: debt }];
  if (recordDownPayment && plan.downPaymentCents > 0)
    changes.push({
      space,
      col: 'transactions',
      before: null,
      after: expense({
        amountCents: plan.downPaymentCents,
        accountId: plan.payFromAccountId ?? defaultAccountId(),
        categoryId: info.categoryId,
        description: `Enganche: ${debt.name}`,
        date: todayISO(),
      }),
    });
  await commitWithUndo(changes, `${debt.name}: guardado`);
  return debt;
}

/** Compra con tarjeta a meses: el plan de MSI de siempre (más el enganche, si hubo). */
export async function createCardInstallments(p: {
  name: string;
  item: FinancingPlan['item'];
  priceCents: number;
  downPaymentCents: number;
  months: number;
  annualRate: number;
  cardAccountId: string;
  downFromAccountId: string | null;
}): Promise<void> {
  const space = currentSpace();
  const info = FINANCING_INFO[p.item];
  const today = todayISO();
  const { plan, tx } = installmentPlanFromForm({
    description: p.name.trim() || info.label,
    totalCents: p.priceCents - p.downPaymentCents,
    months: p.months,
    accountId: p.cardAccountId,
    startDate: today,
    paidMonths: 0,
    categoryId: info.categoryId,
    annualRate: p.annualRate,
  });
  const changes: Change[] = [
    { space, col: 'installmentPlans', before: null, after: plan },
    { space, col: 'transactions', before: null, after: tx },
  ];
  if (p.downPaymentCents > 0)
    changes.push({
      space,
      col: 'transactions',
      before: null,
      after: expense({
        amountCents: p.downPaymentCents,
        accountId: p.downFromAccountId ?? defaultAccountId(),
        categoryId: info.categoryId,
        description: `Enganche: ${p.name.trim() || info.label}`,
        date: today,
      }),
    });
  await commitWithUndo(
    changes,
    `${p.name.trim() || info.label}: a ${p.months} meses en tu tarjeta`,
  );
}

/** Cambios para registrar el siguiente pago (capital + intereses) de una compra a plazos. */
function paymentChanges(debt: Debt & { space: Space }, date: string): Change[] {
  const plan = debt.plan!;
  const st = financingStatus(plan, date);
  const row = st.next;
  if (!row) return [];
  const info = FINANCING_INFO[plan.item];
  const accountId = plan.payFromAccountId ?? defaultAccountId();
  const label = `${debt.name} (${row.n}/${st.totalCount})`;
  const changes: Change[] = [
    {
      space: debt.space,
      col: 'transactions',
      before: null,
      after: {
        ...expense({
          amountCents: row.principalCents,
          accountId,
          categoryId: info.categoryId,
          description: label,
          date,
        }),
        id: `fin_${debt.id}_${row.n}`,
      },
    },
  ];
  const cost = row.interestCents + row.insuranceCents;
  if (cost > 0)
    changes.push({
      space: debt.space,
      col: 'transactions',
      before: null,
      after: {
        ...expense({
          amountCents: cost,
          accountId,
          categoryId: 'debt_costs',
          description: `Intereses${row.insuranceCents ? ' y seguro' : ''}: ${label}`,
          date,
        }),
        id: `fin_${debt.id}_${row.n}_int`,
      },
    });
  const nextPlan = { ...plan, paidCount: plan.paidCount + 1 };
  const after = financingStatus(nextPlan, date);
  changes.push({
    space: debt.space,
    col: 'debts',
    before: clean(debt),
    after: {
      ...clean(debt),
      plan: nextPlan,
      balanceCents: after.balanceCents,
      minPaymentCents: after.next?.paymentCents ?? 0,
      archived: after.done,
    },
  });
  return changes;
}

/** "Ya lo pagué": anota el siguiente pago de esa compra a plazos. */
export async function payFinancing(debtId: string, date = todayISO()): Promise<void> {
  const debt = find('debts', debtId);
  if (!debt?.plan) return;
  const changes = paymentChanges(debt, date);
  if (!changes.length) return;
  const done = !!(changes.at(-1)!.after as Debt).archived;
  await commitWithUndo(
    changes,
    done ? `¡Terminaste de pagar ${debt.name}!` : `Pago de ${debt.name} anotado`,
  );
}

/** Abono a capital: baja lo que debes, y con eso pagas menos intereses y terminas antes. */
export async function prepayFinancing(
  debtId: string,
  amountCents: number,
  fromAccountId: string | null,
): Promise<void> {
  const debt = find('debts', debtId);
  if (!debt?.plan || amountCents <= 0) return;
  const today = todayISO();
  const plan: FinancingPlan = {
    ...debt.plan,
    extraPayments: [...debt.plan.extraPayments, { date: today, amountCents }],
  };
  const st = financingStatus(plan, today);
  await commitWithUndo(
    [
      {
        space: debt.space,
        col: 'transactions',
        before: null,
        after: expense({
          amountCents,
          accountId: fromAccountId ?? plan.payFromAccountId ?? defaultAccountId(),
          categoryId: FINANCING_INFO[plan.item].categoryId,
          description: `Abono a capital: ${debt.name}`,
          date: today,
        }),
      },
      {
        space: debt.space,
        col: 'debts',
        before: clean(debt),
        after: {
          ...clean(debt),
          plan,
          balanceCents: st.balanceCents,
          minPaymentCents: st.next?.paymentCents ?? 0,
          archived: st.done,
        },
      },
    ],
    'Abono a capital anotado',
  );
}

/** Domiciliados: registra solos los pagos que ya vencieron. */
export async function processDueFinancing(today = todayISO()): Promise<number> {
  let count = 0;
  for (const d0 of getDocs('debts')) {
    if (d0.archived || !d0.plan?.autopay) continue;
    let debt: (Debt & { space: Space }) | undefined = d0;
    let guard = 0;
    const changes: Change[] = [];
    while (debt?.plan && guard++ < 60) {
      const next = financingStatus(debt.plan, today).next;
      if (!next || next.date > today) break;
      const step = paymentChanges(debt, next.date);
      changes.push(...step.slice(0, -1));
      const upd = step.at(-1)!.after as Debt;
      debt = { ...upd, space: debt.space };
      count++;
    }
    if (changes.length && debt) {
      changes.push({ space: d0.space, col: 'debts', before: clean(d0), after: clean(debt) });
      await applyChanges(changes);
    }
  }
  return count;
}
