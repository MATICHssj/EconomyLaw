import { useFeatures } from '@/lib/features';
import { Link } from 'react-router';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, CreditCard, RefreshCw } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useMemo } from 'react';
import {
  addDays,
  addQuincenas,
  daysBetween,
  daysLeftInMonth,
  formatMoney,
  formatMonthKey,
  monthEnd,
  monthStart,
  percent,
  payPeriodWords,
  quincenaOf,
  summarizePeriod,
} from '@fina/core';
import { useFinance, useMoneyDocs, usePayday } from '@/lib/finance';
import { DueSoonStrip } from '@/features/payments/DueSoon';
import { useData, useDocs } from '@/stores/data';
import { useUI } from '@/stores/ui';
import { Money, ProgressBar, cx } from '@/components/ui';

function checkedLabel(ago: number | null): string {
  if (ago === null) return 'Aún no revisas tus saldos';
  if (ago <= 0) return 'Al corriente hoy';
  if (ago === 1) return 'Al corriente desde ayer';
  return `Revisado hace ${ago} días`;
}

/**
 * El resumen de Inicio: cuánto tienes hoy, cuánto te entró, cuánto gastaste
 * este mes y cuánto debes. Todo en un solo lugar (sin repetirse más abajo).
 */
export function KeyNumbers() {
  const f = useFinance();
  const settings = useData((s) => s.settings);
  const on = useFeatures();
  const loans = useData((s) => s.data.loans);
  const { accounts, transactions: txs } = useMoneyDocs();
  const plans = useDocs('installmentPlans');
  const openCheck = useUI((s) => s.setBalanceCheck);
  const payday = usePayday();
  const words = payPeriodWords(payday);
  const byQuincena = settings.periodView === 'quincena';

  // Por quincena: lo de esta quincena y lo de la pasada a estas alturas.
  const q = useMemo(() => {
    if (!byQuincena) return null;
    const cur = quincenaOf(f.today, payday);
    const prev = addQuincenas(cur, -1, payday);
    const elapsed = Math.round(daysBetween(cur.from, f.today));
    const prevPoint = addDays(prev.from, elapsed);
    return {
      cur,
      now: summarizePeriod(txs, plans, cur.from, f.today),
      prevSpent: summarizePeriod(txs, plans, prev.from, prevPoint > prev.to ? prev.to : prevPoint)
        .spentCents,
    };
  }, [byQuincena, f.today, txs, plans, payday]);

  const from = q ? q.cur.from : monthStart(f.month);
  const to = q ? q.cur.to : monthEnd(f.month);
  const monthName = q ? words.now : `en ${formatMonthKey(f.month, false).toLowerCase()}`;
  const { incomeCents: income, spentCents: spent } = q ? q.now : f.monthSummary;
  const savings = accounts
    .filter((a) => !a.archived && (a.type === 'savings' || a.type === 'investment'))
    .reduce((s, a) => s + (f.balances[a.id] ?? 0), 0);
  const owedPeople = loans
    .filter((l) => l.direction === 'borrowed' && !l.closed)
    .reduce((s, l) => s + Math.max(0, l.amountCents - l.paidCents), 0);
  const owed = f.owed + owedPeople + f.loansOwed;
  const owedParts = [
    f.owed > 0 && 'tarjetas',
    f.loansOwed > 0 && 'créditos',
    owedPeople > 0 && 'personas',
  ].filter(Boolean) as string[];
  const owedHint =
    owedParts.length > 1
      ? `${owedParts.slice(0, -1).join(', ')} y ${owedParts.at(-1)}`
      : owedParts[0] === 'personas'
        ? 'a personas'
        : `en ${owedParts[0] ?? 'tarjetas'}`;
  const owedTo =
    f.owed > 0
      ? '/tarjetas'
      : f.loansOwed > 0
        ? '/plazos'
        : owedPeople > 0
          ? '/personas'
          : '/tarjetas';
  const checkedAt = settings.balanceCheckedAt;
  const ago = checkedAt ? daysBetween(checkedAt, f.today) : null;
  // Cuenta en $0 y sin movimientos: todavía no nos dice cuánto tiene.
  const known = f.hasAccounts && !(f.available === 0 && f.txCount === 0);
  const negative = known && f.available < 0;
  const stale = negative || ago === null || ago >= 7;
  const diff = q
    ? q.prevSpent
      ? percent(spent - q.prevSpent, q.prevSpent)
      : null
    : f.prevSamePoint.spentCents
      ? percent(f.spentToDate - f.prevSamePoint.spentCents, f.prevSamePoint.spentCents)
      : null;
  const organized = on('budgets');
  const left = income - spent;

  const tiles: Array<{
    label: string;
    cents: number;
    hint: string;
    icon: LucideIcon;
    to: string;
    tone: 'income' | 'spent' | 'owed';
  }> = [
    {
      label: 'Te entró',
      cents: income,
      hint: monthName,
      icon: ArrowDownLeft,
      to: f.incomeSourcesCount ? '/ingresos' : `/movimientos?tipo=income&from=${from}&to=${to}`,
      tone: 'income',
    },
    {
      label: 'Gastaste',
      cents: spent,
      hint:
        diff !== null && Math.abs(diff) >= 3
          ? `${diff < 0 ? '▼' : '▲'} ${Math.abs(diff)} % ${diff < 0 ? 'menos' : 'más'}`
          : monthName,
      icon: ArrowUpRight,
      to: `/movimientos?tipo=expense&from=${from}&to=${to}`,
      tone: 'spent',
    },
    {
      label: 'Debes',
      cents: owed,
      hint:
        owed <= 0
          ? 'nada, ¡bien!'
          : f.debt.monthlyCents > 0 && !settings.privacyMode
            ? `pagas ${formatMoney(f.debt.monthlyCents)}/mes`
            : owedHint,
      icon: CreditCard,
      to: owed > 0 ? '/debes' : owedTo,
      tone: 'owed',
    },
  ];

  return (
    <section
      aria-label="Tu dinero hoy"
      className="overflow-hidden rounded-3xl border border-line bg-surface shadow-sm"
    >
      <div className="flex items-start gap-3 p-4 pb-3">
        {known ? (
          <Link to="/cuentas" className="min-w-0 flex-1">
            <p className="text-sm font-medium text-muted">Tienes hoy</p>
            <Money
              cents={f.available}
              className={cx(
                'block truncate text-4xl font-extrabold tracking-tight',
                negative ? 'text-amber-600 dark:text-amber-400' : 'text-ink',
              )}
            />
            <p className="text-xs text-muted">
              para gastar
              {savings > 0 && (
                <>
                  {' '}
                  · y <Money cents={savings} /> en ahorro
                </>
              )}
            </p>
            {f.committed > 0 && f.available > 0 && (
              <p className="mt-1 text-xs text-muted">
                Ya tiene dueño:{' '}
                <Money
                  cents={Math.min(f.committed, f.available)}
                  className="font-semibold text-ink"
                />{' '}
                para pagos{f.nextPayday ? ' antes de tu próximo ingreso' : ''} · libre{' '}
                <Money
                  cents={Math.max(0, f.available - f.committed)}
                  className={cx(
                    'font-semibold',
                    f.available >= f.committed ? 'text-income' : 'text-rose-600',
                  )}
                />
              </p>
            )}
          </Link>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-muted">Tienes hoy</p>
            <p className="text-lg font-bold text-ink">¿Cuánto dinero tienes?</p>
            <p className="text-xs text-muted">Dímelo y te lo llevo al día.</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => openCheck(true)}
          className={cx(
            'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition',
            stale
              ? 'bg-accent-600 text-white shadow-sm hover:bg-accent-700'
              : 'bg-accent-50 text-accent-700 hover:bg-accent-100 dark:bg-accent-950/60 dark:text-accent-200',
          )}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          {known ? 'Actualizar' : 'Empezar'}
        </button>
      </div>
      {known && (
        <button
          type="button"
          onClick={() => openCheck(true)}
          className={cx(
            'mx-4 mb-3 flex items-center gap-1.5 text-xs',
            negative || ago === null
              ? 'font-medium text-amber-700 dark:text-amber-400'
              : stale
                ? 'text-muted'
                : 'text-income',
          )}
        >
          <span
            aria-hidden
            className={cx(
              'h-1.5 w-1.5 rounded-full',
              negative || ago === null ? 'bg-amber-500' : stale ? 'bg-muted/60' : 'bg-emerald-500',
            )}
          />
          {negative
            ? 'Faltan cosas por anotar: dime cuánto tienes de verdad'
            : `${checkedLabel(ago)}${stale ? ' · ¿cuadra con lo que tienes?' : ''}`}
        </button>
      )}

      <div className="grid grid-cols-3 divide-x divide-line border-t border-line">
        {tiles.map((t) => (
          <Link
            key={t.label}
            to={t.to}
            className="group min-w-0 px-3 py-3 transition hover:bg-surface-2"
          >
            <span className="flex items-center gap-1 text-xs text-muted">
              <t.icon
                className={cx(
                  'h-3.5 w-3.5 shrink-0',
                  t.tone === 'income'
                    ? 'text-income'
                    : t.tone === 'owed' && t.cents > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-ink/60',
                )}
                strokeWidth={2.25}
                aria-hidden
              />
              {t.label}
              <ChevronRight
                className="ml-auto h-3 w-3 opacity-0 transition group-hover:opacity-60"
                aria-hidden
              />
            </span>
            <Money
              cents={t.cents}
              compact={Math.abs(t.cents) >= 10_000_000}
              className={cx(
                'mt-0.5 block truncate text-[1.05rem] font-bold',
                t.tone === 'income' && t.cents > 0 ? 'text-income' : 'text-ink',
              )}
            />
            <span
              title={
                t.tone === 'spent'
                  ? `Comparado con ${q ? words.last : 'el mes pasado'} a esta misma altura`
                  : undefined
              }
              className={cx(
                'block truncate text-[0.7rem]',
                t.tone === 'spent' && diff !== null && Math.abs(diff) >= 3
                  ? diff < 0
                    ? 'text-income'
                    : 'text-amber-600 dark:text-amber-400'
                  : 'text-muted',
              )}
            >
              {t.hint}
            </span>
          </Link>
        ))}
      </div>

      <DueSoonStrip />

      {(income > 0 || (organized && f.budgetTotal > 0)) && (
        <div className="space-y-3 border-t border-line px-4 py-3">
          {income > 0 && (
            <div>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="text-muted">
                  {left >= 0 ? 'Te queda de lo que te entró' : 'Gastaste más de lo que te entró'}
                </span>
                <Money
                  cents={Math.abs(left)}
                  className={cx(
                    'font-semibold',
                    left >= 0 ? 'text-income' : 'text-amber-600 dark:text-amber-400',
                  )}
                />
              </div>
              <ProgressBar
                value={percent(spent, income)}
                status={spent > income ? 'over' : spent > income * 0.85 ? 'warn' : 'accent'}
                label={`Gastaste el ${percent(spent, income)} % de lo que te entró`}
              />
            </div>
          )}
          {organized && f.budgetTotal > 0 && (
            <div>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="text-muted">Presupuesto del mes</span>
                <span className="text-xs text-muted">quedan {daysLeftInMonth(f.today)} días</span>
              </div>
              <ProgressBar
                value={percent(f.budgetSpent, f.budgetTotal)}
                status={
                  f.budgetSpent > f.budgetTotal
                    ? 'over'
                    : f.budgetSpent > f.budgetTotal * 0.8
                      ? 'warn'
                      : 'accent'
                }
                label="Presupuesto del mes"
              />
              <p className="mt-1 text-xs text-muted">
                Llevas <Money cents={f.budgetSpent} className="font-semibold text-ink" /> de{' '}
                <Money cents={f.budgetTotal} />
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
