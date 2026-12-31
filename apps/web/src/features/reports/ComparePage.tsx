import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { addMonthsKey, compareMonths, formatMonthKey, monthEnd } from '@fina/core';
import { Card, CardTitle, EmptyState, Money, PageHeader, Select, cx } from '@/components/ui';
import { PrintButton } from '@/components/PrintButton';
import { CatIcon } from '@/components/icons';
import { capitalize, useCategoryMap, useToday } from '@/lib/finance';
import { useDocs } from '@/stores/data';

const label = (key: string) => capitalize(formatMonthKey(key));

/** Dos meses lado a lado: qué subió, qué bajó y por cuánto. */
export default function ComparePage() {
  const txs = useDocs('transactions');
  const plans = useDocs('installmentPlans');
  const cats = useCategoryMap();
  const today = useToday();
  const now = today.slice(0, 7);
  const [a, setA] = useState(() => addMonthsKey(now, -1));
  const [b, setB] = useState(now);
  const d = useMemo(() => compareMonths(txs, plans, a, b, today), [txs, plans, a, b, today]);
  const options = Array.from({ length: 24 }, (_, i) => {
    const key = addMonthsKey(now, -i);
    return { value: key, label: label(key) };
  });
  const day = d.untilDay ? String(d.untilDay).padStart(2, '0') : null;
  const link = (id: string, m: string) => {
    const end = monthEnd(m);
    return `/movimientos?cat=${id}&from=${m}-01&to=${day && `${m}-${day}` < end ? `${m}-${day}` : end}`;
  };
  const moved = d.rows.filter((r) => r.diff !== 0);
  const total = d.b.spentCents - d.a.spentCents;

  const change = (diff: number, goodUp = false) => (
    <span
      className={cx(
        'inline-flex items-center justify-end gap-1 font-semibold',
        diff === 0 ? 'text-muted' : diff > 0 === goodUp ? 'text-income' : 'text-rose-600',
      )}
    >
      {diff > 0 && <ArrowUp className="h-3.5 w-3.5" aria-label="Subió" />}
      {diff < 0 && <ArrowDown className="h-3.5 w-3.5" aria-label="Bajó" />}
      <Money cents={Math.abs(diff)} />
    </span>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Comparar meses"
        subtitle="Qué subió, qué bajó y por cuánto."
        back
        actions={<PrintButton />}
      />
      <div className="grid grid-cols-2 gap-3">
        <Select
          label="Este mes"
          value={a}
          onChange={(e) => setA(e.target.value)}
          options={options}
        />
        <Select
          label="contra este"
          value={b}
          onChange={(e) => setB(e.target.value)}
          options={options}
        />
      </div>
      {!d.rows.length && !d.a.incomeCents && !d.b.incomeCents ? (
        <EmptyState
          emoji="i:chartColumn"
          title="Sin movimientos en esos meses"
          text="Elige otros dos meses para compararlos."
        />
      ) : (
        <>
          <Card className="space-y-1">
            <p className="text-lg font-bold text-ink" data-testid="compare-summary">
              {total === 0 ? (
                'Utilizaste lo mismo en los dos'
              ) : (
                <>
                  En {formatMonthKey(b, false).toLowerCase()} utilizaste{' '}
                  <Money cents={Math.abs(total)} /> {total > 0 ? 'más' : 'menos'}
                </>
              )}
            </p>
            {moved[0] && (
              <p className="text-sm text-muted">
                Lo que más cambió: {cats.get(moved[0].categoryId)?.name ?? 'Otros'}.
              </p>
            )}
            {d.untilDay && d.untilDay < 28 && (
              <p className="text-sm text-muted">
                El mes va en curso: comparo los dos hasta el día {d.untilDay}.
              </p>
            )}
          </Card>
          <Card className="overflow-x-auto">
            <CardTitle>Lado a lado</CardTitle>
            <table className="w-full text-right text-sm tabular-nums">
              <caption className="sr-only">
                {label(a)} contra {label(b)}
              </caption>
              <thead className="text-muted">
                <tr>
                  <th scope="col" className="py-2 text-left font-medium">
                    Categoría
                  </th>
                  <th scope="col" className="px-2 font-medium">
                    {capitalize(formatMonthKey(a, false))}
                  </th>
                  <th scope="col" className="px-2 font-medium">
                    {capitalize(formatMonthKey(b, false))}
                  </th>
                  <th scope="col" className="hidden font-medium sm:table-cell">
                    Cambio
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line text-ink">
                <tr className="font-semibold">
                  <th scope="row" className="py-2 text-left">
                    Te entró
                    <span className="block sm:hidden">
                      {change(d.b.incomeCents - d.a.incomeCents, true)}
                    </span>
                  </th>
                  <td className="px-2">
                    <Money cents={d.a.incomeCents} />
                  </td>
                  <td className="px-2">
                    <Money cents={d.b.incomeCents} />
                  </td>
                  <td className="hidden sm:table-cell">
                    {change(d.b.incomeCents - d.a.incomeCents, true)}
                  </td>
                </tr>
                {d.rows.map((r) => {
                  const c = cats.get(r.categoryId);
                  return (
                    <tr key={r.categoryId}>
                      <th scope="row" className="py-1.5 text-left font-medium">
                        <span className="flex items-center gap-2">
                          <CatIcon category={c} size="sm" />
                          <span>
                            {c?.name ?? 'Otros'}
                            <span className="block sm:hidden">{change(r.diff)}</span>
                          </span>
                        </span>
                      </th>
                      <td className="px-2">
                        <Link to={link(r.categoryId, a)} className="hover:underline">
                          <Money cents={r.a} />
                        </Link>
                      </td>
                      <td className="px-2">
                        <Link to={link(r.categoryId, b)} className="hover:underline">
                          <Money cents={r.b} />
                        </Link>
                      </td>
                      <td className="hidden sm:table-cell">{change(r.diff)}</td>
                    </tr>
                  );
                })}
                <tr className="font-semibold">
                  <th scope="row" className="py-2 text-left">
                    Utilizado
                    <span className="block sm:hidden">{change(total)}</span>
                  </th>
                  <td className="px-2">
                    <Money cents={d.a.spentCents} />
                  </td>
                  <td className="px-2">
                    <Money cents={d.b.spentCents} />
                  </td>
                  <td className="hidden sm:table-cell">{change(total)}</td>
                </tr>
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
