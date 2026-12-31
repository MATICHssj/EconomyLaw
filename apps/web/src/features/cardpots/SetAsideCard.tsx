import { useEffect, useState } from 'react';
import { PiggyBank } from 'lucide-react';
import { LIABILITY_TYPES, type CardBreakdown, type SetAside } from '@fina/core';
import { Badge, Button, Card, CardTitle, Money, MoneyInput, Select, Sheet } from '@/components/ui';
import { MoveMoneySheet } from '@/features/accounts/MoveMoneySheet';
import { chooseSetAside } from '@/lib/cardpots';
import { useData } from '@/stores/data';

/**
 * Dinero apartado: cada compra con tarjeta se va juntando en otra cuenta y aquí se ve si
 * alcanza. Lo que se debe = lo apartado + lo que falta de cada persona o cosa.
 */
export function SetAsideCard({
  cards,
  setAsides,
}: {
  cards: CardBreakdown[];
  setAsides: SetAside[];
}) {
  const [editing, setEditing] = useState<SetAside | 'new' | null>(null);
  const [moving, setMoving] = useState<SetAside | null>(null);
  const names = (s: SetAside) => s.cards.map((c) => c.name).join(' y ');
  return (
    <>
      {setAsides.map((s) => {
        const owed = cards
          .filter((c) => s.cards.some((x) => x.id === c.account.id))
          .reduce((t, c) => t + c.owedCents, 0);
        return (
          <Card key={s.account.id} aria-label={`Dinero apartado en ${s.account.name}`}>
            <CardTitle
              action={
                <button
                  type="button"
                  className="text-sm font-semibold text-accent-700"
                  onClick={() => setEditing(s)}
                >
                  Cambiar
                </button>
              }
            >
              Dinero apartado
            </CardTitle>
            <dl className="space-y-1.5 text-sm">
              <Row label={`Se debe en ${names(s)}`} cents={owed} />
              <Row label="Falta de personas y cosas" cents={s.needCents - owed} />
              <Row label={`Ya tienes en ${s.account.name}`} cents={-s.haveCents} />
              <div className="flex items-center justify-between gap-3 border-t border-line pt-2">
                <dt className="font-semibold text-ink">
                  {s.gapCents > 0
                    ? 'Te falta apartar'
                    : s.gapCents < 0
                      ? 'Te sobran'
                      : 'Diferencia'}
                </dt>
                <dd>
                  {s.gapCents === 0 ? (
                    <Badge tone="good">Cuadra: $0</Badge>
                  ) : (
                    <Money cents={Math.abs(s.gapCents)} className="text-lg font-bold text-ink" />
                  )}
                </dd>
              </div>
            </dl>
            {s.gapCents > 0 && (
              <Button block className="mt-3" onClick={() => setMoving(s)}>
                <PiggyBank className="h-4 w-4" aria-hidden /> Apartar ahora
              </Button>
            )}
            {s.gapCents < 0 && (
              <p className="mt-2 text-xs text-muted">
                Tienes apartado más de lo que debes. Quizá falta anotar una compra o repartiste de
                más.
              </p>
            )}
          </Card>
        );
      })}
      {!setAsides.length && (
        <Card className="space-y-2">
          <p className="font-semibold text-ink">
            ¿Apartas el dinero de lo que compras con tarjeta?
          </p>
          <p className="text-sm text-muted">
            Dime en qué cuenta lo juntas y Fina te avisa si alcanza para pagar o cuánto te falta
            apartar.
          </p>
          <Button variant="soft" onClick={() => setEditing('new')}>
            <PiggyBank className="h-4 w-4" aria-hidden /> Elegir dónde lo aparto
          </Button>
        </Card>
      )}
      <ChooseSheet
        open={!!editing}
        current={editing === 'new' ? null : editing}
        cards={cards}
        onClose={() => setEditing(null)}
      />
      <MoveMoneySheet
        open={!!moving}
        onClose={() => setMoving(null)}
        toAccountId={moving?.account.id}
        amountCents={moving?.gapCents}
      />
    </>
  );
}

function Row({ label, cents }: { label: string; cents: number }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="min-w-0 text-muted">{label}</dt>
      <dd>
        <Money cents={cents} className="font-medium text-ink" />
      </dd>
    </div>
  );
}

function ChooseSheet({
  open,
  current,
  cards,
  onClose,
}: {
  open: boolean;
  current: SetAside | null;
  cards: CardBreakdown[];
  onClose: () => void;
}) {
  const accounts = useData((s) => s.data.accounts).filter(
    (a) => !a.archived && !LIABILITY_TYPES.has(a.type),
  );
  const [accountId, setAccountId] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [have, setHave] = useState(0);
  useEffect(() => {
    if (!open) return;
    setAccountId(current?.account.id ?? '');
    setPicked((current?.cards ?? cards.map((c) => c.account)).map((c) => c.id));
    setHave(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="¿Dónde apartas el dinero?"
      focusFirstField={false}
      footer={
        <Button
          block
          disabled={!picked.length && !current}
          onClick={async () => {
            await chooseSetAside({
              cardIds: picked,
              accountId: accountId || null,
              haveCents: have,
            });
            onClose();
          }}
        >
          Guardar
        </Button>
      }
    >
      <div className="space-y-4">
        <Select
          label="Cuenta"
          value={accountId}
          onChange={(e) => setAccountId(e.target.value)}
          hint="Mejor una que uses solo para esto. Si guardas ahí otro dinero, la cuenta no va a cuadrar."
          options={[
            { value: '', label: 'Crear “Apartado para tarjetas”' },
            ...accounts.map((a) => ({ value: a.id, label: a.name })),
          ]}
        />
        {!accountId && (
          <MoneyInput label="¿Cuánto tienes ya apartado?" value={have} onChange={setHave} />
        )}
        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">¿Para qué tarjetas?</legend>
          {cards.map(({ account: c }) => (
            <label key={c.id} className="flex items-center gap-3 py-2 text-ink">
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--a-600)]"
                checked={picked.includes(c.id)}
                onChange={(e) =>
                  setPicked((p) => (e.target.checked ? [...p, c.id] : p.filter((x) => x !== c.id)))
                }
              />
              {c.name}
            </label>
          ))}
        </fieldset>
      </div>
    </Sheet>
  );
}
