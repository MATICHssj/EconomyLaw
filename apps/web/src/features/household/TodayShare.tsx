import { useState } from 'react';
import { Link } from 'react-router';
import { Users } from 'lucide-react';
import { formatRelativeDay, whoseForDate, type DayWhose, type Transaction } from '@fina/core';
import { Button, Card, CardTitle, Segmented, Sheet } from '@/components/ui';
import { useToday } from '@/lib/finance';
import { dayShareChanges, dayShareState, setDayWhose, shareDay } from '@/lib/household';
import type { Space } from '@/lib/backend/types';
import { usePartner } from './usePartner';

/** Inicio, en pareja: ¿hoy comparten todo o cada quien paga lo suyo? */
export function TodayShareCard() {
  const { household, partner } = usePartner();
  const today = useToday();
  if (!household) return null;
  const value = whoseForDate(household, today);
  const partnerName = partner?.name ?? 'tu pareja';
  return (
    <Card className="space-y-3" aria-label="Hoy en pareja">
      <CardTitle
        action={
          <Link to="/hogar" className="text-sm font-semibold text-accent-600">
            Ver
          </Link>
        }
      >
        Hoy con {partnerName}
      </CardTitle>
      <Segmented<DayWhose>
        label="¿Cómo pagan hoy?"
        value={value}
        onChange={(w) => void setDayWhose(household, w)}
        options={[
          { value: 'both', label: 'Compartimos todo' },
          { value: 'mine', label: 'Cada quien lo suyo' },
        ]}
      />
      <p className="text-xs text-muted">
        {value === 'both'
          ? 'Lo que anoten hoy viene marcado como “De los dos”.'
          : 'Lo que anoten hoy viene marcado como “Solo mío”.'}{' '}
        Al anotar puedes cambiar cualquier gasto, y en Movimientos, un día completo.
      </p>
    </Card>
  );
}

/** Movimientos: botón por día para decir cómo pagaron ese día. */
export function DayShareButton({
  date,
  items,
}: {
  date: string;
  items: Array<Transaction & { space: Space }>;
}) {
  const { household } = usePartner();
  const [open, setOpen] = useState(false);
  if (!household) return null;
  const state = dayShareState(items);
  if (!state) return null;
  const label = state === 'both' ? 'De los dos' : state === 'mine' ? 'Cada quien' : 'Mixto';
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-xs font-semibold text-ink"
        aria-label={`Cómo pagaron este día: ${label}. Cambiar`}
      >
        <Users className="h-3.5 w-3.5 text-muted" aria-hidden />
        {label}
      </button>
      <ShareDaySheet date={date} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** "Ese día compartimos todo" o "ese día cada quien pagó lo suyo", de una vez. */
export function ShareDaySheet({
  date,
  open,
  onClose,
}: {
  date: string;
  open: boolean;
  onClose: () => void;
}) {
  const { household, partner } = usePartner();
  const today = useToday();
  const [busy, setBusy] = useState(false);
  if (!household) return null;
  const partnerName = partner?.name ?? 'tu pareja';
  const both = open ? dayShareChanges(date, 'both') : null;
  const own = open ? dayShareChanges(date, 'mine') : null;
  const day = formatRelativeDay(date, today).toLowerCase();
  const run = async (w: DayWhose) => {
    setBusy(true);
    try {
      await shareDay(date, w);
      onClose();
    } finally {
      setBusy(false);
    }
  };
  const count = (n: number) => `${n} ${n === 1 ? 'gasto' : 'gastos'}`;
  return (
    <Sheet open={open} onClose={onClose} title={`¿Cómo pagaron ${day}?`} focusFirstField={false}>
      <div className="space-y-3">
        <Card className="space-y-2 bg-surface-2">
          <p className="font-semibold text-ink">Compartimos todo</p>
          <p className="text-sm text-muted">
            {both && both.toShared > 0
              ? `${count(both.toShared)} ${both.toShared === 1 ? 'pasa' : 'pasan'} a ser de los dos y se reparten como se organizan.`
              : 'Todo ese día ya es de los dos.'}
          </p>
          <Button block disabled={busy || !both?.toShared} onClick={() => void run('both')}>
            {both?.toShared ? 'Compartimos todo' : 'Ya está así'}
          </Button>
        </Card>
        <Card className="space-y-2 bg-surface-2">
          <p className="font-semibold text-ink">Cada quien pagó lo suyo</p>
          <p className="text-sm text-muted">
            {own && own.toMine + own.toPartner > 0
              ? `Lo que pagaste tú queda como tuyo${own.toPartner ? ` y lo que pagó ${partnerName}, como suyo` : ''}. Nadie le debe al otro por ese día.`
              : 'Ese día ya es de cada quien.'}
          </p>
          <Button
            block
            variant="secondary"
            disabled={busy || !own || own.toMine + own.toPartner === 0}
            onClick={() => void run('mine')}
          >
            {own && own.toMine + own.toPartner > 0 ? 'Cada quien lo suyo' : 'Ya está así'}
          </Button>
        </Card>
        <p className="text-xs text-muted">
          Los gastos de un viaje, a meses o divididos con otras personas no se cambian aquí. Puedes
          deshacerlo.
        </p>
      </div>
    </Sheet>
  );
}
