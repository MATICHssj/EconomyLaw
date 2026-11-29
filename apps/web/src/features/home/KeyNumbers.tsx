import { Link } from 'react-router';
import { ArrowDownLeft, ArrowUpRight, CreditCard, Wallet } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { monthEnd, monthStart } from '@fina/core';
import { useFinance } from '@/lib/finance';
import { Money, cx } from '@/components/ui';

/** Los números clave de un vistazo: cuánto tienes, gastaste, te entró y debes. */
export function KeyNumbers() {
  const f = useFinance();
  const from = monthStart(f.month);
  const to = monthEnd(f.month);
  const tiles: Array<{
    label: string;
    cents: number | null;
    hint: string;
    icon: LucideIcon;
    to: string;
    tone?: 'income' | 'warn';
  }> = [
    {
      label: 'Tienes',
      cents: f.hasAccounts ? f.available : null,
      hint: f.hasAccounts ? 'en efectivo y cuentas' : 'Agrega tus cuentas',
      icon: Wallet,
      to: '/cuentas',
    },
    {
      label: 'Gastaste',
      cents: f.monthSummary.spentCents,
      hint: 'este mes',
      icon: ArrowUpRight,
      to: `/movimientos?from=${from}&to=${to}`,
    },
    {
      label: 'Te entró',
      cents: f.monthSummary.incomeCents,
      hint: 'este mes',
      icon: ArrowDownLeft,
      to: `/movimientos?from=${from}&to=${to}`,
      tone: 'income',
    },
    {
      label: 'Debes',
      cents: f.owed,
      hint: f.owed > 0 ? 'en tarjetas y créditos' : 'nada en tarjetas',
      icon: CreditCard,
      to: '/tarjetas',
      tone: f.owed > 0 ? 'warn' : undefined,
    },
  ];
  return (
    <section aria-label="Tus números" className="grid grid-cols-2 gap-2">
      {tiles.map((t) => (
        <Link
          key={t.label}
          to={t.to}
          className="flex min-w-0 items-start gap-2.5 rounded-2xl border border-line bg-surface p-3 transition hover:border-accent-300"
        >
          <span
            className={cx(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
              t.tone === 'income'
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                : t.tone === 'warn'
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'bg-surface-2 text-ink/70',
            )}
          >
            <t.icon className="h-4 w-4" strokeWidth={2} aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block text-xs text-muted">{t.label}</span>
            {t.cents === null ? (
              <span className="block text-sm font-semibold text-accent-700">{t.hint}</span>
            ) : (
              <>
                <Money
                  cents={t.cents}
                  className={cx(
                    'block truncate text-lg font-bold',
                    t.tone === 'income' && t.cents > 0 ? 'text-income' : 'text-ink',
                  )}
                />
                <span className="block truncate text-[0.7rem] text-muted">{t.hint}</span>
              </>
            )}
          </span>
        </Link>
      ))}
    </section>
  );
}
