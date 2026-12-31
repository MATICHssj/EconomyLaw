import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Archive, Pencil, Plus, Trash2, X } from 'lucide-react';
import { formatLongDate, formatShortDate, potPlan, todayISO } from '@fina/core';
import {
  Badge,
  Button,
  Card,
  CardTitle,
  confirmDialog,
  EmptyState,
  IconButton,
  LinkButton,
  Money,
  PageHeader,
  ProgressBar,
} from '@/components/ui';
import { saveDoc } from '@/lib/actions';
import { assignCharges, deletePot, useCardPots } from '@/lib/cardpots';
import { useData } from '@/stores/data';
import { useUI } from '@/stores/ui';
import { ChargesSheet, PaymentSheet } from './MoneySheets';
import { PotSheet } from './PotSheet';

const LIST = '/tarjetas/quien-debe';

/** Una parte: total, lo que ha abonado cada quien, lo que falta, compras y abonos. */
export default function CardPotPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const o = useCardPots();
  const accounts = useData((s) => s.data.accounts);
  const trip = useData((s) =>
    s.data.trips.find((t) => t.id === o.pots.find((p) => p.pot.id === id)?.pot.tripId),
  );
  const [sheet, setSheet] = useState<'edit' | 'pay' | 'charges' | null>(null);
  const s = o.pots.find((p) => p.pot.id === id);
  if (!s)
    return (
      <div className="space-y-4">
        <PageHeader title="¿Quién debe qué?" back={LIST} />
        <EmptyState
          emoji="i:people"
          title="Ya no está aquí"
          text="Quizá lo borraste."
          action={<LinkButton to={LIST}>Ver todo</LinkButton>}
        />
      </div>
    );
  const { pot } = s;
  const nameOf = (x: string | null | undefined) => accounts.find((a) => a.id === x)?.name;
  const plan = potPlan(s, todayISO());
  const close = () => setSheet(null);

  return (
    <div className="space-y-4">
      <PageHeader
        title={pot.name}
        subtitle={pot.note}
        back={LIST}
        actions={
          <Button size="sm" variant="secondary" onClick={() => setSheet('edit')}>
            <Pencil className="h-4 w-4" /> Editar
          </Button>
        }
      />
      <Card className="space-y-3">
        <div>
          <p className="text-sm text-muted">
            {s.owedCents > 0 ? 'Falta pagar' : s.owedCents < 0 ? 'Se pagó de más' : 'Todo pagado'}
          </p>
          <Money cents={Math.abs(s.owedCents)} className="text-3xl font-bold text-ink" />
        </div>
        {s.totalCents > 0 && (
          <ProgressBar value={Math.min(100, (s.paidCents / s.totalCents) * 100)} />
        )}
        <p className="text-sm text-muted">
          Abonado <Money cents={s.paidCents} className="font-semibold text-ink" /> de{' '}
          <Money cents={s.totalCents} className="font-semibold text-ink" />
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={() => setSheet('pay')}>Anotar abono</Button>
          <Button variant="secondary" onClick={() => setSheet('charges')}>
            <Plus className="h-4 w-4" /> Compras
          </Button>
        </div>
      </Card>

      {plan && (
        <Card aria-label="Para terminar a tiempo" className="space-y-1">
          <p className="text-sm text-muted">
            {plan.late
              ? `Querían terminar el ${formatLongDate(plan.dueDate, true)}`
              : `Para terminar el ${formatLongDate(plan.dueDate, true)}`}
          </p>
          <p className="text-ink">
            <Money cents={plan.perMonthCents} className="text-xl font-bold" />{' '}
            {plan.months === 1 ? 'en un solo pago' : `al mes, ${plan.months} meses`}
          </p>
          {plan.members.length > 1 && (
            <p className="text-sm text-muted">
              {plan.members.map((m, i) => (
                <span key={m.member.id}>
                  {i > 0 && ' · '}
                  {m.member.isMe ? 'Tú' : m.member.name} <Money cents={m.perMonthCents} />
                </span>
              ))}
            </p>
          )}
        </Card>
      )}

      {s.members.length > 1 && (
        <Card>
          <CardTitle>Cada quien</CardTitle>
          <ul className="space-y-3">
            {s.members.map((m) => (
              <li key={m.member.id}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate font-medium text-ink">
                    {m.member.isMe ? 'Tú' : m.member.name}
                  </span>
                  {m.owesCents > 0 ? (
                    <span className="text-sm text-muted">
                      falta <Money cents={m.owesCents} className="font-bold text-ink" />
                    </span>
                  ) : (
                    <Badge tone="good">
                      {m.owesCents < 0 ? (
                        <>
                          pagó <Money cents={-m.owesCents} /> de más
                        </>
                      ) : (
                        'ya pagó'
                      )}
                    </Badge>
                  )}
                </div>
                <ProgressBar
                  className="mt-1"
                  value={m.shareCents > 0 ? Math.min(100, (m.paidCents / m.shareCents) * 100) : 100}
                />
                <p className="mt-0.5 text-xs text-muted">
                  Abonó <Money cents={m.paidCents} /> de <Money cents={m.shareCents} />
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <CardTitle>Abonos</CardTitle>
        {s.payments.length === 0 ? (
          <p className="text-sm text-muted">Todavía no hay abonos anotados.</p>
        ) : (
          <ul className="divide-y divide-line">
            {s.payments.map((t) => {
              const who = pot.members.find((m) => m.id === t.cardPotMemberId);
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => useUI.getState().editTx(t.id)}
                    className="flex w-full items-center gap-3 py-2.5 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">
                        {who ? (who.isMe ? 'Tú' : who.name) : t.description}
                      </span>
                      <span className="block truncate text-xs text-muted">
                        {[formatShortDate(t.date), nameOf(t.toAccountId) ?? nameOf(t.accountId)]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    </span>
                    <Money cents={t.amountMxnCents} className="font-semibold text-income" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card>
        <CardTitle>Compras</CardTitle>
        <ul className="divide-y divide-line">
          {pot.openingCents > 0 && (
            <li className="flex justify-between gap-3 py-2.5 text-sm">
              <span className="text-muted">Ya se debía antes de anotarlo aquí</span>
              <Money cents={pot.openingCents} className="font-semibold text-ink" />
            </li>
          )}
          {s.charges.map((t) => (
            <li key={t.id} className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => useUI.getState().editTx(t.id)}
                className="flex min-w-0 flex-1 items-center gap-3 py-2.5 text-left"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-ink">{t.description}</span>
                  <span className="block truncate text-xs text-muted">
                    {[formatShortDate(t.date), nameOf(t.accountId)].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <Money cents={t.amountMxnCents} className="font-semibold text-ink" />
              </button>
              <IconButton
                label={`Sacar ${t.description} de aquí`}
                onClick={() => void assignCharges([t.id], null)}
              >
                <X className="h-4 w-4" />
              </IconButton>
            </li>
          ))}
        </ul>
        {!s.charges.length && !pot.openingCents && (
          <p className="text-sm text-muted">Agrega las compras de tu tarjeta que son de esto.</p>
        )}
      </Card>

      {trip && (
        <LinkButton to={`/viajes/${trip.id}`} variant="soft" className="w-full">
          Ver el viaje {trip.name}
        </LinkButton>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Button
          variant="ghost"
          onClick={() =>
            void saveDoc(
              'cardPots',
              { ...pot, archived: !pot.archived },
              pot.archived ? 'Otra vez activo' : 'Listo: terminado',
            )
          }
        >
          <Archive className="h-4 w-4" /> {pot.archived ? 'Reactivar' : 'Ya se terminó'}
        </Button>
        <Button
          variant="ghost"
          className="text-rose-600"
          onClick={async () => {
            if (
              await confirmDialog(`¿Quitar “${pot.name}”?`, {
                text: 'Las compras y los abonos se quedan en tus movimientos, pero sin repartir.',
                danger: true,
                ok: 'Quitar',
              })
            ) {
              await deletePot(pot);
              void navigate(LIST, { replace: true });
            }
          }}
        >
          <Trash2 className="h-4 w-4" /> Quitar
        </Button>
      </div>
      <PotSheet open={sheet === 'edit'} pot={pot} onClose={close} />
      <PaymentSheet open={sheet === 'pay'} summary={s} onClose={close} />
      <ChargesSheet open={sheet === 'charges'} pot={pot} onClose={close} />
    </div>
  );
}
