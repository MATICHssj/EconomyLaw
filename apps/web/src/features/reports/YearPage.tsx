import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import {
  formatMonthKey,
  formatShortDate,
  spendingAmount,
  yearReview,
  yearsWithData,
} from '@fina/core';
import {
  Card,
  CardTitle,
  EmptyState,
  Money,
  PageHeader,
  ProgressBar,
  Segmented,
} from '@/components/ui';
import { capitalize, useCategoryMap, useToday } from '@/lib/finance';
import { useDocs } from '@/stores/data';

const month = (key: string) => formatMonthKey(key, false);

/** Tu año: cuánto entró, cuánto se fue, en qué y qué mes pesó más. */
export default function YearPage() {
  const txs = useDocs('transactions');
  const plans = useDocs('installmentPlans');
  const cats = useCategoryMap();
  const today = useToday();
  const years = useMemo(() => yearsWithData(txs, today).slice(0, 4), [txs, today]);
  const [chosen, setChosen] = useState<number | null>(null);
  const year = chosen ?? years[0] ?? Number(today.slice(0, 4));
  const y = useMemo(() => yearReview(txs, plans, year, today), [txs, plans, year, today]);
  const max = Math.max(1, ...y.months.map((m) => Math.max(m.incomeCents, m.spentCents)));
  const current = String(year) === today.slice(0, 4);

  return (
    <div className="space-y-4">
      <PageHeader title="Tu año en números" back />
      {!years.length ? (
        <EmptyState
          emoji="i:chartColumn"
          title="Todavía no hay movimientos"
          text="Anota lo que pagas y lo que te entra, y aquí verás tu año completo."
        />
      ) : (
        <>
          {years.length > 1 && (
            <Segmented
              label="Año"
              value={String(year)}
              onChange={(v) => setChosen(Number(v))}
              options={[...years].reverse().map((v) => ({ value: String(v), label: String(v) }))}
            />
          )}
          <Card className="space-y-3">
            <div>
              <p className="text-sm text-muted">
                {y.savedCents >= 0 ? 'Te quedó' : 'Utilizaste de más'}
                {current && ' hasta hoy'}
              </p>
              <Money cents={Math.abs(y.savedCents)} className="text-3xl font-bold text-ink" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Box label="Te entró" cents={y.incomeCents} />
              <Box label="Utilizado" cents={y.spentCents} />
              <Box label="Gasto promedio al mes" cents={y.averageSpentCents} />
              {y.highest && (
                <Box
                  label={`Mes de más gasto: ${month(y.highest.key)}`}
                  cents={y.highest.spentCents}
                />
              )}
            </div>
            {y.spentChangeCents !== null && y.spentChangeCents !== 0 && (
              <p className="text-sm text-muted">
                Utilizaste{' '}
                <Money cents={Math.abs(y.spentChangeCents)} className="font-semibold text-ink" />{' '}
                {y.spentChangeCents > 0 ? 'más' : 'menos'} que en las mismas fechas de {year - 1}.
              </p>
            )}
          </Card>

          <Card>
            <CardTitle>Mes por mes</CardTitle>
            <ul className="space-y-3">
              {y.months
                .filter((m) => m.incomeCents || m.spentCents)
                .map((m) => {
                  const left = m.incomeCents - m.spentCents;
                  return (
                    <li key={m.key}>
                      <div className="flex justify-between gap-3 text-sm">
                        <span className="font-medium text-ink">{capitalize(month(m.key))}</span>
                        <span className="text-muted">
                          {left >= 0 ? 'quedó' : 'de más'}{' '}
                          <Money cents={Math.abs(left)} className="font-semibold text-ink" />
                        </span>
                      </div>
                      <div className="mt-1 space-y-1" aria-hidden>
                        <div
                          className="h-2 rounded-full bg-emerald-500"
                          style={{ width: `${(m.incomeCents / max) * 100}%` }}
                        />
                        <div
                          className="h-2 rounded-full bg-accent-600"
                          style={{ width: `${(m.spentCents / max) * 100}%` }}
                        />
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        Entró <Money cents={m.incomeCents} /> · Utilizado{' '}
                        <Money cents={m.spentCents} />
                      </p>
                    </li>
                  );
                })}
            </ul>
          </Card>

          {y.top.length > 0 && (
            <Card>
              <CardTitle>En qué se fue</CardTitle>
              <ul className="space-y-2.5">
                {y.top.map((c) => (
                  <li key={c.categoryId}>
                    <Link
                      to={`/movimientos?cat=${c.categoryId}&from=${year}-01-01&to=${year}-12-31`}
                      className="block"
                    >
                      <span className="flex justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate text-ink">
                          {cats.get(c.categoryId)?.name ?? 'Otros'}
                        </span>
                        <span className="text-muted">
                          <Money cents={c.cents} className="font-semibold text-ink" /> ·{' '}
                          {Math.round(c.share * 100)} %
                        </span>
                      </span>
                      <ProgressBar className="mt-1" value={c.share * 100} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {y.biggest.length > 0 && (
            <Card>
              <CardTitle>Tus compras más grandes</CardTitle>
              <ul className="divide-y divide-line">
                {y.biggest.map((t) => (
                  <li key={t.id} className="flex justify-between gap-3 py-2 text-sm">
                    <span className="min-w-0">
                      <span className="block truncate text-ink">{t.description}</span>
                      <span className="block text-xs text-muted">{formatShortDate(t.date)}</span>
                    </span>
                    <Money cents={spendingAmount(t)} className="font-semibold text-ink" />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function Box({ label, cents }: { label: string; cents: number }) {
  return (
    <div className="rounded-xl bg-surface-2 p-2.5">
      <p className="text-xs text-muted">{label}</p>
      <Money cents={cents} className="font-bold text-ink" />
    </div>
  );
}
