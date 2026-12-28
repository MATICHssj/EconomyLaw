import { useState } from 'react';
import { isCardCharge, type Trip } from '@fina/core';
import { Button, Card, CardTitle, LinkButton, Money, ProgressBar } from '@/components/ui';
import { useCardPots } from '@/lib/cardpots';
import { useFeature } from '@/lib/features';
import { useData } from '@/stores/data';
import { PotSheet } from './PotSheet';

/** En un viaje: lo que todavía se debe en la tarjeta, aunque ya haya pasado o apenas venga. */
export function TripPotCard({ trip }: { trip: Trip }) {
  const o = useCardPots();
  const accounts = useData((s) => s.data.accounts);
  const txs = useData((s) => s.data.transactions);
  const enabled = useFeature('creditCards');
  const [creating, setCreating] = useState(false);
  if (!enabled || !o.cards.length) return null;
  const s = o.pots.find((p) => p.pot.tripId === trip.id);
  if (s)
    return (
      <Card className="space-y-2">
        <CardTitle>En la tarjeta</CardTitle>
        <p className="text-ink">
          {s.owedCents > 0 ? (
            <>
              Falta pagar <Money cents={s.owedCents} className="font-bold" />
            </>
          ) : (
            'Este viaje ya está pagado en la tarjeta.'
          )}
        </p>
        {s.totalCents > 0 && (
          <ProgressBar value={Math.min(100, (s.paidCents / s.totalCents) * 100)} />
        )}
        <p className="text-xs text-muted">
          {s.members
            .filter((m) => m.owesCents > 0)
            .map((m, i) => (
              <span key={m.member.id}>
                {i > 0 && ' · '}
                {m.member.isMe ? 'Tú' : m.member.name} <Money cents={m.owesCents} />
              </span>
            ))}
        </p>
        <LinkButton size="sm" variant="soft" to={`/tarjetas/quien-debe/${s.pot.id}`}>
          Ver abonos y compras
        </LinkButton>
      </Card>
    );
  const charges = txs.filter((t) => t.tripId === trip.id && isCardCharge(t, accounts));
  if (!charges.length) return null;
  return (
    <Card className="space-y-2">
      <CardTitle>En la tarjeta</CardTitle>
      <p className="text-sm text-muted">
        Cargaste{' '}
        <Money
          cents={charges.reduce((x, t) => x + t.amountMxnCents, 0)}
          className="font-semibold text-ink"
        />{' '}
        de este viaje. Lleva aparte cuánto falta y quién ha abonado.
      </p>
      <Button size="sm" variant="soft" onClick={() => setCreating(true)}>
        Seguir los abonos de este viaje
      </Button>
      <PotSheet open={creating} trip={trip} onClose={() => setCreating(false)} />
    </Card>
  );
}
