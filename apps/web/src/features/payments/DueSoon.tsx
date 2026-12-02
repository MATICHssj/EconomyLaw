import { Link } from 'react-router';
import { addDays, type UpcomingItem } from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import { useFinance } from '@/lib/finance';
import { Money, cx } from '@/components/ui';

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

/** Franja de Inicio: lo próximo que tienes que pagar, a la vista. */
export function DueSoonStrip() {
  const { items, total } = useDueSoon(30);
  if (!items.length) return null;
  return (
    <div className="border-t border-line px-4 py-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-ink">
          Por pagar en 30 días · <Money cents={total} className="font-bold" />
        </p>
        <Link to="/pagos" className="text-xs font-semibold text-accent-700">
          Ver todo
        </Link>
      </div>
      <ul className="space-y-1.5">
        {items.slice(0, 3).map((u) => (
          <li key={u.id}>
            <Link to="/pagos" className="flex items-center gap-2.5 text-sm">
              <span
                className={cx(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                  u.daysUntil < 0
                    ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40'
                    : 'bg-surface-2 text-ink/70',
                )}
              >
                <EmojiIcon emoji={u.emoji} className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1 truncate text-ink">{u.title}</span>
              <span
                className={cx(
                  'shrink-0 text-xs',
                  u.daysUntil < 0
                    ? 'font-semibold text-rose-600'
                    : u.daysUntil <= 3
                      ? 'font-semibold text-amber-600 dark:text-amber-400'
                      : 'text-muted',
                )}
              >
                {whenShort(u)}
              </span>
              {u.estimated && <span className="text-xs text-muted">~</span>}
              <Money
                cents={u.amountCents}
                className="w-24 shrink-0 text-right font-semibold text-ink"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
