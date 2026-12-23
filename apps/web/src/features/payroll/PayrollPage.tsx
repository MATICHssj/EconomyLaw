import { useMemo, useState } from 'react';
import { Upload } from 'lucide-react';
import {
  comparePayslips,
  formatShortDate,
  payslipLineHint,
  payslipYearSummary,
  previousPayslip,
  sortPayslips,
  type Payslip,
  type PayslipChange,
  type PayslipLine,
} from '@fina/core';
import { deleteDoc } from '@/lib/actions';
import { fixDepositAmount, importPayslips, readXmlFiles, type PayslipImport } from '@/lib/payroll';
import { useDocs } from '@/stores/data';
import { toast } from '@/stores/ui';
import {
  Button,
  Card,
  CardTitle,
  EmptyState,
  LinkButton,
  ListItem,
  Money,
  PageHeader,
  Segmented,
  Sheet,
  Stat,
  Tip,
  cx,
} from '@/components/ui';

/** "15 dic" o "15 dic 2025" si no es de este año. */
function day(iso: string) {
  const y = iso.slice(0, 4);
  return y === String(new Date().getFullYear())
    ? formatShortDate(iso)
    : `${formatShortDate(iso)} ${y}`;
}

/**
 * Recibo de nómina: sube el XML que te da tu empresa y Fina te explica
 * cuánto ganaste, qué te descontaron, qué cambió y cuánto llevas en el año.
 */
