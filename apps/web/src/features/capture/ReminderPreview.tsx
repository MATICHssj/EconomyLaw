import { CalendarClock } from 'lucide-react';
import {
  FREQUENCY_LABELS,
  formatLongDate,
  formatMoney,
  WEEKDAYS_ES,
  addDays,
  weekday,
} from '@fina/core';
import type { ParsedReminder } from '@fina/parser';
import { useToday } from '@/lib/finance';
import { useData } from '@/stores/data';

/** Vista previa: "Luz · $500 · viernes 15 de enero · a tu agenda". */
export function ReminderPreview({
  reminder: r,
  onExpense,
}: {
  reminder: ParsedReminder;
  /** "No es para después": anótalo como gasto. */
  onExpense?: () => void;
}) {
  const today = useToday();
  const account = useData((s) => s.data.accounts.find((a) => a.id === r.accountId)?.name);
  const day = `${WEEKDAYS_ES[weekday(r.date)]} ${formatLongDate(r.date)}`;
  const near = r.date === today ? 'hoy, ' : r.date === addDays(today, 1) ? 'mañana, ' : '';
  return (
    <div
      data-testid="reminder-preview"
      className="flex items-center gap-3 rounded-2xl border border-accent-200 bg-accent-50/60 p-2.5 dark:border-accent-900 dark:bg-accent-950/40"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface text-accent-700 dark:text-accent-300">
        <CalendarClock className="h-5 w-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-semibold text-ink">{r.name}</span>
          <span className="shrink-0 font-bold text-ink tabular-nums">
            {r.amountCents > 0 ? formatMoney(r.amountCents, { currency: r.currency }) : 'Sin monto'}
          </span>
        </div>
        <p className="text-sm text-muted">
          {r.direction === 'in' ? 'Te llega' : 'Para pagar'}{' '}
          <b className="font-semibold text-ink">{near + day}</b>
          {r.frequency !== 'once' && ` · ${FREQUENCY_LABELS[r.frequency].toLowerCase()}`}
          {account && ` · ${account}`}
        </p>
        {onExpense && (
          <button
            type="button"
            onClick={onExpense}
            className="mt-0.5 text-sm font-semibold text-accent-700 dark:text-accent-300"
          >
            {r.direction === 'in' ? 'Ya me llegó: anótalo' : 'Ya lo pagué: anótalo como gasto'}
          </button>
        )}
      </div>
    </div>
  );
}
