import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, X } from 'lucide-react';
import { splitIsCurrent, formatMoney, latestPaySplit, previewSplit } from '@fina/core';
import { Button, Card, CardTitle, Money, ProgressBar } from '@/components/ui';
import { useFeatures } from '@/lib/features';
import { usePayday, useToday } from '@/lib/finance';
import { useEnvelopes, useIncomeToSplit, usePaySplitPlan } from '@/lib/paysplit';
import { useDocs } from '@/stores/data';
import { IncomeSplitCard } from '@/features/home/HomeExtras';
import { SplitSheet } from './SplitSheet';

const DISMISS_KEY = 'fina:split-done';
function readDismissed(): string | null {
  try {
    return localStorage.getItem(DISMISS_KEY);
  } catch {
    return null;
  }
}

/**
 * En Inicio: si tienes tu reparto y te cayó un pago, "Repártelo como siempre".
 * Ya repartido, tus sobres de la quincena (cuánto te queda de gastos y gasolina).
 * Sin reparto, la tarjeta sencilla de siempre (pagos, ahorro y libre).
 */
export function PaySplitHomeCard() {
  const on = useFeatures();
  const plan = usePaySplitPlan();
  const splits = useDocs('paySplits');
  const today = useToday();
  const payday = usePayday();
  const [dismissed, setDismissed] = useState(readDismissed);
  const toSplit = useIncomeToSplit(dismissed);
  const [open, setOpen] = useState(false);
  const latest = latestPaySplit(splits);
  const envelopes = useEnvelopes(latest);

  if (!on('paySplit') || !plan.length) return <IncomeSplitCard />;

  if (toSplit) {
    const preview = previewSplit(plan, toSplit.amountMxnCents);
    const dismiss = () => {
      try {
        localStorage.setItem(DISMISS_KEY, toSplit.id);
      } catch {
        /* sin almacenamiento */
      }
      setDismissed(toSplit.id);
    };
    return (
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <CardTitle>
            Te cayeron <Money cents={toSplit.amountMxnCents} />: repártelo
          </CardTitle>
          <button type="button" aria-label="Ya lo repartí" className="text-muted" onClick={dismiss}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <ul className="space-y-1 text-sm">
          {preview.lines.slice(0, 4).map((l) => (
            <li key={l.item.id} className="flex justify-between gap-2">
              <span className="truncate text-muted">{l.item.name}</span>
              <Money cents={l.amountCents} className="font-semibold text-ink" />
            </li>
          ))}
          {preview.lines.length > 4 && (
            <li className="text-xs text-muted">y {preview.lines.length - 4} más</li>
          )}
        </ul>
        <div className="flex gap-2">
          <Button size="sm" onClick={() => setOpen(true)}>
            Repartir
          </Button>
          <Button size="sm" variant="ghost" onClick={dismiss}>
            Ya lo repartí
          </Button>
        </div>
        <SplitSheet
          open={open}
          onClose={() => setOpen(false)}
          incomeCents={toSplit.amountMxnCents}
          incomeTxId={toSplit.id}
          accountId={toSplit.accountId}
        />
      </Card>
    );
  }

  if (!latest || !splitIsCurrent(latest.date, today, payday) || !envelopes.length) return null;
  return (
    <Link to="/reparto" className="block">
      <Card className="space-y-2.5 transition hover:border-accent-300">
        <div className="flex items-center justify-between gap-2">
          <CardTitle>Tus sobres de este pago</CardTitle>
          <ArrowRight className="h-4 w-4 text-muted" aria-hidden />
        </div>
        {envelopes.slice(0, 3).map((e) => {
          const pct = e.budgetCents ? (e.spentCents / e.budgetCents) * 100 : 0;
          return (
            <div key={e.name}>
              <div className="flex justify-between gap-2 text-sm">
                <span className="truncate text-muted">{e.name}</span>
                <span
                  className={
                    e.leftCents < 0 ? 'font-semibold text-rose-600' : 'font-semibold text-ink'
                  }
                >
                  {e.leftCents < 0
                    ? `te pasaste ${formatMoney(-e.leftCents)}`
                    : `te quedan ${formatMoney(e.leftCents)}`}
                </span>
              </div>
              <ProgressBar
                className="mt-1"
                value={pct}
                status={pct > 100 ? 'over' : pct > 85 ? 'warn' : 'ok'}
              />
            </div>
          );
        })}
      </Card>
    </Link>
  );
}
