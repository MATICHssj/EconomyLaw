import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { Check, ChartPie, Pencil } from 'lucide-react';
import {
  daysBetween,
  paydaysPerMonth,
  splitIsCurrent,
  formatLongDate,
  formatMoney,
  formatShortDate,
  latestPaySplit,
  previewSplit,
  type PaySplit,
} from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import {
  Button,
  Card,
  CardTitle,
  Money,
  PageHeader,
  ProgressBar,
  Sheet,
  Tip,
  cx,
} from '@/components/ui';
import { useFinance, usePayday, useToday } from '@/lib/finance';
import { deletePaySplit, useEnvelopes, useIncomeToSplit, usePaySplitPlan } from '@/lib/paysplit';
import { useMonthlyIncome } from '@/lib/saving';
import { useDocs } from '@/stores/data';
import { PlanEditor, amountLabel } from './PlanEditor';
import { KIND_ICON, SplitSheet, useTargetText } from './SplitSheet';

const DISMISS_KEY = 'fina:split-done';
function readDismissed(): string | null {
  try {
    return localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

/**
 * Reparte tu quincena: divides cada pago en conceptos (ahorro, lo de tu mamá,
 * tus gastos, inversión, viajes y otros) y Fina hace los movimientos por ti.
 */
export default function PaySplitPage() {
  const plan = usePaySplitPlan();
  const splits = useDocs('paySplits');
  const f = useFinance();
  const today = useToday();
  const monthly = useMonthlyIncome();
  const targetText = useTargetText();
  const [params, setParams] = useSearchParams();
  const [dismissed] = useState(readDismissed);
  const toSplit = useIncomeToSplit(dismissed);
  const sorted = useMemo(
    () =>
      [...splits].sort(
        (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
      ),
    [splits],
  );
  const latest = latestPaySplit(splits);
  const envelopes = useEnvelopes(latest);
  const [editing, setEditing] = useState(false);
  const [detail, setDetail] = useState<PaySplit | null>(null);
  // Desde "Recibo de nómina": /reparto?monto=1450000&tx=...
  const fromLink = params.get('monto');
  const [sheet, setSheet] = useState<{
    incomeCents?: number;
    incomeTxId?: string;
    accountId?: string | null;
  } | null>(() =>
    fromLink
      ? { incomeCents: Number(fromLink) || 0, incomeTxId: params.get('tx') ?? undefined }
      : null,
  );
  const payday = usePayday();
  const example =
    toSplit?.amountMxnCents ??
    latest?.incomeCents ??
    (monthly ? Math.round(monthly / Math.max(1, payday ? paydaysPerMonth(payday) : 2)) : 1000000);
  const preview = previewSplit(plan, toSplit?.amountMxnCents ?? 0);
  const daysLeft = f.nextPayday ? Math.max(1, daysBetween(today, f.nextPayday)) : null;
  const latestIsCurrent = latest ? splitIsCurrent(latest.date, today, payday) : false;

  const openSheet = (s: NonNullable<typeof sheet>) => {
    if (!plan.length) {
      setEditing(true);
      return;
    }
    setSheet(s);
  };
  const closeSheet = () => {
    setSheet(null);
    if (fromLink) setParams({}, { replace: true });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Reparte tu quincena"
        subtitle="Divide cada pago en conceptos, como en sobres."
        back
      />

      {!plan.length && (
        <Card className="space-y-3">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
              <ChartPie className="h-6 w-6" aria-hidden />
            </span>
            <div>
              <CardTitle>Divide tu pago en conceptos</CardTitle>
              <p className="mt-1 text-sm text-muted">
                Lo que ahorras, lo de tu mamá, tus gastos de la quincena, la inversión, los viajes y
                otros que cambian cada vez (un abono a la tarjeta, la gasolina, el carro).
              </p>
            </div>
          </div>
          <ul className="space-y-1 rounded-2xl bg-surface-2 p-3 text-sm">
            <li className="flex justify-between">
              <span className="text-muted">Ahorro</span>
              <b className="text-ink">10 %</b>
            </li>
            <li className="flex justify-between">
              <span className="text-muted">Para mi mamá</span>
              <b className="text-ink">$1,500</b>
            </li>
            <li className="flex justify-between">
              <span className="text-muted">Inversión</span>
              <b className="text-ink">$1,000</b>
            </li>
            <li className="flex justify-between">
              <span className="text-muted">Gastos de la quincena</span>
              <b className="text-ink">Lo que sobre</b>
            </li>
          </ul>
          <Button block onClick={() => setEditing(true)}>
            Armar mi reparto
          </Button>
          <p className="text-xs text-muted">
            Lo armas una vez. Cada quincena solo tocas “Repartir”.
          </p>
        </Card>
      )}

      {plan.length > 0 && toSplit && (
        <Card className="space-y-3 border-accent-200 dark:border-accent-900">
          <CardTitle>
            Te cayeron <Money cents={toSplit.amountMxnCents} /> el {formatLongDate(toSplit.date)}
          </CardTitle>
          <ul className="space-y-1 text-sm">
            {preview.lines.slice(0, 5).map((l) => (
              <li key={l.item.id} className="flex justify-between gap-2">
                <span className="truncate text-muted">{l.item.name}</span>
                <Money cents={l.amountCents} className="font-semibold text-ink" />
              </li>
            ))}
          </ul>
          <Button
            block
            onClick={() =>
              openSheet({
                incomeCents: toSplit.amountMxnCents,
                incomeTxId: toSplit.id,
                accountId: toSplit.accountId,
              })
            }
          >
            Repartir
          </Button>
        </Card>
      )}

      {latest && latestIsCurrent && (
        <Card className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <CardTitle>Tu quincena del {formatShortDate(latest.date)}</CardTitle>
            <Money cents={latest.incomeCents} className="text-sm font-semibold text-muted" />
          </div>
          {envelopes.length > 0 && (
            <ul className="space-y-3">
              {envelopes.map((e) => {
                const pct = e.budgetCents ? (e.spentCents / e.budgetCents) * 100 : 0;
                return (
                  <li key={e.name}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="font-medium text-ink">{e.name}</span>
                      <span
                        className={cx(
                          'font-semibold',
                          e.leftCents < 0 ? 'text-rose-600' : 'text-ink',
                        )}
                      >
                        {e.leftCents < 0
                          ? `Te pasaste ${formatMoney(-e.leftCents)}`
                          : `Te quedan ${formatMoney(e.leftCents)}`}
                      </span>
                    </div>
                    <ProgressBar
                      className="mt-1.5"
                      value={pct}
                      status={pct > 100 ? 'over' : pct > 85 ? 'warn' : 'ok'}
                      label={`${e.name}: llevas ${formatMoney(e.spentCents)} de ${formatMoney(e.budgetCents)}`}
                    />
                    <p className="mt-1 text-xs text-muted">
                      Llevas {formatMoney(e.spentCents)} de {formatMoney(e.budgetCents)}
                      {daysLeft &&
                        e.leftCents > 0 &&
                        ` · ≈ ${formatMoney(Math.floor(e.leftCents / daysLeft / 100) * 100)} al día hasta tu pago`}
                    </p>
                    {e.sharedCents > 0 && (
                      <p className="text-xs text-muted">
                        Incluye {formatMoney(e.sharedCents)} de tu parte en gastos de los dos.
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <ul className="space-y-1.5 text-sm">
            {latest.lines
              .filter((l) => l.kind !== 'spend')
              .map((l, i) => (
                <li key={`${l.name}-${i}`} className="flex items-center gap-2">
                  <Check
                    className={cx('h-4 w-4 shrink-0', l.txId ? 'text-emerald-600' : 'text-muted')}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 truncate text-muted">
                    <span className="text-ink">{l.name}</span> · {targetText(l)}
                  </span>
                  <Money cents={l.amountCents} className="font-semibold text-ink" />
                </li>
              ))}
          </ul>
          <Button size="sm" variant="ghost" onClick={() => setDetail(latest)}>
            Ver o borrar este reparto
          </Button>
        </Card>
      )}

      {plan.length > 0 && !toSplit && (
        <Button
          block
          variant="secondary"
          onClick={() => openSheet({ incomeCents: latest?.incomeCents })}
        >
          Repartir un pago
        </Button>
      )}

      {plan.length > 0 && (
        <Card>
          <div className="mb-2 flex items-center justify-between gap-2">
            <CardTitle>Tu reparto</CardTitle>
            <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" aria-hidden /> Cambiar
            </Button>
          </div>
          <ul className="divide-y divide-line">
            {plan.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-2.5">
                <EmojiIcon emoji={KIND_ICON[i.kind]} className="h-5 w-5 shrink-0 text-muted" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-ink">{i.name}</p>
                  <p className="truncate text-xs text-muted">{targetText(i)}</p>
                </div>
                <span className="shrink-0 text-sm font-semibold text-ink">{amountLabel(i)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {sorted.length > (latestIsCurrent ? 1 : 0) && (
        <Card>
          <CardTitle>Repartos anteriores</CardTitle>
          <ul className="mt-1 divide-y divide-line">
            {sorted.slice(latestIsCurrent ? 1 : 0, 13).map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setDetail(s)}
                  className="flex w-full items-center justify-between gap-2 py-2.5 text-left"
                >
                  <span>
                    <span className="block font-medium text-ink">
                      {formatLongDate(s.date, true)}
                    </span>
                    <span className="block text-xs text-muted">
                      {s.lines.length} {s.lines.length === 1 ? 'concepto' : 'conceptos'}
                    </span>
                  </span>
                  <Money cents={s.incomeCents} className="font-semibold text-ink" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {plan.length > 0 && (
        <Tip>
          Si esta quincena cambia algo, ajústalo al repartir: cambia un monto, quita un concepto o
          agrega un “otro” (abono a la tarjeta, gasolina, el carro). Tu reparto de siempre no
          cambia.
        </Tip>
      )}

      <PlanEditor open={editing} onClose={() => setEditing(false)} exampleCents={example} />
      <SplitSheet
        open={!!sheet}
        onClose={closeSheet}
        incomeCents={sheet?.incomeCents}
        incomeTxId={sheet?.incomeTxId}
        accountId={sheet?.accountId}
      />
      <Sheet
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail ? `Reparto del ${formatLongDate(detail.date)}` : ''}
        footer={
          <Button
            block
            variant="danger"
            onClick={() => {
              if (detail) void deletePaySplit(detail.id);
              setDetail(null);
            }}
          >
            Borrar este reparto
          </Button>
        }
      >
        {detail && (
          <div className="space-y-3">
            <p className="text-sm text-muted">
              Repartiste <Money cents={detail.incomeCents} className="font-semibold text-ink" />. Si
              lo borras, también se borran los movimientos que hizo (lo apartado regresa a tu
              cuenta).
            </p>
            <ul className="divide-y divide-line">
              {detail.lines.map((l, i) => (
                <li key={`${l.name}-${i}`} className="flex items-center gap-3 py-2.5">
                  <EmojiIcon emoji={KIND_ICON[l.kind]} className="h-5 w-5 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{l.name}</p>
                    <p className="truncate text-xs text-muted">
                      {l.rest ? 'Lo que sobró' : targetText(l)}
                    </p>
                  </div>
                  <Money cents={l.amountCents} className="font-semibold text-ink" />
                </li>
              ))}
            </ul>
          </div>
        )}
      </Sheet>
    </div>
  );
}
