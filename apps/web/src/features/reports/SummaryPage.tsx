import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Download, FileSpreadsheet } from 'lucide-react';
import {
  addMonthsKey,
  buildReport,
  formatLongDate,
  formatMonthKey,
  monthEnd,
  monthKey,
  monthStart,
  payPeriodWords,
  quincenaOf,
  addQuincenas,
  todayISO,
  type ReportScope,
} from '@fina/core';
import { capitalize, useFinance, usePayday } from '@/lib/finance';
import { exportReportXlsx, exportTransactionsCsv } from '@/lib/exporter';
import { useData, useDocs } from '@/stores/data';
import { toast } from '@/stores/ui';
import { PrintButton } from '@/components/PrintButton';
import {
  Button,
  Card,
  CardTitle,
  Chip,
  Input,
  Money,
  PageHeader,
  ProgressBar,
  Segmented,
  Stat,
  cx,
} from '@/components/ui';

type Period = 'q' | 'lastq' | 'month' | 'last' | 'three' | 'year' | 'all' | 'custom';

const PERIODS: Array<{ value: Period; label: string }> = [
  { value: 'q', label: 'Esta quincena' },
  { value: 'lastq', label: 'Quincena pasada' },
  { value: 'month', label: 'Este mes' },
  { value: 'last', label: 'Mes pasado' },
  { value: 'three', label: 'Últimos 3 meses' },
  { value: 'year', label: 'Este año' },
  { value: 'all', label: 'Todo' },
  { value: 'custom', label: 'Elegir fechas' },
];

/**
 * Resumen de tus finanzas, fácil de leer: eliges el periodo y qué incluir
 * (lo que utilizaste, lo que te entró o todo) y lo bajas en Excel.
 */
