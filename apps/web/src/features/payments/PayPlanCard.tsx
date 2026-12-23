import { CalendarCheck } from 'lucide-react';
import { addDays, formatLongDate, interestIfMinimum } from '@fina/core';
import { useFinance } from '@/lib/finance';
import { useDocs } from '@/stores/data';
import { Card, CardTitle, Money, cx } from '@/components/ui';

/**
 * ¿Te alcanza para lo que tienes que pagar? Y para las tarjetas: el mejor día
 * para pagar (el último sin intereses), para que tu dinero se quede contigo lo
 * más posible sin pagar de más, y cuánto te cuesta pagar solo el mínimo.
 */
export function PayPlanCard() {
  const f = useFinance();
  const accounts = useDocs('accounts');
  const due = f.committed;
  if (due <= 0 && !f.statements.some((s) => s.remainingToPayCents > 0)) return null;
  const left = f.available - due;
  const savings = Math.max(0, f.work.savedCents);
  const cards = f.statements
    .filter((s) => s.remainingToPayCents > 0 && s.dueDate >= f.today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <Card className="space-y-3">
      <CardTitle>¿Te alcanza?</CardTitle>
      <p className="text-sm text-muted">
        {f.nextPayday ? (
          <>Antes de tu próximo ingreso ({formatLongDate(f.nextPayday)}) tienes que pagar </>
        ) : (
          <>En los próximos 30 días tienes que pagar </>
        )}
        <Money cents={due} className="font-semibold text-ink" /> y tienes{' '}
        <Money cents={Math.max(0, f.available)} className="font-semibold text-ink" /> para gastar.
      </p>
      <p
        className={cx(
          'rounded-xl p-2.5 text-sm',
          left >= 0
            ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100'
            : left + savings >= 0
              ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100'
              : 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-100',
        )}
      >
        {left >= 0 ? (
          <>
            Te alcanza y te quedan <Money cents={left} className="font-semibold" /> libres. Ojo:{' '}
            <b>ese dinero ya tiene dueño</b>; no lo cuentes para otras cosas aunque lo veas en tu
            cuenta.
          </>
        ) : left + savings >= 0 ? (
          <>
            Te faltan <Money cents={-left} className="font-semibold" /> en tus cuentas para gastar:
            pásalos de tu ahorro antes de la fecha.
          </>
        ) : (
          <>
            Te faltan <Money cents={-left} className="font-semibold" />. Prioriza lo que genera
            intereses o recargos (tarjetas y créditos) y frena gastos hasta tu próximo ingreso.
          </>
        )}
      </p>

      {cards.map((st) => {
        const acc = accounts.find((a) => a.id === st.accountId);
        const bestDay = st.daysUntilDue >= 2 ? addDays(st.dueDate, -1) : st.dueDate;
        const minCost = interestIfMinimum(
          Math.max(0, st.noInterestPaymentCents - st.minimumPaymentCents),
          acc?.credit?.annualRate ?? 0.6,
        );
        return (
          <div key={st.accountId} className="flex gap-3 rounded-2xl border border-line p-3">
            <CalendarCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" aria-hidden />
            <div className="text-sm">
              <p className="text-ink">
                <b>{acc?.name ?? 'Tu tarjeta'}</b>: paga{' '}
                <Money cents={st.remainingToPayCents} className="font-semibold" /> a más tardar el{' '}
                <b>{formatLongDate(bestDay)}</b>.
              </p>
              <p className="mt-0.5 text-muted">
                Pagar el total cerca de esa fecha (no después) es lo mejor: no pagas intereses y tu
                dinero se queda contigo{f.work.monthlyYieldCents > 0 ? ' ganando' : ''} hasta ese
                día.
                {minCost > 0 && (
                  <>
                    {' '}
                    Si pagas solo el mínimo (<Money cents={st.minimumPaymentCents} />
                    ), te cobrarían unos{' '}
                    <Money cents={minCost} className="font-semibold text-rose-600" /> de intereses.
                  </>
                )}
              </p>
            </div>
          </div>
        );
      })}
    </Card>
  );
}
