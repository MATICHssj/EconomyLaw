import {
  RecurringSchema,
  advanceRecurring,
  detectSubscriptions,
  isDemoDoc,
  looksVariableBill,
  todayISO,
  type Recurring,
} from '@fina/core';
import { applyChanges, type Change } from '@/lib/actions';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';

const DONE_KEY = 'fina:auto-reminders';

function done(): Set<string> {
  try {
    return new Set((localStorage.getItem(DONE_KEY) ?? '').split('|').filter(Boolean));
  } catch {
    return new Set();
  }
}

/**
 * Recordatorios automáticos: lo que se repite (Netflix, Spotify, el gimnasio, el
 * internet…) se vuelve recordatorio solo, con aviso 2 días antes. Si lo borras,
 * no se vuelve a crear.
 */
export async function processAutoReminders(today = todayISO()): Promise<string[]> {
  const s = useData.getState();
  if (!s.settings.autoReminders) return [];
  const seen = done();
  const txs = s.data.transactions.filter((t) => !isDemoDoc(t));
  const found = detectSubscriptions(txs, s.data.recurring, today).filter(
    (d) => !seen.has(d.key) && (d.occurrences >= 3 || d.categoryId === 'subscriptions'),
  );
  if (!found.length) return [];
  const accounts = new Map(s.data.accounts.map((a) => [a.id, a]));
  const stamp = new Date().toISOString();
  const changes: Change[] = [];
  for (const d of found) {
    const acc = d.accountId ? accounts.get(d.accountId) : undefined;
    let rec: Recurring = RecurringSchema.parse({
      id: `auto_${d.key.replace(/[^a-z0-9]/g, '').slice(0, 30)}_${d.frequency}`,
      name: d.name,
      template: {
        kind: 'expense',
        amountCents: d.amountCents,
        accountId: d.accountId,
        categoryId: d.categoryId,
        description: d.name,
        merchant: d.name,
      },
      frequency: d.frequency,
      nextDate: d.nextDate,
      remindDaysBefore: 2,
      isSubscription: d.categoryId === 'subscriptions',
      variable: looksVariableBill(d.name, d.categoryId),
      // Si sale de una tarjeta o cuenta, casi seguro se cobra solo.
      payMethod: acc && acc.type !== 'cash' ? 'auto' : 'manual',
      createdAt: stamp,
    });
    let guard = 0;
    while (rec.nextDate < today && guard++ < 24) rec = { ...rec, ...advanceRecurring(rec) };
    changes.push({ space: 'personal', col: 'recurring', before: null, after: rec });
    seen.add(d.key);
  }
  try {
    localStorage.setItem(DONE_KEY, [...seen].join('|'));
  } catch {
    /* sin almacenamiento */
  }
  await applyChanges(changes);
  const names = found.map((d) => d.name);
  toast(
    `Te voy a recordar ${names.slice(0, 3).join(', ')}${names.length > 3 ? ' y más' : ''}: se repite${names.length > 1 ? 'n' : ''}.`,
    'info',
  );
  return names;
}
