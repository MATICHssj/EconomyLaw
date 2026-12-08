import { useState } from 'react';
import { Link } from 'react-router';
import { CircleHelp, Copy, ShieldAlert, TrendingUp, type LucideIcon } from 'lucide-react';
import { formatRelativeDay, type ChargeAlert, type ChargeAlertKind } from '@fina/core';
import { deleteTransaction } from '@/lib/actions';
import { useChargeAlerts, useChargesOk } from '@/lib/charges';
import { useToday } from '@/lib/finance';
import { useData } from '@/stores/data';
import { toast, useUI } from '@/stores/ui';
import { Button, Card, EmptyState, Money, PageHeader, Sheet, Tip } from '@/components/ui';
import { IconTile } from '@/components/icons';

const KIND_ICON: Record<ChargeAlertKind, LucideIcon> = {
  price_up: TrendingUp,
  double: Copy,
  unknown: CircleHelp,
  tiny: ShieldAlert,
};

/** Qué hacer si no reconoces un cargo. */
function NotMineSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Sheet open={open} onClose={onClose} title="No reconozco este cargo" focusFirstField={false}>
      <ol className="list-decimal space-y-3 pl-5 text-[0.95rem] text-ink">
        <li>
          <b>Llama a tu banco</b> al número que viene atrás de tu tarjeta (no a uno que te llegue por
          mensaje) y pide que <b>bloqueen la tarjeta</b>. También puedes apagarla desde la app del
          banco.
        </li>
        <li>
          Pide una <b>aclaración</b> del cargo. Tienes hasta <b>90 días</b> desde el cargo para
          pedirla. Guarda el número de folio que te den.
        </li>
        <li>
          Si el banco no te resuelve, puedes acudir a la <b>CONDUSEF</b> (condusef.gob.mx). Es
          gratis.
        </li>
      </ol>
      <Tip emoji="i:shield" className="mt-4">
        Tu banco nunca te pide tu NIP, contraseña ni el código que te llega por mensaje.{' '}
        <Link to="/aprende/fraudes" className="font-semibold underline" onClick={onClose}>
          Fraudes comunes
        </Link>
      </Tip>
    </Sheet>
  );
}

function AlertCard({ a, onNotMine }: { a: ChargeAlert; onNotMine: () => void }) {
  const today = useToday();
  const editTx = useUI((s) => s.editTx);
  const ok = useChargesOk((s) => s.ok);
  const undo = useChargesOk((s) => s.undo);
  const other = useData((s) => s.data.transactions.find((t) => t.id === a.otherTxId));
  const manualDouble = a.kind === 'double' && a.title.startsWith('¿Anotaste');

  function dismiss(message: string) {
    ok(a.id);
    toast(message, 'success', [{ label: 'Deshacer', onClick: () => undo(a.id) }]);
  }

  return (
    <Card className="space-y-3">
      <div className="flex gap-3">
        <IconTile
          icon={KIND_ICON[a.kind]}
          className={
            a.kind === 'price_up'
              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
              : 'bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
          }
        />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{a.title}</p>
          <p className="text-sm text-muted">{a.text}</p>
          <p className="mt-1 text-xs text-muted">
            <Money cents={a.amountCents} className="font-semibold text-ink" /> ·{' '}
            {formatRelativeDay(a.date, today)}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {a.kind === 'price_up' ? (
          <>
            <Button size="sm" onClick={() => dismiss('Listo, ya no te aviso de este.')}>
              Entendido
            </Button>
            <Button size="sm" variant="secondary" onClick={() => editTx(a.txId)}>
              Ver el cargo
            </Button>
          </>
        ) : manualDouble ? (
          <>
            <Button
              size="sm"
              onClick={() => {
                void deleteTransaction(a.txId);
              }}
            >
              Borrar el repetido
            </Button>
            <Button size="sm" variant="secondary" onClick={() => dismiss('Listo, son dos gastos.')}>
              Son dos gastos
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" onClick={() => dismiss('Listo, lo marcamos como tuyo.')}>
              Sí lo reconozco
            </Button>
            <Button size="sm" variant="secondary" onClick={onNotMine}>
              No lo reconozco
            </Button>
            <Button size="sm" variant="ghost" onClick={() => editTx(a.txId)}>
              Ver
            </Button>
          </>
        )}
      </div>
      {a.kind === 'double' && other && !manualDouble && (
        <p className="text-xs text-muted">
          Si fue una compra, el banco debe regresarte uno de los dos cargos.
        </p>
      )}
    </Card>
  );
}

/** Aviso de cobros raros: subió de precio, cobro doble o algo que no reconoces. */
export default function ChargesPage() {
  const alerts = useChargeAlerts();
  const [notMine, setNotMine] = useState(false);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Cobros raros"
        subtitle="Te aviso si algo subió de precio, te cobraron dos veces o hay un cargo nuevo."
        back
      />
      {alerts.length === 0 ? (
        <EmptyState
          emoji="i:check"
          title="Todo se ve normal"
          text="No encontramos cobros raros en tus últimos movimientos. Te avisamos en Inicio si aparece uno."
        />
      ) : (
        alerts.map((a) => <AlertCard key={a.id} a={a} onNotMine={() => setNotMine(true)} />)
      )}
      <Tip emoji="i:bell">
        Funciona mejor si tus cargos llegan solos (notificaciones del banco o estado de cuenta): así
        vemos lo que no anotaste tú.
      </Tip>
      <NotMineSheet open={notMine} onClose={() => setNotMine(false)} />
    </div>
  );
}
