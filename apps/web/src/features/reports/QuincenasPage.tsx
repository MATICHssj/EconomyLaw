import { useMemo } from 'react';
import { quincenaSummaries } from '@fina/core';
import { useCategoryMap, useToday } from '@/lib/finance';
import { useData, useDocs } from '@/stores/data';
import { CatIcon } from '@/components/icons';
import {
  Card,
  CardTitle,
  ListItem,
  Money,
  PageHeader,
  ProgressBar,
  Segmented,
  Tip,
  cx,
} from '@/components/ui';

/**
 * Ver por quincena: lo que te entró y lo que gastaste en cada quincena
 * (del 1 al 15 y del 16 a fin de mes), como llega la nómina en México.
 */
export default function QuincenasPage() {
  const txs = useDocs('transactions');
  const plans = useDocs('installmentPlans');
  const view = useData((s) => s.settings.periodView);
  const updateSettings = useData((s) => s.updateSettings);
  const catMap = useCategoryMap();
  const today = useToday();
  const list = useMemo(() => {
    const all = quincenaSummaries(txs, plans, today, 6);
    // Sin las quincenas vacías del principio (antes de que empezaras a anotar).
    const first = all.findIndex((q) => q.incomeCents > 0 || q.spentCents > 0);
    return first > 0 && first < all.length - 1 ? all.slice(first) : all;
  }, [txs, plans, today]);
  const cur = list.at(-1)!;
  const prev = list.at(-2);
  const noIncomeYet = cur.incomeCents === 0;
  const left = cur.incomeCents - cur.spentCents;
  const max = Math.max(1, ...list.map((q) => Math.max(q.spentCents, q.incomeCents)));
  const top = Object.entries(cur.byCategory)
    .filter(([, c]) => c > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const daysLeft = Number(cur.to.slice(8)) - Number(today.slice(8));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Por quincena"
        subtitle="Lo que te entra y lo que gastas cada 15 días."
        back
      />

      <Card>
        <p className="text-sm text-muted">
          {cur.label} · {cur.short}
        </p>
        {noIncomeYet ? (
          <div className="mt-2 grid grid-cols-2 gap-2 text-center">
            <div>
              <p className="text-xs text-muted">Llevas gastado</p>
              <Money cents={cur.spentCents} className="block text-lg font-bold text-ink" />
            </div>
            <div>
              <p className="text-xs text-muted">La quincena pasada</p>
              <Money cents={prev?.spentCents ?? 0} className="block text-lg font-bold text-muted" />
            </div>
          </div>
        ) : (
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-xs text-muted">Te entró</p>
              <Money cents={cur.incomeCents} className="block font-bold text-income" />
            </div>
            <div>
              <p className="text-xs text-muted">Gastaste</p>
              <Money cents={cur.spentCents} className="block font-bold text-ink" />
            </div>
            <div>
              <p className="text-xs text-muted">{left >= 0 ? 'Te queda' : 'Te pasaste'}</p>
              <Money
                cents={Math.abs(left)}
                className={cx(
                  'block font-bold',
                  left >= 0 ? 'text-income' : 'text-amber-600 dark:text-amber-400',
                )}
              />
            </div>
          </div>
        )}
        {cur.incomeCents > 0 && (
          <ProgressBar
            className="mt-3"
            value={Math.round((cur.spentCents / cur.incomeCents) * 100)}
            status={
              cur.spentCents > cur.incomeCents
                ? 'over'
                : cur.spentCents > cur.incomeCents * 0.85
                  ? 'warn'
                  : 'accent'
            }
            label={`Gastaste el ${Math.round((cur.spentCents / cur.incomeCents) * 100)} % de lo que te entró`}
          />
        )}
        <p className="mt-2 text-sm text-muted">
          {daysLeft > 0
            ? `Faltan ${daysLeft} ${daysLeft === 1 ? 'día' : 'días'} para que termine esta quincena.`
            : 'Hoy termina esta quincena.'}
          {noIncomeYet
            ? ' Aún no te entra dinero en esta quincena.'
            : prev && (
                <>
                  {' '}
                  La pasada gastaste{' '}
                  <Money cents={prev.spentCents} className="font-semibold text-ink" />.
                </>
              )}
        </p>
      </Card>

      <Card>
        <CardTitle>Tus últimas quincenas</CardTitle>
        <ul className="space-y-3">
          {[...list].reverse().map((q) => (
            <li key={q.key}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className={cx('text-ink', q.key === cur.key && 'font-semibold')}>
                  {q.short}
                  {q.key === cur.key && ' (esta)'}
                </span>
                <span className="text-xs text-muted">
                  entró <Money cents={q.incomeCents} className="text-income" /> · gastaste{' '}
                  <Money cents={q.spentCents} className="text-ink" />
                </span>
              </div>
              <div className="space-y-1" aria-hidden>
                <div className="h-1.5 rounded-full bg-surface-2">
                  <div
                    className="h-1.5 rounded-full bg-emerald-500/70"
                    style={{ width: `${(q.incomeCents / max) * 100}%` }}
                  />
                </div>
                <div className="h-1.5 rounded-full bg-surface-2">
                  <div
                    className="h-1.5 rounded-full bg-accent-500"
                    style={{ width: `${(q.spentCents / max) * 100}%` }}
                  />
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex gap-4 text-xs text-muted">
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500/70" /> Te entró
          </span>
          <span className="flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-accent-500" /> Gastaste
          </span>
        </p>
      </Card>

      {top.length > 0 && (
        <Card className="p-2">
          <CardTitle className="px-2 pt-2">En qué se fue esta quincena</CardTitle>
          {top.map(([id, cents]) => {
            const c = catMap.get(id);
            return (
              <ListItem
                key={id}
                icon={<CatIcon category={c} />}
                title={c?.name ?? 'Otros'}
                to={`/movimientos?tipo=expense&cat=${id}&from=${cur.from}&to=${cur.to}`}
                right={<Money cents={cents} className="font-semibold text-ink" />}
              />
            );
          })}
        </Card>
      )}

      <Card className="space-y-2">
        <p className="font-medium text-ink">¿Cómo quieres ver tus números en Inicio?</p>
        <Segmented
          label="Ver números de Inicio"
          value={view}
          onChange={(v) => void updateSettings({ periodView: v })}
          options={[
            { value: 'month', label: 'Por mes' },
            { value: 'quincena', label: 'Por quincena' },
          ]}
        />
        <p className="text-sm text-muted">
          {view === 'quincena'
            ? 'En Inicio verás lo que te entró y gastaste en esta quincena.'
            : 'En Inicio verás lo del mes completo.'}
        </p>
      </Card>

      <Tip emoji="i:calendar">
        Si te pagan cada 15 días, piensa en quincenas: lo que te entra hoy tiene que alcanzar hasta
        el siguiente pago, no hasta fin de mes.
      </Tip>
    </div>
  );
}
