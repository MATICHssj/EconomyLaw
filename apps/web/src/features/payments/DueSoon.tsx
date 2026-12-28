import { Link } from 'react-router';
import { addDays, formatLongDate, weekday, type UpcomingItem } from '@fina/core';
import { useFinance } from '@/lib/finance';
import { Money, cx } from '@/components/ui';
import { usePayActions } from './PayActions';

const DAY = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export function whenShort(u: UpcomingItem): string {
  if (u.daysUntil < 0) return 'vencido';
  if (u.daysUntil === 0) return 'hoy';
  if (u.daysUntil === 1) return 'mañana';
  return `en ${u.daysUntil} días`;
}

/** Lo que toca pagar pronto (vencidos primero). Los MSI van dentro del pago de la tarjeta. */
export function useDueSoon(days = 30) {
  const f = useFinance();
  const limit = addDays(f.today, days);
  const items = [
    ...f.overdue.filter((u) => u.direction === 'out'),
    ...f.upcoming.filter(
      (u) =>
        u.direction === 'out' && u.type !== 'installment' && u.type !== 'trip' && u.date <= limit,
    ),
  ];
  return { items, total: items.reduce((s, u) => s + u.amountCents, 0) };
}

/** Franja de Inicio: tu semana de un vistazo y lo siguiente que toca pagar. */
export function DueSoonStrip() {
  const { items, total } = useDueSoon(30);
  const today = useFinance().today;
  const { action, sheets } = usePayActions();
  if (!items.length) return null;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  return (
    <div className="border-t border-line px-4 py-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-ink">
          Lo que sigue · <Money cents={total} className="font-bold" />{' '}
          <span className="font-normal text-muted">en 30 días</span>
        </p>
        <Link to="/calendario" className="shrink-0 text-xs font-semibold text-accent-700">
          Ver agenda
        </Link>
      </div>
      <div className="mb-2 grid grid-cols-7 gap-1">
        {week.map((d) => {
          const n = items.filter((u) => u.date === d).length;
          return (
            <Link
              key={d}
              to={`/calendario?dia=${d}`}
              aria-label={`${formatLongDate(d)}: ${n ? `${n} por pagar` : 'nada por pagar'}`}
              className={cx(
                'flex flex-col items-center rounded-xl py-1.5 transition',
                n
                  ? 'bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200'
                  : 'text-muted hover:bg-surface-2',
              )}
            >
              <span className="text-[0.7rem]">{d === today ? 'hoy' : DAY[weekday(d)]}</span>
              <span className="text-sm font-semibold tabular-nums">{Number(d.slice(8))}</span>
              <span
                aria-hidden
                className={cx(
                  'mt-0.5 h-1.5 w-1.5 rounded-full',
                  n ? 'bg-accent-600' : 'bg-transparent',
                )}
              />
            </Link>
          );
        })}
      </div>
      <ul className="divide-y divide-line">
        {items.slice(0, 2).map((u) => (
          <li key={u.id} className="flex items-center gap-2 py-2 text-sm last:pb-0">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-ink">{u.title}</span>
              <span
                className={cx(
                  'text-xs',
                  u.daysUntil < 0
                    ? 'font-semibold text-rose-600'
                    : u.daysUntil <= 3
                      ? 'font-semibold text-amber-700 dark:text-amber-400'
                      : 'text-muted',
                )}
              >
                {whenShort(u)}
              </span>
            </span>
            <span className="shrink-0 font-semibold text-ink">
              {u.amountCents > 0 ? <Money cents={u.amountCents} /> : 'Sin monto'}
            </span>
            <span className="shrink-0">{action(u)}</span>
          </li>
        ))}
      </ul>
      {sheets}
    </div>
  );
}