export default function SummaryPage() {
  const txs = useDocs('transactions');
  const plans = useDocs('installmentPlans');
  const categories = useData((s) => s.data.categories);
  const f = useFinance();
  const today = todayISO();
  const payday = usePayday();
  const words = payPeriodWords(payday);
  const [params] = useSearchParams();
  const periodView = useData((s) => s.settings.periodView);
  const [period, setPeriod] = useState<Period>(() =>
    params.get('periodo') === 'mes-pasado' ? 'last' : periodView === 'quincena' ? 'q' : 'month',
  );
  const [scope, setScope] = useState<ReportScope>('all');
  const [customFrom, setCustomFrom] = useState(monthStart(monthKey(today)));
  const [customTo, setCustomTo] = useState(today);
  const [busy, setBusy] = useState(false);

  const { from, to } = useMemo(() => {
    const m = monthKey(today);
    const first = txs.reduce((min, t) => (t.date < min ? t.date : min), today);
    switch (period) {
      case 'q':
        return { from: quincenaOf(today, payday).from, to: today };
      case 'lastq': {
        const q = addQuincenas(quincenaOf(today, payday), -1, payday);
        return { from: q.from, to: q.to };
      }
      case 'last':
        return { from: monthStart(addMonthsKey(m, -1)), to: monthEnd(addMonthsKey(m, -1)) };
      case 'three':
        return { from: monthStart(addMonthsKey(m, -2)), to: today };
      case 'year':
        return { from: `${today.slice(0, 4)}-01-01`, to: today };
      case 'all':
        return { from: first, to: today };
      case 'custom':
        return customFrom <= customTo
          ? { from: customFrom, to: customTo }
          : { from: customTo, to: customFrom };
      default:
        return { from: monthStart(m), to: today };
    }
  }, [period, today, txs, customFrom, customTo, payday]);

  const r = useMemo(
    () => buildReport({ transactions: txs, plans, categories, from, to, scope }),
    [txs, plans, categories, from, to, scope],
  );
  const maxCat = r.spendingByCategory[0]?.cents ?? 1;
  const maxInc = r.incomeByCategory[0]?.cents ?? 1;

  async function download(kind: 'xlsx' | 'csv') {
    setBusy(true);
    try {
      if (kind === 'xlsx') await exportReportXlsx(r, f.balances);
      else await exportTransactionsCsv(r.transactions);
      toast('Listo, tu archivo está descargado.', 'success');
    } catch {
      toast('No pude crear el archivo. Intenta de nuevo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Resumen de tus finanzas"
        subtitle="Todo junto y fácil de leer. Descárgalo en Excel o imprímelo."
        back
        actions={<PrintButton />}
      />

      <Card className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Periodo">
          {PERIODS.map((p) => (
            <Chip key={p.value} active={period === p.value} onClick={() => setPeriod(p.value)}>
              {p.value === 'q'
                ? capitalize(words.now)
                : p.value === 'lastq'
                  ? capitalize(words.last.replace(/^(la|el) /, ''))
                  : p.label}
            </Chip>
          ))}
        </div>
        {period === 'custom' && (
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Desde"
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
            />
            <Input
              label="Hasta"
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
            />
          </div>
        )}
        <Segmented
          label="¿Qué incluir?"
          value={scope}
          onChange={setScope}
          options={[
            { value: 'all', label: 'Todo' },
            { value: 'expenses', label: 'Lo utilizado' },
            { value: 'income', label: 'Lo que recibí' },
          ]}
        />
        <p className="text-sm text-muted">
          Del {formatLongDate(r.from)} al {formatLongDate(r.to)} · {r.transactions.length}{' '}
          {r.transactions.length === 1 ? 'movimiento' : 'movimientos'}
        </p>
      </Card>

      <div className={cx('grid gap-2', scope === 'all' ? 'grid-cols-3' : 'grid-cols-2')}>
        {scope !== 'expenses' && <Stat label="Te entró" value={<Money cents={r.incomeCents} />} />}
        {scope !== 'income' && <Stat label="Utilizado" value={<Money cents={r.spentCents} />} />}
        {scope === 'all' && (
          <Stat
            label="Te quedó"
            value={
              <Money
                cents={r.balanceCents}
                signed
                className={r.balanceCents >= 0 ? 'text-income' : 'text-rose-600'}
              />
            }
            hint={r.savedPct !== null ? `${r.savedPct} % de lo que entró` : undefined}
          />
        )}
        {scope === 'expenses' && (
          <Stat label="Al día, en promedio" value={<Money cents={r.avgDailySpentCents} />} />
        )}
        {scope === 'income' && (
          <Stat
            label="Al mes, en promedio"
            value={<Money cents={Math.round(r.incomeCents / Math.max(1, r.byMonth.length))} />}
          />
        )}
      </div>

      <Card className="space-y-2" data-no-print>
        <CardTitle>Descargar</CardTitle>
        <p className="text-sm text-muted">
          El Excel trae varias hojas: <b className="text-ink">Resumen</b> (totales, en qué se te
          fue, de dónde te llegó, en qué se va más y lo más grande),{' '}
          <b className="text-ink">Por mes</b>, <b className="text-ink">Movimientos</b> y{' '}
          <b className="text-ink">Cuentas</b>.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button disabled={busy} onClick={() => void download('xlsx')}>
            <FileSpreadsheet className="h-4 w-4" /> Excel
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => void download('csv')}>
            <Download className="h-4 w-4" /> CSV
          </Button>
        </div>
      </Card>

      {scope !== 'income' && r.spendingByCategory.length > 0 && (
        <Card className="space-y-2">
          <CardTitle>En qué se te fue</CardTitle>
          <ul className="space-y-2">
            {r.spendingByCategory.slice(0, 10).map((l) => (
              <li key={l.id}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate text-ink">{l.name}</span>
                  <span className="shrink-0 text-muted">
                    <Money cents={l.cents} className="font-semibold text-ink" /> · {l.pct} %
                  </span>
                </div>
                <ProgressBar value={(l.cents / maxCat) * 100} className="mt-1" />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {scope !== 'expenses' && r.incomeByCategory.length > 0 && (
        <Card className="space-y-2">
          <CardTitle>De dónde te llegó</CardTitle>
          <ul className="space-y-2">
            {r.incomeByCategory.map((l) => (
              <li key={l.id}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="truncate text-ink">{l.name}</span>
                  <span className="shrink-0 text-muted">
                    <Money cents={l.cents} className="font-semibold text-ink" /> · {l.pct} %
                  </span>
                </div>
                <ProgressBar value={(l.cents / maxInc) * 100} status="ok" className="mt-1" />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {r.byMonth.length > 1 && (
        <Card className="space-y-2">
          <CardTitle>Mes por mes</CardTitle>
          <div className="overflow-x-auto" data-no-swipe>
            <table className="w-full text-right text-sm tabular-nums">
              <thead className="text-xs text-muted">
                <tr>
                  <th className="py-1 text-left font-medium">Mes</th>
                  {scope !== 'expenses' && <th className="font-medium">Entró</th>}
                  {scope !== 'income' && <th className="font-medium">Utilizado</th>}
                  {scope === 'all' && <th className="font-medium">Quedó</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {r.byMonth.map((m) => (
                  <tr key={m.month}>
                    <td className="py-1.5 text-left text-ink">{formatMonthKey(m.month)}</td>
                    {scope !== 'expenses' && (
                      <td>
                        <Money cents={m.incomeCents} />
                      </td>
                    )}
                    {scope !== 'income' && (
                      <td>
                        <Money cents={m.spentCents} />
                      </td>
                    )}
                    {scope === 'all' && (
                      <td className={m.balanceCents >= 0 ? 'text-income' : 'text-rose-600'}>
                        <Money cents={m.balanceCents} signed />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {scope !== 'income' && r.topMerchants.length > 0 && (
        <Card className="space-y-2">
          <CardTitle>En qué se va más</CardTitle>
          <ul className="divide-y divide-line text-sm">
            {r.topMerchants.slice(0, 5).map((l) => (
              <li key={l.id} className="flex justify-between gap-2 py-1.5">
                <span className="truncate text-ink">
                  {l.name}{' '}
                  <span className="text-muted">
                    · {l.count} {l.count === 1 ? 'vez' : 'veces'}
                  </span>
                </span>
                <Money cents={l.cents} className="shrink-0 font-semibold text-ink" />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
