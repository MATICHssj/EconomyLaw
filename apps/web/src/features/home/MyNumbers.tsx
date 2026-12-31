import { useMemo } from 'react';
import { Link } from 'react-router';
import { addDays, isMetric, METRICS, netWorth, summarizePeriod, type MetricId } from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import { Money } from '@/components/ui';
import { useCardPots } from '@/lib/cardpots';
import { DESTINATIONS, useLabels } from '@/lib/destinations';
import { useFeatures } from '@/lib/features';
import { useMoneyDocs, type useFinance } from '@/lib/finance';
import { useData, useDocs } from '@/stores/data';

const LINKS: Record<MetricId, string> = {
  available: '/bancos',
  perDay: '/pagos',
  spentToday: '/movimientos',
  spentWeek: '/movimientos',
  spentMonth: '/reportes',
  earnedMonth: '/ingresos',
  cards: '/tarjetas',
  othersOwe: '/tarjetas/quien-debe',
  dueSoon: '/pagos',
  invested: '/inversiones',
  saved: '/metas',
  netWorth: '/patrimonio',
};

/** Los números que elegiste ver siempre en Inicio. */
export function MyNumbers({ f }: { f: ReturnType<typeof useFinance> }) {
  const chosen = useData((s) => s.settings.metrics).filter(isMetric);
  if (!chosen.length) return null;
  return <Numbers f={f} chosen={chosen} />;
}

function Numbers({ f, chosen }: { f: ReturnType<typeof useFinance>; chosen: MetricId[] }) {
  const { accounts, transactions } = useMoneyDocs();
  const plans = useDocs('installmentPlans');
  const { investments, goals, debts, loans, splits } = useData((s) => s.data);
  const pots = useCardPots();
  const named = useLabels();
  const values = useMemo((): Record<MetricId, number> => {
    const spent = (from: string) => summarizePeriod(transactions, plans, from, f.today).spentCents;
    const active = investments.filter((i) => !i.archived);
    return {
      available: f.available,
      perDay: f.safe.perDayCents,
      spentToday: spent(f.today),
      spentWeek: spent(addDays(f.today, -6)),
      spentMonth: f.spentToDate,
      earnedMonth: f.monthSummary.incomeCents,
      cards: f.owed,
      othersOwe: pots.othersCents,
      dueSoon: f.upcoming
        .filter((u) => u.direction === 'out')
        .reduce((s, u) => s + (u.amountCents ?? 0), 0),
      invested: active.reduce((s, i) => s + i.currentValueCents, 0),
      saved: goals.filter((g) => !g.archived).reduce((s, g) => s + g.savedCents, 0),
      netWorth: netWorth({
        accounts,
        balances: f.balances,
        investments: active,
        debts,
        loans,
        splits,
      }).netWorthCents,
    };
  }, [f, accounts, transactions, plans, investments, goals, debts, loans, splits, pots]);
  return (
    <section aria-label="Tus números" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {chosen.map((id) => (
        <Link
          key={id}
          to={LINKS[id]}
          className="rounded-2xl border border-line bg-surface p-3 transition hover:border-accent-300"
        >
          <span className="block text-xs font-medium text-muted">
            {named(`metric:${id}`, METRICS[id])}
          </span>
          <Money cents={values[id]} className="text-lg font-bold text-ink" />
        </Link>
      ))}
    </section>
  );
}

/** Tus atajos: las pantallas que elegiste, a un toque. */
export function MyShortcuts() {
  const chosen = useData((s) => s.settings.shortcuts);
  const on = useFeatures();
  const named = useLabels();
  const tiles = chosen.flatMap((to) => {
    const t = DESTINATIONS.find((x) => x.to === to);
    return t && (!t.feature || on(t.feature)) ? [t] : [];
  });
  if (!tiles.length) return null;
  return (
    <nav aria-label="Tus atajos" className="grid grid-cols-4 gap-2">
      {tiles.map((t) => (
        <Link
          key={t.to}
          to={t.to}
          className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface px-1 py-3 text-center transition hover:border-accent-300"
        >
          <EmojiIcon emoji={t.emoji} className="h-5 w-5 text-accent-700 dark:text-accent-200" />
          <span className="line-clamp-2 text-[0.7rem] leading-tight font-medium text-ink">
            {named(t.to, t.label)}
          </span>
        </Link>
      ))}
    </nav>
  );
}
