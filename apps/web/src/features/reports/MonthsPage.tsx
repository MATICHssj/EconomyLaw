import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Download } from 'lucide-react';
import { formatMonthKey, monthEnd, monthGrid, yearsWithData } from '@fina/core';
import { Card, EmptyState, IconButton, Money, PageHeader, Segmented, cx } from '@/components/ui';
import { capitalize, useCategoryMap, useToday } from '@/lib/finance';
import { useDocs } from '@/stores/data';
import { exportMonthGridXlsx } from '@/lib/exporter';

const cell = 'px-3 py-2 text-right whitespace-nowrap';
const first = 'sticky left-0 z-10 bg-surface px-3 py-2 text-left font-medium whitespace-nowrap';

/** Tu año como hoja de cálculo: un renglón por categoría y una columna por mes. */
export default function MonthsPage() {
  const txs = useDocs('transactions');
  const plans = useDocs('installmentPlans');
  const cats = useCategoryMap();
  const today = useToday();
  const years = useMemo(() => yearsWithData(txs, today).slice(0, 4), [txs, today]);
  const [chosen, setChosen] = useState<number | null>(null);
  const year = chosen ?? years[0] ?? Number(today.slice(0, 4));
  const g = useMemo(() => monthGrid(txs, plans, year, today), [txs, plans, year, today]);
  const thisMonth = today.slice(0, 7);
  const name = (id: string) => cats.get(id)?.name ?? 'Otros';
  const short = (key: string) => capitalize(formatMonthKey(key, false).slice(0, 3));

  const totalRow = (label: string, cents: number[], total: number, className?: string) => (
    <tr className={cx('border-t border-line font-semibold text-ink', className)}>
      <th scope="row" className={cx(first, 'font-semibold')}>
        {label}
      </th>
      {cents.map((v, i) => (
        <td key={g.months[i]} className={cx(cell, v < 0 && 'text-rose-600')}>
          {v !== 0 && <Money cents={v} />}
        </td>
      ))}
      <td className={cx(cell, total < 0 && 'text-rose-600')}>
        <Money cents={total} />
      </td>
    </tr>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Mes a mes"
        subtitle="Tu año en una tabla. Toca un monto para ver de dónde sale."
        back
        actions={
          years.length > 0 && (
            <IconButton label="Bajar a Excel" onClick={() => void exportMonthGridXlsx(g, name)}>
              <Download className="h-5 w-5" />
            </IconButton>
          )
        }
      />
      {!years.length ? (
        <EmptyState
          emoji="i:chartColumn"
          title="Todavía no hay movimientos"
          text="Anota lo que pagas y lo que te entra, y aquí verás cada mes lado a lado."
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
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-sm tabular-nums">
              <caption className="sr-only">Ingresos y gastos de {year} por mes</caption>
              <thead>
                <tr className="text-muted">
                  <th scope="col" className={first}>
                    Categoría
                  </th>
                  {g.months.map((m) => (
                    <th
                      key={m}
                      scope="col"
                      className={cx(cell, 'font-medium', m === thisMonth && 'text-accent-600')}
                    >
                      {short(m)}
                    </th>
                  ))}
                  <th scope="col" className={cx(cell, 'font-medium')}>
                    Total
                  </th>
                </tr>
              </thead>
              <tbody>
                {totalRow('Te entró', g.incomeCents, g.totals.incomeCents, 'text-income')}
                {g.rows.map((r) => (
                  <tr key={r.categoryId} className="border-t border-line text-ink">
                    <th scope="row" className={first}>
                      {name(r.categoryId)}
                    </th>
                    {r.cents.map((v, i) => {
                      const m = g.months[i]!;
                      return (
                        <td key={m} className={cell}>
                          {v !== 0 && (
                            <Link
                              to={`/movimientos?cat=${r.categoryId}&from=${m}-01&to=${monthEnd(m)}`}
                              className="rounded hover:text-accent-600 hover:underline"
                              aria-label={`Ver ${name(r.categoryId)} de ${formatMonthKey(m, false)}`}
                            >
                              <Money cents={v} />
                            </Link>
                          )}
                        </td>
                      );
                    })}
                    <td className={cx(cell, 'font-semibold')}>
                      <Money cents={r.totalCents} />
                    </td>
                  </tr>
                ))}
                {totalRow('Utilizado', g.spentCents, g.totals.spentCents)}
                {totalRow('Te quedó', g.leftCents, g.totals.leftCents)}
              </tbody>
            </table>
          </Card>
          <p className="text-xs text-muted">
            Las compras a meses se reparten en sus mensualidades; en Movimientos salen completas, el
            día que compraste.
          </p>
        </>
      )}
    </div>
  );
}
