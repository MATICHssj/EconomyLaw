import { Card, CardTitle, Money } from '@/components/ui';
import { useCardPots } from '@/lib/cardpots';
import { PotsLink } from './PotSelect';

/** Resumen en Tus tarjetas: cuánto de lo que se debe es tuyo y cuánto de otros. */
export function WhoOwesCard() {
  const o = useCardPots();
  return (
    <Card aria-label="Quién debe qué">
      <CardTitle action={<PotsLink>{o.pots.length ? 'Ver' : 'Empezar'}</PotsLink>}>
        ¿Quién debe qué?
      </CardTitle>
      {o.pots.length ? (
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-surface-2 p-2.5">
            <p className="text-xs text-muted">Te toca a ti</p>
            <Money cents={o.mineCents} className="font-bold text-ink" />
          </div>
          <div className="rounded-xl bg-surface-2 p-2.5">
            <p className="text-xs text-muted">Les toca a los demás</p>
            <Money cents={o.othersCents} className="font-bold text-ink" />
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted">
          Si en tu tarjeta hay compras de tu pareja, de un hijo o de un viaje entre varios, reparte
          el saldo y mira cuánto le falta a cada quien.
        </p>
      )}
    </Card>
  );
}
