import { Link } from 'react-router';
import { formatLongDate } from '@fina/core';
import { useFinance } from '@/lib/finance';
import { useDocs } from '@/stores/data';
import { Card, CardTitle, Money, ProgressBar, cx } from '@/components/ui';

const pct = (r: number) => `${Math.round(r * 1000) / 10} %`;

/**
 * "Pago con tarjeta y dejo mi dinero ganando": cuánto gana tu dinero, cuánto
 * debes en tarjetas (con MSI) y si te alcanza para pagar el total.
 */
export function MoneyAtWorkCard() {
  const f = useFinance();
  const accounts = useDocs('accounts');
  const w = f.work;
  if (w.status === 'none' && w.monthlyYieldCents <= 0) return null;
  const have = Math.max(0, w.liquidCents + w.savedCents);
  const covered = w.cardOwedCents ? Math.min(100, Math.round((have / w.cardOwedCents) * 100)) : 100;
  const nextName = accounts.find((a) => a.id === w.nextDue?.accountId)?.name ?? 'tu tarjeta';

  return (
    <Card className="space-y-3">
      <CardTitle>Tu dinero trabajando</CardTitle>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="text-xs text-muted">Gana rendimiento</p>
          <Money cents={w.yieldingCents} className="text-lg font-bold text-ink" />
          {w.monthlyYieldCents > 0 ? (
            <p className="text-xs text-income">
              ~<Money cents={w.monthlyYieldCents} /> al mes
            </p>
          ) : (
            <Link to="/cuentas" className="text-xs font-medium text-accent-700">
              ¿Tu cuenta paga intereses? Ponle el %
            </Link>
          )}
        </div>
        <div>
          <p className="text-xs text-muted">Debes en tarjetas (con MSI)</p>
          <Money cents={w.cardOwedCents} className="text-lg font-bold text-ink" />
          {w.nextDue && (
            <p className="text-xs text-muted">
              Pago de <Money cents={w.nextDue.amountCents} /> el {formatLongDate(w.nextDue.date)}
            </p>
          )}
        </div>
      </div>
      {w.cardOwedCents > 0 && (
        <ProgressBar
          value={covered}
          status={w.status === 'short' ? 'over' : w.status === 'move' ? 'warn' : 'ok'}
          label="Cuánto de lo que debes cubres con lo que tienes"
        />
      )}
      <p
        className={cx(
          'rounded-xl p-2.5 text-sm',
          w.status === 'covered' || w.status === 'none'
            ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100'
            : w.status === 'move'
              ? 'bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100'
              : 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-100',
        )}
      >
        {w.status === 'covered' && (
          <>
            Bien: con lo que tienes cubres todo lo que debes y te sobran{' '}
            <Money cents={w.coverageCents} className="font-semibold" />. Usar la tarjeta (o MSI)
            mientras tu dinero gana conviene <b>solo si pagas el total cada mes</b>.
          </>
        )}
        {w.status === 'move' && (
          <>
            Para el pago de {nextName} te faltan{' '}
            <Money cents={w.moveCents} className="font-semibold" /> en tus cuentas para gastar.
            Pásalos de tu ahorro antes del día de pago.
          </>
        )}
        {w.status === 'short' && (
          <>
            Debes <Money cents={-w.coverageCents} className="font-semibold" /> más de lo que tienes.
            Mientras no lo cubras, no compres más a crédito y paga primero la tarjeta con la tasa
            más alta.
          </>
        )}
        {w.status === 'none' && (
          <>
            Tu dinero ya gana rendimiento. Si usas tarjeta, aquí verás si te alcanza para pagarla.
          </>
        )}
      </p>
      {w.cardRate > 0 && w.best && w.best.rate > 0 && (
        <p className="text-xs text-muted">
          Ojo: si un mes no pagas el total, tu tarjeta cobra ~{pct(w.cardRate)} al año y tu dinero
          gana {pct(w.best.rate)} en {w.best.name}. Los intereses de la tarjeta se comen el
          rendimiento.
        </p>
      )}
    </Card>
  );
}
