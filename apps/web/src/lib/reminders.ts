import { RecurringSchema, formatLongDate, newId, type Recurring } from '@fina/core';
import type { ParsedReminder } from '@fina/parser';
import { commitWithUndo, type Change } from './actions';
import type { Space } from './backend/types';

export function reminderToRecurring(r: ParsedReminder): Recurring {
  return RecurringSchema.parse({
    id: newId(),
    name: r.name,
    template: {
      kind: r.kind,
      amountCents: r.amountCents,
      currency: r.currency,
      accountId: r.accountId ?? null,
      toAccountId: r.toAccountId ?? null,
      categoryId:
        r.kind === 'debt_payment'
          ? null
          : (r.categoryId ?? (r.kind === 'income' ? 'other_income' : 'other')),
      description: r.name,
      merchant: r.merchant,
    },
    frequency: r.frequency,
    nextDate: r.date,
    remindDaysBefore: 1,
    // Sin monto: al pagarlo te pregunta cuánto fue.
    variable: r.amountCents === 0,
    createdAt: new Date().toISOString(),
  });
}

/** Guarda lo que escribiste ("pagar luz 500 el 15") en la agenda. */
export async function saveReminders(
  list: ParsedReminder[],
  space: Space = 'personal',
): Promise<void> {
  if (!list.length) return;
  const changes: Change[] = list.map((r) => ({
    space,
    col: 'recurring',
    before: null,
    after: reminderToRecurring(r),
  }));
  const [first] = list;
  await commitWithUndo(
    changes,
    list.length === 1
      ? `${first!.name}: en tu agenda, ${formatLongDate(first!.date)}`
      : `${list.length} pendientes en tu agenda`,
  );
}
