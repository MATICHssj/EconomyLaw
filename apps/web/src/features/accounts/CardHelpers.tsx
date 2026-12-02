import { Link } from 'react-router';
import { Sparkles } from 'lucide-react';
import { bestCardToday, formatLongDate, type Account } from '@fina/core';
import { AccountIcon } from '@/components/icons';
import { useFinance } from '@/lib/finance';
import { useDocs } from '@/stores/data';
import { Card, CardTitle, Money } from '@/components/ui';

/** "Beca o apoyo", "Nómina", "Vales"… según la tarjeta. */
export function cardKindLabel(a: Pick<Account, 'type' | 'institution' | 'name'>): string {
  const n = a.name.toLowerCase();
  if (a.type === 'voucher') return 'Vales';
  if (a.institution === 'bancodelbienestar' || /beca|bienestar|apoyo|pensi[oó]n/.test(n))
    return 'Beca, pensión o apoyo';
  if (/n[oó]mina/.test(n)) return 'Nómina';
  if (a.type === 'wallet') return 'Monedero';
  if (a.type === 'debit') return 'Débito';
  return 'Tarjeta';
}

/** ¿Con cuál tarjeta de crédito pago hoy? La que te da más días para pagar sin intereses. */
export function BestCardToday() {
  const f = useFinance();
  const accounts = useDocs('accounts');
  const choices = bestCardToday(accounts, f.balances, f.today);
  if (!choices.length) return null;
  const best = choices[0]!;
  return (
    <Card className="space-y-2">
      <CardTitle>
        <span className="inline-flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-accent-600" aria-hidden />
          {choices.length > 1 ? '¿Con cuál tarjeta pago hoy?' : 'Si compras hoy con tu tarjeta'}
        </span>
      </CardTitle>
      <p className="text-sm text-ink">
        {choices.length > 1 ? (
          <>
            Usa <b>{best.name}</b>: lo que compres hoy lo pagas hasta el{' '}
            <b>{formatLongDate(best.due)}</b> ({best.days} días sin intereses).
          </>
        ) : (
          <>
            Lo que compres hoy con <b>{best.name}</b> lo pagas hasta el{' '}
            <b>{formatLongDate(best.due)}</b> ({best.days} días sin intereses).
          </>
        )}
      </p>
      {choices.length > 1 && (
        <ul className="divide-y divide-line text-sm">
          {choices.map((c) => (
            <li key={c.accountId} className="flex items-center justify-between gap-2 py-1.5">
              <span className="truncate text-ink">{c.name}</span>
              <span className="shrink-0 text-muted">
                {c.days} días
                {c.availableCents !== null && (
                  <>
                    {' '}
                    · disponible <Money cents={c.availableCents} />
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted">
        Solo conviene si pagas el total en la fecha. Si la tarjeta está cerca de su límite, usa
        otra: pasar del 30 % del límite baja tu historial.
      </p>
    </Card>
  );
}

/** Tus otras tarjetas: débito, nómina, beca o apoyo, vales y monederos. */
export function OtherCards({ onAdd }: { onAdd: () => void }) {
  const f = useFinance();
  const accounts = useDocs('accounts');
  const list = accounts.filter(
    (a) => !a.archived && (a.type === 'debit' || a.type === 'voucher' || a.type === 'wallet'),
  );
  return (
    <Card className="space-y-2">
      <CardTitle
        action={
          <button type="button" className="text-sm font-semibold text-accent-700" onClick={onAdd}>
            + Agregar
          </button>
        }
      >
        Tus otras tarjetas
      </CardTitle>
      {list.length ? (
        <ul className="divide-y divide-line">
          {list.map((a) => (
            <li key={a.id}>
              <Link to={`/cuentas/${a.id}`} className="flex items-center gap-3 py-2">
                <AccountIcon account={a} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink">{a.name}</span>
                  <span className="block text-xs text-muted">
                    {cardKindLabel(a)}
                    {a.card?.last4 ? ` •${a.card.last4}` : ''}
                  </span>
                </span>
                <Money cents={f.balances[a.id] ?? 0} className="font-semibold text-ink" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">
          Agrega tu débito, nómina, tarjeta de beca (Bienestar) o de vales para ver todo junto.
        </p>
      )}
    </Card>
  );
}
