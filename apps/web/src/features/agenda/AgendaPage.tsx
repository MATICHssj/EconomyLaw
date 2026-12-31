import { useMemo, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import { ChevronRight, Plus } from 'lucide-react';
import {
  MONTHS_ES_SHORT,
  WEEKDAYS_ES,
  addDays,
  daysBetween,
  splitISO,
  weekday,
  type Recurring,
  type UpcomingItem,
} from '@fina/core';
import { useFinance } from '@/lib/finance';
import { useFeatures } from '@/lib/features';
import { useData } from '@/stores/data';
import { Button, Card, EmptyState, Money, PageHeader, Segmented, cx } from '@/components/ui';
import { ReminderSheet, blankReminder, usePayActions } from '@/features/payments/PayActions';
import { MonthCalendar } from './MonthCalendar';
import { QuickReminder } from './QuickReminder';

/** Agenda: escribe qué toca pagar y cuándo; aquí ves todo en orden o en el mes. */
export default function AgendaPage() {
  const f = useFinance();
  const today = f.today;
  const on = useFeatures();
  const recurring = useData((s) => s.data.recurring);
  const [params] = useSearchParams();
  const asked = params.get('dia');
  const start = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : null;
  const [view, setView] = useState<'list' | 'month'>(start ? 'month' : 'list');
  const [day, setDay] = useState(start ?? today);
  const [editing, setEditing] = useState<Recurring | null>(null);
  const { action, sheets } = usePayActions();

  const groups = useMemo(() => {
    const near = [
      ...f.overdue,
      ...f.upcoming.filter((u) => u.type !== 'installment' && u.type !== 'trip'),
    ];
    // Lo que agendaste para dentro de más de 30 días también se ve.
    const far = recurring
      .filter((r) => r.active && r.nextDate > addDays(today, 30))
      .map<UpcomingItem>((r) => ({
        id: `far_${r.id}`,
        type: 'recurring',
        title: r.name,
        emoji: '🔁',
        date: r.nextDate,
        daysUntil: daysBetween(today, r.nextDate),
        amountCents: r.template.amountCents,
        direction: r.template.kind === 'income' ? 'in' : 'out',
        refId: r.id,
      }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const pick = (from: number, to: number) =>
      near.filter((u) => u.daysUntil >= from && u.daysUntil <= to);
    return [
      { title: 'Vencido', items: pick(-9999, -1), late: true },
      { title: 'Hoy', items: pick(0, 0) },
      { title: 'Mañana', items: pick(1, 1) },
      { title: 'Esta semana', items: pick(2, 7) },
      { title: 'Este mes', items: pick(8, 30) },
      { title: 'Más adelante', items: far },
    ].filter((g) => g.items.length);
  }, [f.overdue, f.upcoming, recurring, today]);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Agenda"
        subtitle="Escribe qué toca pagar y cuándo. Yo lo pongo en el calendario."
        back
        actions={
          <Button size="sm" variant="soft" onClick={() => setEditing(blankReminder())}>
            <Plus className="h-4 w-4" /> Con formulario
          </Button>
        }
      />
      <QuickReminder day={view === 'month' && day > today ? day : null} />
      <Segmented
        label="Cómo ver tu agenda"
        value={view}
        onChange={setView}
        options={[
          { value: 'list', label: 'Lista' },
          { value: 'month', label: 'Calendario' },
        ]}
      />

      {view === 'month' ? (
        <MonthCalendar selected={day} onSelect={setDay} />
      ) : groups.length === 0 ? (
        <EmptyState
          emoji="i:calendarClock"
          title="Nada por pagar"
          text="Escribe arriba algo como “luz 500 el 15” y aquí aparece con su día."
        />
      ) : (
        groups.map((g) => (
          <section key={g.title} aria-label={g.title}>
            <h2
              className={cx(
                'mb-1.5 px-1 text-sm font-semibold',
                g.late ? 'text-rose-600' : 'text-muted',
              )}
            >
              {g.title}
            </h2>
            <Card className="!p-0">
              <ul className="divide-y divide-line">
                {g.items.map((u) => (
                  <Row
                    key={u.id}
                    item={u}
                    action={g.title === 'Más adelante' ? null : action(u)}
                    onEdit={
                      u.type === 'recurring'
                        ? () => setEditing(recurring.find((r) => r.id === u.refId) ?? null)
                        : undefined
                    }
                  />
                ))}
              </ul>
            </Card>
          </section>
        ))
      )}

      <Card className="!p-0">
        <ul className="divide-y divide-line">
          {[
            {
              to: '/pagos',
              label: 'Plan de pagos',
              hint: 'Cuánto necesitas y qué pagar primero',
              show: on('payments'),
            },
            {
              to: '/presupuesto',
              label: 'Presupuesto',
              hint: 'Tus topes por categoría',
              show: on('budgets'),
            },
          ]
            .filter((l) => l.show)
            .map((l) => (
              <li key={l.to}>
                <Link to={l.to} className="flex items-center gap-3 px-4 py-3">
                  <span className="flex-1">
                    <span className="block font-medium text-ink">{l.label}</span>
                    <span className="text-sm text-muted">{l.hint}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
        </ul>
      </Card>

      <ReminderSheet value={editing} onClose={() => setEditing(null)} />
      {sheets}
    </div>
  );
}

function Row({
  item: u,
  action,
  onEdit,
}: {
  item: UpcomingItem;
  action: ReactNode;
  onEdit?: () => void;
}) {
  const { month, day } = splitISO(u.date);
  const text = (
    <>
      <span className="block font-medium text-ink">{u.title}</span>
      <span className="text-sm text-muted">
        {WEEKDAYS_ES[weekday(u.date)]}
        {u.payMethod === 'auto' && ' · se cobra solo'}
      </span>
    </>
  );
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span
        className={cx(
          'flex w-11 shrink-0 flex-col items-center rounded-xl py-1 leading-tight',
          u.daysUntil < 0
            ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/40'
            : u.daysUntil <= 1
              ? 'bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200'
              : 'bg-surface-2 text-ink',
        )}
      >
        <span className="text-lg font-bold tabular-nums">{day}</span>
        <span className="text-[0.7rem]">{MONTHS_ES_SHORT[month - 1]}</span>
      </span>
      {onEdit ? (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Cambiar ${u.title}`}
          className="min-w-0 flex-1 text-left"
        >
          {text}
        </button>
      ) : (
        <span className="min-w-0 flex-1">{text}</span>
      )}
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className={cx('font-semibold', u.direction === 'in' ? 'text-income' : 'text-ink')}>
          {u.amountCents > 0 ? (
            <>
              {u.direction === 'in' ? '+' : u.estimated ? '~' : ''}
              <Money cents={u.amountCents} />
            </>
          ) : (
            'Sin monto'
          )}
        </span>
        {action}
      </span>
    </li>
  );
}
