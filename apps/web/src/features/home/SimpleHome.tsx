import { Link } from 'react-router';
import { ArrowDownLeft, ArrowRight, CalendarClock, List, Plus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { formatLongDate, untilNextIncome, untilNextMoney } from '@fina/core';
import { useFinance } from '@/lib/finance';
import { useData } from '@/stores/data';
import { toast, useUI } from '@/stores/ui';
import { EmojiIcon } from '@/components/icons';
import { Money, cx } from '@/components/ui';
import { useInsights } from './insights';
import { useHiddenInsights, visibleInsights } from './hiddenInsights';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Buenos días';
  if (h < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

function BigButton({
  icon: Icon,
  label,
  onClick,
  to,
  primary,
}: {
  icon: LucideIcon;
  label: string;
  onClick?: () => void;
  to?: string;
  primary?: boolean;
}) {
  const cls = cx(
    'flex min-h-28 flex-col items-center justify-center gap-2 rounded-3xl border p-4 text-center text-lg font-semibold transition active:scale-[0.98]',
    primary
      ? 'border-accent-600 bg-accent-600 text-white shadow-sm hover:bg-accent-700'
      : 'border-line bg-surface text-ink hover:bg-surface-2',
  );
  const inner = (
    <>
      <Icon className="h-8 w-8" strokeWidth={1.75} aria-hidden />
      {label}
    </>
  );
  return to ? (
    <Link to={to} className={cls}>
      {inner}
    </Link>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

/**
 * Modo sencillo: letras grandes, un solo número importante y 4 botones.
 * Para empezar sin abrumarse (o para papás y abuelos).
 */
export function SimpleHome() {
  const f = useFinance();
  const profile = useData((s) => s.profile);
  const updateSettings = useData((s) => s.updateSettings);
  const openCapture = useUI((s) => s.openCapture);
  const openCheck = useUI((s) => s.setBalanceCheck);
  const hiddenAlerts = useHiddenInsights((s) => s.hidden);
  const insights = visibleInsights(useInsights(f), hiddenAlerts, f.today)
    .filter((i) => i.tone === 'bad')
    .slice(0, 2);
  const name = (profile?.name ?? '').split(' ')[0];
  const nextPay = f.upcoming.find((u) => u.direction === 'out' && u.daysUntil >= 0);
  const showPerDay = f.hasAccounts && f.available > 0 && !!f.nextPayday;

  return (
    <div className="space-y-5 pt-2">
      <header>
        <p className="text-muted">{formatLongDate(f.today)}</p>
        <h1 className="text-3xl font-bold tracking-tight text-ink">
          {greeting()}
          {name ? `, ${name}` : ''}
        </h1>
      </header>

      <section
        aria-label="Tu dinero"
        className="rounded-3xl border border-line bg-surface p-5 text-center shadow-sm"
      >
        {showPerDay ? (
          <>
            <p className="text-lg text-muted">Hoy puedes gastar</p>
            <Money cents={f.safe.perDayCents} className="block text-5xl font-extrabold text-ink" />
            <p className="mt-1 text-muted">
              {f.nextIncome
                ? untilNextIncome(f.nextIncome, f.incomeSourcesCount > 1)
                : untilNextMoney(profile?.persona, f.nextPayday ?? f.today, profile?.payday)}
            </p>
            <p className="mt-2 text-sm text-muted">
              Tienes <Money cents={f.available} className="font-semibold text-ink" /> en total
            </p>
          </>
        ) : f.hasAccounts && !(f.available === 0 && f.txCount === 0) ? (
          <>
            <p className="text-lg text-muted">Tienes</p>
            <Money
              cents={f.available}
              className={cx(
                'block text-5xl font-extrabold',
                f.available < 0 ? 'text-amber-600 dark:text-amber-400' : 'text-ink',
              )}
            />
          </>
        ) : (
          <>
            <p className="text-xl font-semibold text-ink">¿Cuánto dinero tienes?</p>
            <button
              type="button"
              onClick={() => openCheck(true)}
              className="mt-3 rounded-full bg-accent-600 px-5 py-3 text-lg font-semibold text-white"
            >
              Decirle a Fina
            </button>
          </>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <BigButton icon={Plus} label="Anotar un gasto" primary onClick={() => openCapture()} />
        <BigButton
          icon={ArrowDownLeft}
          label="Me entró dinero"
          onClick={() => openCapture('me pagaron ')}
        />
        <BigButton icon={CalendarClock} label="Lo que debo pagar" to="/pagos" />
        <BigButton icon={List} label="En qué gasté" to="/movimientos" />
      </div>

      {nextPay && (
        <Link
          to="/pagos"
          className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 text-lg"
        >
          <EmojiIcon emoji={nextPay.emoji} className="h-7 w-7 shrink-0 text-ink/70" />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-ink">{nextPay.title}</span>
            <span className="block text-base text-muted">
              {nextPay.daysUntil === 0
                ? 'Hoy'
                : nextPay.daysUntil === 1
                  ? 'Mañana'
                  : `En ${nextPay.daysUntil} días`}{' '}
              · <Money cents={nextPay.amountCents} />
            </span>
          </span>
          <ArrowRight className="h-5 w-5 text-muted" aria-hidden />
        </Link>
      )}

      {insights.map((i) => (
        <Link
          key={i.id}
          to={i.to ?? '#'}
          className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-lg dark:border-rose-900 dark:bg-rose-950/40"
        >
          <EmojiIcon emoji={i.emoji} className="h-7 w-7 shrink-0 text-ink/70" />
          <span className="min-w-0 flex-1 font-semibold text-ink">{i.title}</span>
          <ArrowRight className="h-5 w-5 text-muted" aria-hidden />
        </Link>
      ))}

      <button
        type="button"
        onClick={() => {
          void updateSettings({ simpleMode: false });
          toast('Listo, ves Inicio completo. Puedes volver al modo sencillo en Ajustes.');
        }}
        className="mx-auto block rounded-full px-4 py-2 text-muted underline-offset-4 hover:underline"
      >
        Ver Inicio completo
      </button>
    </div>
  );
}
