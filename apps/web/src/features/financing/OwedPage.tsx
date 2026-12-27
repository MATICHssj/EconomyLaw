import { useState } from 'react';
import { Link } from 'react-router';
import { Plus } from 'lucide-react';
import { formatLongDate, formatMonthKey, type OwedItem } from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import { useFinance } from '@/lib/finance';
import {
  Badge,
  Button,
  Card,
  CardTitle,
  EmptyState,
  Money,
  PageHeader,
  ProgressBar,
  cx,
} from '@/components/ui';
import { PotsLink } from '@/features/cardpots/PotSelect';
import { FinancingSheet } from './FinancingSheet';

const SECTIONS: Array<{
  kind: OwedItem['kind'];
  title: string;
  icon: string;
  to: string;
  hint: string;
}> = [
  {
    kind: 'msi',
    title: 'Lo que compraste a meses',
    icon: 'i:calendar',
    to: '/tarjetas',
    hint: 'Cada mes se suma a tu pago de la tarjeta.',
  },
  {
    kind: 'plazos',
    title: 'Compras a plazos',
    icon: 'i:car',
    to: '/plazos',
    hint: 'Auto, casa, crédito de tienda… con su pago fijo.',
  },
  {
    kind: 'card',
    title: 'En tus tarjetas (compras normales)',
    icon: 'i:card',
    to: '/tarjetas',
    hint: 'Págalas completas en su fecha para no generar intereses.',
  },
  {
    kind: 'person',
    title: 'A personas',
    icon: 'i:people',
    to: '/personas',
    hint: 'Préstamos de familia o amigos.',
  },
];

const monthYear = (iso?: string) => (iso ? formatMonthKey(iso.slice(0, 7)).toLowerCase() : '');

/**
 * Lo que debes, todo junto y fácil de ver: cada cosa que compraste a meses
 * (cuánto falta, cuánto al mes y cuándo terminas), lo de plazos, tarjetas y
 * personas, y cuánto te toca pagar cada mes de aquí en adelante.
 */
export default function OwedPage() {
  const f = useFinance();
  const d = f.debt;
  const [adding, setAdding] = useState(false);
  const maxMonth = Math.max(1, ...d.timeline.map((t) => t.cents));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Lo que debes"
        subtitle="Todo junto: lo que compraste a meses, a plazos, tus tarjetas y personas."
        back
        actions={
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Compra a meses
          </Button>
        }
      />

      {!d.items.length ? (
        <EmptyState
          emoji="i:check"
          title="No debes nada. ¡Bien!"
          text="Cuando compres algo a meses o a plazos, aquí verás cuánto falta, cuánto pagas al mes y cuándo terminas."
          action={<Button onClick={() => setAdding(true)}>Agregar algo que compré a meses</Button>}
        />
      ) : (
        <>
          <Card className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="min-w-0">
                <p className="text-sm text-muted">Debes en total</p>
                <Money cents={d.totalCents} className="block truncate text-2xl font-extrabold text-ink" />
              </div>
              <div className="min-w-0">
                <p className="text-sm text-muted">Pagas al mes</p>
                <Money cents={d.monthlyCents} className="block truncate text-2xl font-extrabold text-ink" />
              </div>
            </div>
            {d.freeMonth && (
              <p className="rounded-xl bg-emerald-50 p-2.5 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
                Si no compras nada más a meses, quedas libre de mensualidades en{' '}
                <b>{formatMonthKey(d.freeMonth).toLowerCase()}</b>.
              </p>
            )}
            {d.timeline.some((t) => t.cents > 0) && (
              <div>
                <p className="mb-1 text-xs text-muted">Lo que te toca pagar cada mes</p>
                <div className="flex h-20 items-end gap-1" aria-hidden>
                  {d.timeline.map((t, i) => (
                    <div
                      key={t.month}
                      className={cx(
                        'flex-1 rounded-t',
                        i === 0 ? 'bg-accent-500' : 'bg-accent-200 dark:bg-accent-900',
                      )}
                      style={{ height: `${Math.max(3, (t.cents / maxMonth) * 76)}px` }}
                      title={`${formatMonthKey(t.month)}: ${(t.cents / 100).toFixed(2)}`}
                    />
                  ))}
                </div>
                <div className="mt-1 flex gap-1 text-[0.6rem] text-muted">
                  {d.timeline.map((t) => (
                    <span key={t.month} className="flex-1 text-center">
                      {formatMonthKey(t.month, false).slice(0, 3)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {SECTIONS.map((sec) => {
            const list = d.items.filter((i) => i.kind === sec.kind);
            if (!list.length) return null;
            const total = list.reduce((s, i) => s + i.owedCents, 0);
            return (
              <Card key={sec.kind} className="space-y-2">
                <CardTitle
                  action={
                    <Link to={sec.to} className="text-sm font-semibold text-accent-700">
                      Ver
                    </Link>
                  }
                >
                  <span className="inline-flex items-center gap-2">
                    <EmojiIcon emoji={sec.icon} className="h-4 w-4 text-accent-600" />
                    {sec.title} · <Money cents={total} />
                  </span>
                </CardTitle>
                <p className="-mt-1 text-xs text-muted">{sec.hint}</p>
                {sec.kind === 'card' && <PotsLink>¿Quién debe qué?</PotsLink>}
                <ul className="divide-y divide-line">
                  {list.map((i) => (
                    <li key={i.id} className="space-y-1.5 py-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">
                            {i.name}{' '}
                            {i.annualRate === 0 && i.kind !== 'person' && (
                              <Badge tone="good">sin intereses</Badge>
                            )}
                          </p>
                          <p className="text-xs text-muted">
                            {[
                              i.where,
                              i.total ? `${i.paid} de ${i.total} pagos` : undefined,
                              i.endDate ? `terminas en ${monthYear(i.endDate)}` : undefined,
                              i.kind === 'person' && i.nextDate
                                ? `quedaste de pagar el ${formatLongDate(i.nextDate)}`
                                : undefined,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                        <div className="shrink-0 text-right">
                          <Money cents={i.owedCents} className="font-bold text-ink" />
                          {i.monthlyCents > 0 && (
                            <p className="text-xs text-muted">
                              <Money cents={i.monthlyCents} /> al mes
                            </p>
                          )}
                        </div>
                      </div>
                      {i.total ? (
                        <ProgressBar
                          value={((i.paid ?? 0) / i.total) * 100}
                          label={`Llevas ${i.paid} de ${i.total} pagos`}
                        />
                      ) : null}
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
        </>
      )}

      <FinancingSheet open={adding} onClose={() => setAdding(false)} initialItem="computer" />
    </div>
  );
}
