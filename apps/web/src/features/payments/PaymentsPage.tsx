import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { config } from '@/config';
import { BellRing, CreditCard, Plus, TriangleAlert } from 'lucide-react';
import { formatLongDate, formatMonthKey, type Recurring, type UpcomingItem } from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import { useFinance } from '@/lib/finance';
import {
  Button,
  Card,
  CardTitle,
  EmptyState,
  Money,
  PageHeader,
  Stat,
  Tip,
  cx,
} from '@/components/ui';
import { PayPlanCard } from './PayPlanCard';
import { ReminderSheet, blankReminder, usePayActions } from './PayActions';

function when(u: UpcomingItem): string {
  if (u.daysUntil < 0) return `Venció hace ${-u.daysUntil} ${u.daysUntil === -1 ? 'día' : 'días'}`;
  if (u.daysUntil === 0) return 'Hoy';
  if (u.daysUntil === 1) return 'Mañana';
  return `En ${u.daysUntil} días · ${formatLongDate(u.date)}`;
}

export default function PaymentsPage() {
  const f = useFinance();
  const [reminder, setReminder] = useState<Recurring | null>(null);
  const { action, sheets } = usePayActions();

  const out = useMemo(() => f.upcoming.filter((u) => u.direction === 'out'), [f.upcoming]);
  const overdue = f.overdue.filter((u) => u.direction === 'out');
  const week = out.filter((u) => u.daysUntil <= 7);
  const later = out.filter((u) => u.daysUntil > 7);
  // Los MSI van dentro del pago de la tarjeta: no se suman dos veces.
  const sum = (list: UpcomingItem[]) =>
    list.filter((u) => u.type !== 'installment').reduce((s, u) => s + u.amountCents, 0);

  const row = (u: UpcomingItem) => (
    <li key={u.id} className="flex items-center gap-3 py-2.5">
      <span
        className={cx(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
          u.daysUntil < 0
            ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40'
            : 'bg-surface-2 text-ink/70',
        )}
      >
        <EmojiIcon emoji={u.emoji} className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium text-ink">{u.title}</p>
        <p className={cx('text-sm', u.daysUntil < 0 ? 'text-rose-600' : 'text-muted')}>
          {when(u)}
          {u.type === 'installment' && ' · va en tu tarjeta'}
          {u.payMethod === 'auto' && ' · se cobra solo'}
          {u.payMethod === 'informal' && ` · en efectivo${u.payee ? ` a ${u.payee}` : ''}`}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1">
        <span className="font-semibold text-ink">
          {u.estimated && u.amountCents > 0 && <span title="Aproximado: cambia cada vez">~</span>}
          {u.amountCents > 0 ? <Money cents={u.amountCents} /> : 'Sin monto'}
        </span>
        {u.estimated && u.amountCents > 0 && (
          <span className="text-[0.7rem] text-muted">aprox.</span>
        )}
        {action(u)}
      </div>
    </li>
  );

  const empty = !overdue.length && !out.length;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Pagos pendientes"
        subtitle="Qué pagar, cuánto y cuándo. Te aviso antes."
        back
        actions={
          <Button size="sm" onClick={() => setReminder(blankReminder())}>
            <Plus className="h-4 w-4" /> Recordatorio
          </Button>
        }
      />

      {f.expiringCards.map((c) => (
        <Card
          key={c.accountId}
          className="flex items-start gap-3 border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/30"
        >
          <CreditCard className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p className="text-sm text-ink">
            {c.daysLeft < 0 ? 'Venció' : 'Vence pronto'} tu tarjeta <b>{c.name}</b>
            {c.last4 && ` •${c.last4}`} ({formatMonthKey(c.expiry)}). Pide la nueva a tu banco y
            actualiza tus domiciliaciones.
          </p>
        </Card>
      ))}

      {!empty && (
        <div className="grid grid-cols-2 gap-3">
          <Card>
            <Stat label="Próximos 7 días" value={<Money cents={sum([...overdue, ...week])} />} />
          </Card>
          <Card>
            <Stat label="Próximos 30 días" value={<Money cents={sum([...overdue, ...out])} />} />
          </Card>
        </div>
      )}

      <PayPlanCard />

      {/* Si no debes nada, no hace falta el atajo (también está en Más). */}
      {f.debt.totalCents > 0 && (
        <Link
          to="/debes"
          className="flex items-center justify-between rounded-2xl border border-line bg-surface p-3 text-sm hover:border-accent-300"
        >
          <span>
            <b className="text-ink">Lo que debes</b>{' '}
            <span className="text-muted">· lo que compraste a meses, a plazos y en tarjetas</span>
          </span>
          <span className="font-semibold text-accent-700">
            <Money cents={f.debt.totalCents} />
          </span>
        </Link>
      )}

      {overdue.length > 0 && (
        <Card className="border-rose-200 dark:border-rose-900">
          <CardTitle>
            <span className="inline-flex items-center gap-2 text-rose-700 dark:text-rose-400">
              <TriangleAlert className="h-5 w-5" /> Vencidos
            </span>
          </CardTitle>
          <ul className="divide-y divide-line">{overdue.map(row)}</ul>
        </Card>
      )}
      {week.length > 0 && (
        <Card>
          <CardTitle>Esta semana</CardTitle>
          <ul className="divide-y divide-line">{week.map(row)}</ul>
        </Card>
      )}
      {later.length > 0 && (
        <Card>
          <CardTitle>Este mes</CardTitle>
          <ul className="divide-y divide-line">{later.map(row)}</ul>
        </Card>
      )}
      {empty && (
        <EmptyState
          emoji="i:calendarClock"
          title="Nada pendiente por ahora"
          text="Agrega recordatorios (predial, tenencia, colegiatura, seguro) o tus pagos fijos (renta, luz, internet). Con tus tarjetas configuradas también te aviso su fecha límite."
          action={
            <Button onClick={() => setReminder(blankReminder())}>
              <Plus className="h-4 w-4" /> Agregar recordatorio
            </Button>
          }
        />
      )}

      <Card className="flex items-start gap-3">
        <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-accent-600" />
        <div className="text-sm">
          <p className="text-ink">
            {config.androidApp
              ? 'Te aviso antes de cada pago: en el teléfono (APK) aunque no tengas internet, y por WhatsApp o notificación cuando tengas cuenta.'
              : 'Al abrir Fina ves aquí y en Inicio los pagos que se acercan.'}
          </p>
          <Link to="/ajustes" className="mt-1 inline-block font-semibold text-accent-700">
            Configurar avisos
          </Link>
        </div>
      </Card>
      <Tip>
        Los pagos que se repiten (renta, internet, Netflix) también están en{' '}
        <Link to="/recurrentes" className="font-semibold text-accent-700">
          Recurrentes
        </Link>
        . Las tarjetas toman su fecha límite de{' '}
        <Link to="/tarjetas" className="font-semibold text-accent-700">
          Tarjetas
        </Link>
        .
      </Tip>

      <ReminderSheet value={reminder} onClose={() => setReminder(null)} />
      {sheets}
    </div>
  );
}