export default function PayrollPage() {
  const payslips = useDocs('payslips');
  const txs = useDocs('transactions');
  const splits = useDocs('paySplits');
  const sorted = useMemo(() => sortPayslips(payslips), [payslips]);
  const latest = sorted[0];
  const prev = latest ? previousPayslip(payslips, latest) : null;
  const changes = latest && prev ? comparePayslips(prev, latest) : [];
  const years = useMemo(
    () => [...new Set(sorted.map((p) => p.paidOn.slice(0, 4)))].slice(0, 3),
    [sorted],
  );
  const [year, setYear] = useState<string | null>(null);
  const shownYear =
    year && years.includes(year) ? year : (years[0] ?? String(new Date().getFullYear()));
  const summary = payslipYearSummary(payslips, Number(shownYear));
  const [open, setOpen] = useState<Payslip | null>(null);
  const [result, setResult] = useState<PayslipImport | null>(null);
  const [fixed, setFixed] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function onFiles(files: FileList) {
    setBusy(true);
    try {
      const r = await importPayslips(await readXmlFiles(files));
      setResult(r);
      setFixed([]);
      if (!r.added.length)
        toast(
          r.repeated
            ? 'Ese recibo ya lo tenías.'
            : 'Ese archivo no es un recibo de nómina. Busca el .xml que te da tu empresa.',
        );
    } catch {
      toast('No se pudo leer el archivo. Prueba con el .xml del recibo.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Recibo de nómina"
        subtitle="Entiende cuánto ganas y qué te descuentan."
        back
      />

      <label
        className={cx(
          'flex cursor-pointer items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-line bg-surface p-5 text-center hover:border-accent-400',
          busy && 'pointer-events-none opacity-60',
        )}
      >
        <Upload className="h-6 w-6 shrink-0 text-accent-500" aria-hidden />
        <span>
          <span className="block font-semibold text-ink">
            {busy ? 'Leyendo…' : 'Subir recibo de nómina (XML)'}
          </span>
          <span className="text-sm text-muted">Uno, varios o el ZIP del SAT.</span>
        </span>
        <input
          type="file"
          accept=".xml,.zip,text/xml,application/xml,application/zip"
          multiple
          aria-label="Elegir recibos de nómina"
          className="sr-only"
          onChange={(e) => {
            if (e.target.files?.length) void onFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </label>

      {result && result.added.length > 0 && (
        <Card className="space-y-2" aria-live="polite">
          <CardTitle>
            {result.added.length === 1
              ? 'Listo, guardamos tu recibo'
              : `Listo, guardamos ${result.added.length} recibos`}
          </CardTitle>
          <ul className="space-y-1 text-sm text-ink">
            {result.createdDeposits > 0 && (
              <li>
                {result.createdDeposits === 1
                  ? 'No estaba anotado el depósito: lo anotamos como ingreso.'
                  : `No estaban anotados ${result.createdDeposits} depósitos: los anotamos como ingreso.`}
              </li>
            )}
            {result.oldOnes > 0 && (
              <li>
                {result.oldOnes === 1 ? 'Un recibo viejo' : `${result.oldOnes} recibos viejos`} solo
                cuenta{result.oldOnes === 1 ? '' : 'n'} para tu resumen del año; no cambian tu
                saldo.
              </li>
            )}
            {result.repeated > 0 && (
              <li>
                {result.repeated === 1 ? 'Uno ya lo tenías.' : `${result.repeated} ya los tenías.`}
              </li>
            )}
            {result.notPayroll > 0 && (
              <li>
                {result.notPayroll === 1
                  ? 'Un archivo no era recibo de nómina'
                  : `${result.notPayroll} archivos no eran recibo de nómina`}
                ; si es una factura, súbela en SAT y deducibles.
              </li>
            )}
          </ul>
          {result.mismatched
            .filter((m) => !fixed.includes(m.tx.id))
            .map((m) => (
              <div key={m.tx.id} className="rounded-xl bg-surface-2 p-3 text-sm">
                <p className="text-ink">
                  El {day(m.tx.date)} anotaste <Money cents={m.tx.amountMxnCents} /> y tu recibo
                  dice <Money cents={m.payslip.netCents} />.
                </p>
                <Button
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    const t = txs.find((x) => x.id === m.tx.id);
                    if (t) void fixDepositAmount(t, m.payslip.netCents);
                    setFixed((f) => [...f, m.tx.id]);
                  }}
                >
                  Usar el monto del recibo
                </Button>
              </div>
            ))}
          <Button variant="ghost" block onClick={() => setResult(null)}>
            Entendido
          </Button>
        </Card>
      )}

      {!latest ? (
        <EmptyState
          emoji="🧾"
          title="Sube tu primer recibo"
          text="Te explicamos cada descuento, te avisamos si algo cambió y juntamos lo de todo el año."
        />
      ) : (
        <>
          <Card className="space-y-3">
            <div>
              <CardTitle>Tu último recibo</CardTitle>
              <p className="text-sm text-muted">
                {latest.employer} · pagado el {day(latest.paidOn)}
                {latest.periodStart && latest.periodEnd
                  ? ` (del ${day(latest.periodStart)} al ${day(latest.periodEnd)})`
                  : ''}
              </p>
            </div>
            <PayslipDetail p={latest} />
            {/* Del recibo a repartir: ahorro, lo de mamá, gastos, inversión… */}
            {!splits.some((x) => latest.txId && x.incomeTxId === latest.txId) && (
              <LinkButton
                to={`/reparto?monto=${latest.netCents}${latest.txId ? `&tx=${latest.txId}` : ''}`}
                variant="secondary"
                className="w-full"
              >
                Repartir este pago
              </LinkButton>
            )}
          </Card>

          {prev && <ChangesCard prev={prev} cur={latest} changes={changes} />}

          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Tu año</CardTitle>
              {years.length > 1 && (
                <Segmented
                  label="Año"
                  value={shownYear}
                  onChange={setYear}
                  options={years.map((y) => ({ value: y, label: y }))}
                />
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Stat
                label="Ganaste"
                value={<Money cents={summary.grossCents} />}
                hint="antes de descuentos"
              />
              <Stat
                label="Te llegó"
                value={<Money cents={summary.netCents} />}
                hint="a tu cuenta"
              />
              <Stat label="ISR" value={<Money cents={summary.isrCents} />} hint="impuesto" />
              <Stat label="IMSS" value={<Money cents={summary.imssCents} />} hint="seguro social" />
            </div>
            {summary.grossCents > 0 && (
              <p className="text-sm text-ink">
                De cada $100 que ganaste, <strong>${summary.taxPer100}</strong> se fueron en ISR e
                IMSS.
              </p>
            )}
            {(summary.aguinaldoCents > 0 || summary.ptuCents > 0) && (
              <p className="text-sm text-ink">
                {summary.aguinaldoCents > 0 && (
                  <>
                    Aguinaldo: <Money cents={summary.aguinaldoCents} />.{' '}
                  </>
                )}
                {summary.ptuCents > 0 && (
                  <>
                    Reparto de utilidades: <Money cents={summary.ptuCents} />.
                  </>
                )}
              </p>
            )}
            <p className="text-sm text-muted">
              {summary.count} {summary.count === 1 ? 'recibo' : 'recibos'}
              {summary.employers.length ? ` de ${summary.employers.join(', ')}` : ''}.
            </p>
          </Card>

          <Tip>
            ¿Tuviste gastos de doctor, dentista, lentes, colegiaturas o intereses de tu casa? Con
            factura y pagados con tarjeta o transferencia, en tu declaración anual (abril) podrías
            recuperar parte de tu ISR.
          </Tip>
          <LinkButton to="/sat" variant="secondary" className="w-full">
            Juntar mis facturas
          </LinkButton>

          <Card className="p-2">
            <CardTitle className="px-2 pt-2">Todos tus recibos</CardTitle>
            {sorted.map((p) => (
              <ListItem
                key={p.id}
                title={`Pagado el ${day(p.paidOn)}`}
                subtitle={p.employer}
                right={<Money cents={p.netCents} className="font-semibold" />}
                onClick={() => setOpen(p)}
              />
            ))}
          </Card>
        </>
      )}

      <details className="rounded-2xl border border-line bg-surface p-3">
        <summary className="cursor-pointer font-medium text-ink">¿Dónde encuentro el XML?</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink">
          <li>
            Tu empresa te lo manda por correo cada vez que te paga (archivo que termina en .xml).
          </li>
          <li>En el portal o la app de nómina de tu empresa.</li>
          <li>
            En el SAT: Factura electrónica → Consultar facturas recibidas (con tu RFC y contraseña).
            Ahí bajas los de todo el año en un ZIP.
          </li>
        </ul>
        <p className="mt-2 text-sm text-muted">
          Fina solo guarda montos, fechas y el nombre de tu empresa. No guarda tu RFC, CURP ni
          número de seguro social.
        </p>
      </details>

      <Sheet
        open={!!open}
        onClose={() => setOpen(null)}
        title={open ? `Recibo del ${day(open.paidOn)}` : 'Recibo'}
        focusFirstField={false}
        footer={
          open && (
            <Button
              variant="ghost"
              block
              onClick={() => {
                const p = open;
                setOpen(null);
                void deleteDoc('payslips', p.id, 'Recibo borrado (tu depósito se queda)');
              }}
            >
              Borrar recibo
            </Button>
          )
        }
      >
        {open && (
          <div className="space-y-3">
            <p className="text-sm text-muted">{open.employer}</p>
            <PayslipDetail p={open} />
          </div>
        )}
      </Sheet>
    </div>
  );
}

/** Te depositaron, la barra de a dónde se fue tu sueldo y cada renglón explicado. */
function PayslipDetail({ p }: { p: Payslip }) {
  const total = Math.max(1, p.grossCents + p.otherPaymentsCents);
  const parts = [
    { label: 'Te llegó', cents: p.netCents, cls: 'bg-accent-600' },
    { label: 'ISR', cents: p.isrCents, cls: 'bg-ink/50' },
    { label: 'IMSS', cents: p.imssCents, cls: 'bg-ink/30' },
    { label: 'Otros descuentos', cents: p.otherDeductionsCents, cls: 'bg-ink/15' },
  ].filter((x) => x.cents > 0);
  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm text-muted">Te depositaron</p>
        <p className="text-3xl font-bold text-ink">
          <Money cents={p.netCents} />
        </p>
        <p className="text-sm text-muted">
          de <Money cents={total} /> que ganaste
        </p>
      </div>
      <div className="flex h-3 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        {parts.map((x) => (
          <div key={x.label} className={x.cls} style={{ width: `${(x.cents / total) * 100}%` }} />
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        {parts.map((x) => (
          <li key={x.label} className="flex items-center gap-1.5">
            <span className={cx('h-2.5 w-2.5 rounded-full', x.cls)} aria-hidden />
            {x.label} {Math.round((x.cents / total) * 100)}%
          </li>
        ))}
      </ul>

      <Lines title="Lo que ganaste" kind="perception" lines={p.perceptions} sign="+" />
      {p.otherPayments.length > 0 && (
        <Lines title="Otros pagos" kind="other" lines={p.otherPayments} sign="+" />
      )}
      <Lines title="Lo que te descontaron" kind="deduction" lines={p.deductions} sign="−" />
    </div>
  );
}

function Lines({
  title,
  kind,
  lines,
  sign,
}: {
  title: string;
  kind: PayslipChange['kind'];
  lines: PayslipLine[];
  sign: '+' | '−';
}) {
  if (!lines.length) return null;
  return (
    <div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <ul className="divide-y divide-line">
        {lines.map((l, i) => {
          const hint = payslipLineHint(kind, l);
          return (
            <li key={`${l.code}-${i}`} className="py-2">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 text-ink">{l.label}</span>
                <span className="shrink-0 tabular-nums text-ink">
                  {sign}
                  <Money cents={l.cents} />
                </span>
              </div>
              {hint && <p className="text-sm text-muted">{hint}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** ¿Por qué cambió tu depósito respecto al recibo anterior? */
function ChangesCard({
  prev,
  cur,
  changes,
}: {
  prev: Payslip;
  cur: Payslip;
  changes: PayslipChange[];
}) {
  const diff = cur.netCents - prev.netCents;
  const text = (c: PayslipChange) => {
    const amount = <Money cents={Math.abs(c.diffCents)} />;
    if (c.kind === 'deduction') {
      if (c.isNew) return <>Nuevo descuento de {amount}</>;
      if (c.gone) return <>Ya no te descuentan {amount}</>;
      return c.diffCents > 0 ? (
        <>Te descontaron {amount} más</>
      ) : (
        <>Te descontaron {amount} menos</>
      );
    }
    if (c.isNew) return <>Nuevo: {amount} más</>;
    if (c.gone) return <>Esta vez no vino ({amount})</>;
    return c.diffCents > 0 ? <>Subió {amount}</> : <>Bajó {amount}</>;
  };
  return (
    <Card className="space-y-2">
      <CardTitle>¿Qué cambió?</CardTitle>
      <p className="text-sm text-ink">
        {Math.abs(diff) < 100 ? (
          <>Te depositaron lo mismo que el {day(prev.paidOn)}.</>
        ) : (
          <>
            Te depositaron <Money cents={Math.abs(diff)} /> {diff > 0 ? 'más' : 'menos'} que el{' '}
            {day(prev.paidOn)}.
          </>
        )}
      </p>
      {changes.length === 0 ? (
        <p className="text-sm text-muted">Todo vino igual que la vez pasada.</p>
      ) : (
        <ul className="divide-y divide-line">
          {changes.slice(0, 5).map((c) => (
            <li
              key={`${c.kind}-${c.label}`}
              className="flex items-baseline justify-between gap-3 py-2"
            >
              <span className="min-w-0 font-medium text-ink">{c.label}</span>
              <span className="shrink-0 text-sm text-muted">{text(c)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
