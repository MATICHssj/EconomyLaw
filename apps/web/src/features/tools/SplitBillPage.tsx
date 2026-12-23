import { useState } from 'react';
import { formatMoney, splitBill } from '@fina/core';
import { useUI } from '@/stores/ui';
import { Button, Card, Chip, MoneyInput, PageHeader, Stat, Tip } from '@/components/ui';

/** Dividir la cuenta del restaurante con propina. */
export default function SplitBillPage() {
  const [bill, setBill] = useState(0);
  const [people, setPeople] = useState(2);
  const [tip, setTip] = useState(10);
  const [round, setRound] = useState(0);
  const r = splitBill(bill, people, tip, round);
  return (
    <div className="space-y-4">
      <PageHeader title="Dividir la cuenta" subtitle="Con propina y redondeo." back />
      <Card className="space-y-4">
        <MoneyInput label="Total de la cuenta" value={bill} onChange={setBill} autoFocus />
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">¿Entre cuántos?</p>
          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              onClick={() => setPeople(Math.max(1, people - 1))}
              aria-label="Menos"
            >
              −
            </Button>
            <span className="w-10 text-center text-2xl font-bold text-ink">{people}</span>
            <Button
              variant="secondary"
              onClick={() => setPeople(Math.min(50, people + 1))}
              aria-label="Más"
            >
              +
            </Button>
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">Propina</p>
          <div className="flex flex-wrap gap-2">
            {[0, 10, 12, 15, 20].map((p) => (
              <Chip key={p} active={tip === p} onClick={() => setTip(p)}>
                {p === 0 ? 'Sin propina' : `${p} %`}
              </Chip>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">Redondear a</p>
          <div className="flex flex-wrap gap-2">
            {[
              { v: 0, l: 'Exacto' },
              { v: 500, l: '$5' },
              { v: 1000, l: '$10' },
              { v: 5000, l: '$50' },
            ].map((o) => (
              <Chip key={o.v} active={round === o.v} onClick={() => setRound(o.v)}>
                {o.l}
              </Chip>
            ))}
          </div>
        </div>
      </Card>
      {bill > 0 && (
        <Card className="bg-accent-50/60 dark:bg-accent-950/30">
          <p className="text-sm text-muted">Cada quien paga</p>
          <p className="text-3xl font-bold text-ink">{formatMoney(r.perPersonCents)}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Stat label="Propina" value={formatMoney(r.tipCents)} />
            <Stat label="Total con propina" value={formatMoney(r.totalCents)} />
          </div>
          {r.roundingExtraCents > 0 && (
            <p className="mt-2 text-sm text-muted">
              Con el redondeo sobran {formatMoney(r.roundingExtraCents)}: súmalos a la propina.
            </p>
          )}
          <Button
            className="mt-3"
            block
            onClick={() =>
              useUI
                .getState()
                .openCapture(`cena ${(r.totalCents / 100).toFixed(2)} entre ${people}`)
            }
          >
            Anotar (solo cuenta tu parte)
          </Button>
        </Card>
      )}
      <Tip>
        Al anotar “cena 1320 entre 3” guardo el total pero en tus gastos cuenta solo tu parte; lo
        demás queda “por cobrar” en Préstamos y compartidos.
      </Tip>
    </div>
  );
}
