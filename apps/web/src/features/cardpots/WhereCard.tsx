import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ChevronDown, Plus, X } from 'lucide-react';
import {
  LIABILITY_TYPES,
  MONEY_PLACES,
  type CardBreakdown,
  type CardMoney,
  type MoneyItem,
  type MoneyPlace,
} from '@fina/core';
import {
  Badge,
  Button,
  Card,
  Chip,
  cx,
  IconButton,
  Input,
  Money,
  MoneyInput,
  Select,
  Sheet,
} from '@/components/ui';
import { MoveMoneySheet } from '@/features/accounts/MoveMoneySheet';
import { addPending, removePending, settlePending } from '@/lib/cardpots';
import { useLabels } from '@/lib/destinations';
import { useData } from '@/stores/data';
import { ChooseSheet } from './SetAsideCard';

const ORDER: MoneyPlace[] = ['have', 'others', 'mine', 'pending'];
const COLOR: Record<MoneyPlace, string> = {
  have: 'bg-emerald-500',
  others: 'bg-sky-500',
  mine: 'bg-violet-500',
  pending: 'bg-amber-500',
};

/** De lo que se debe en la tarjeta, ¿dónde está cada peso? */
export function WhereCard({ group: g, cards }: { group: CardMoney; cards: CardBreakdown[] }) {
  const named = useLabels();
  const [open, setOpen] = useState<MoneyPlace | null>(null);
  const [sheet, setSheet] = useState<'choose' | 'pending' | 'settle' | 'aside' | null>(null);
  const name = g.cards.map((c) => c.name).join(' y ');
  const cents: Record<MoneyPlace, number> = {
    have: g.haveCents,
    others: g.othersCents,
    mine: g.mineCents,
    pending: g.pendingCents,
  };
  const sum = ORDER.reduce((s, id) => s + Math.max(0, cents[id]), 0);
  const base = Math.max(1, g.owedCents, sum);
  const close = () => setSheet(null);

  const detail: Record<MoneyPlace, () => ReactNode> = {
    have: () => (
      <div className="flex items-center justify-between gap-3">
        <span className="text-muted">
          {g.account ? `Está en ${g.account.name}` : 'Dime en qué cuenta juntas para la tarjeta.'}
        </span>
        <Button size="sm" variant="soft" onClick={() => setSheet('choose')}>
          {g.account ? 'Cambiar' : 'Elegir cuenta'}
        </Button>
      </div>
    ),
    others: () => (
      <Items
        items={g.others}
        empty="Nadie más debe algo de esta tarjeta. Con “Agregar” anotas lo que otra persona te va a pagar."
      />
    ),
    mine: () => (
      <Items
        items={g.mine}
        empty="Aquí salen tus compras a meses y lo que repartas con “Agregar”, como un viaje."
      />
    ),
    pending: () => (
      <div className="space-y-2">
        {g.pending.map((m) => (
          <div key={m.id} className="flex items-center gap-2">
            <span className="min-w-0 flex-1 truncate text-ink">
              {m.who || 'Tú'}
              {m.note && <span className="text-muted"> · {m.note}</span>}
            </span>
            <Money cents={m.cents} className="font-medium text-ink" />
            <IconButton
              label={`Quitar lo de ${m.who || 'ti'}`}
              onClick={() => void removePending(m.cardId, m.id)}
            >
              <X className="h-4 w-4" />
            </IconButton>
          </div>
        ))}
        {!g.pending.length && (
          <p className="text-muted">
            Lo que cada quien ya tiene y luego van a pasar. Anótalo y muévanlo todo junto otro día.
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="soft" onClick={() => setSheet('pending')}>
            <Plus className="h-4 w-4" aria-hidden /> Anotar
          </Button>
          {g.pending.length > 0 && (
            <Button size="sm" onClick={() => setSheet('settle')}>
              Ya lo movimos
            </Button>
          )}
        </div>
      </div>
    ),
  };

  return (
    <Card aria-label={`Dónde está el dinero de ${name}`}>
      <p className="text-sm text-muted">Se debe en {name}</p>
      <Money cents={g.owedCents} className="text-2xl font-bold text-ink" />
      <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        {ORDER.map((id) => (
          <span
            key={id}
            className={COLOR[id]}
            style={{ width: `${(Math.max(0, cents[id]) / base) * 100}%` }}
          />
        ))}
      </div>
      <ul className="mt-2 divide-y divide-line">
        {ORDER.map((id) => (
          <li key={id}>
            <button
              type="button"
              aria-expanded={open === id}
              onClick={() => setOpen(open === id ? null : id)}
              className="flex min-h-12 w-full items-center gap-3 py-2 text-left"
            >
              <span className={cx('h-3 w-3 shrink-0 rounded-full', COLOR[id])} aria-hidden />
              <span className="min-w-0 flex-1 text-ink">
                {named(`card:${id}`, MONEY_PLACES[id])}
              </span>
              <Money cents={cents[id]} className="font-semibold text-ink" />
              <ChevronDown
                className={cx('h-4 w-4 text-muted transition', open === id && 'rotate-180')}
                aria-hidden
              />
            </button>
            {open === id && <div className="pb-3 pl-6 text-sm">{detail[id]()}</div>}
          </li>
        ))}
      </ul>
      <div className="mt-1 flex items-center justify-between gap-3 border-t border-line pt-3">
        <span className="font-semibold text-ink">
          {g.leftCents > 0 ? 'Falta ubicar' : g.leftCents < 0 ? 'Te sobran' : 'Diferencia'}
        </span>
        {g.leftCents === 0 ? (
          <Badge tone="good">Cuadra: $0</Badge>
        ) : (
          <Money cents={Math.abs(g.leftCents)} className="text-lg font-bold text-ink" />
        )}
      </div>
      {g.leftCents > 0 && g.account && (
        <Button block className="mt-3" onClick={() => setSheet('aside')}>
          Apartar ahora
        </Button>
      )}
      {g.leftCents < 0 && (
        <p className="mt-1 text-xs text-muted">
          Hay más dinero ubicado que deuda. Quizá falta anotar una compra o algo ya se movió.
        </p>
      )}
      <ChooseSheet
        open={sheet === 'choose'}
        current={
          g.account
            ? {
                account: g.account,
                cards: g.cards,
                owedCents: g.owedCents,
                haveCents: g.haveCents,
                pendingCents: g.pendingCents,
                laterCents: 0,
                gapCents: g.leftCents,
              }
            : null
        }
        cards={g.account ? cards : cards.filter((c) => c.account.id === g.cards[0]!.id)}
        onClose={close}
      />
      <MoveMoneySheet
        open={sheet === 'aside'}
        onClose={close}
        toAccountId={g.account?.id}
        amountCents={Math.max(0, g.leftCents)}
      />
      {sheet === 'pending' && <PendingSheet group={g} onClose={close} />}
      {sheet === 'settle' && <SettleSheet group={g} onClose={close} />}
    </Card>
  );
}

function Items({ items, empty }: { items: MoneyItem[]; empty: string }) {
  if (!items.length) return <p className="text-muted">{empty}</p>;
  return (
    <ul className="space-y-1.5">
      {items.map((x) => (
        <li key={x.key} className="flex justify-between gap-3">
          <Link
            to={x.potId ? `/tarjetas/quien-debe/${x.potId}` : '/debes'}
            className="min-w-0 truncate text-ink underline-offset-2 hover:underline"
          >
            {x.name}
          </Link>
          <Money cents={x.cents} className="font-medium text-ink" />
        </li>
      ))}
    </ul>
  );
}

/** Anotar rápido: quién lo tiene, cuánto y de qué. No mueve ningún saldo. */
function PendingSheet({ group: g, onClose }: { group: CardMoney; onClose: () => void }) {
  const pots = useData((s) => s.data.cardPots);
  const [who, setWho] = useState('');
  const [other, setOther] = useState(false);
  const [cents, setCents] = useState(0);
  const [note, setNote] = useState('');
  const [cardId, setCardId] = useState(g.cards[0]!.id);
  const names = [
    ...new Set([
      ...g.pending.map((m) => m.who ?? ''),
      ...pots.flatMap((p) => p.members.filter((m) => !m.isMe).map((m) => m.name)),
    ]),
  ]
    .filter(Boolean)
    .slice(0, 6);
  return (
    <Sheet
      open
      onClose={onClose}
      title="Lo tengo, falta moverlo"
      focusFirstField={false}
      footer={
        <Button
          block
          disabled={cents <= 0 || (other && !who.trim())}
          onClick={async () => {
            await addPending(cardId, {
              cents,
              ...(who.trim() ? { who: who.trim() } : {}),
              ...(note.trim() ? { note: note.trim() } : {}),
            });
            onClose();
          }}
        >
          Anotar
        </Button>
      }
    >
      <div className="space-y-4">
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">¿Quién lo tiene?</p>
          <div className="flex flex-wrap gap-2">
            <Chip
              active={!other && !who}
              onClick={() => {
                setOther(false);
                setWho('');
              }}
            >
              Yo
            </Chip>
            {names.map((n) => (
              <Chip
                key={n}
                active={!other && who === n}
                onClick={() => {
                  setOther(false);
                  setWho(n);
                }}
              >
                {n}
              </Chip>
            ))}
            <Chip
              active={other}
              onClick={() => {
                setOther(true);
                setWho('');
              }}
            >
              Otra persona
            </Chip>
          </div>
        </div>
        {other && (
          <Input
            label="Nombre"
            value={who}
            maxLength={40}
            onChange={(e) => setWho(e.target.value)}
          />
        )}
        <MoneyInput label="¿Cuánto?" value={cents} onChange={setCents} />
        <Input
          label="¿De qué? (opcional)"
          value={note}
          maxLength={80}
          placeholder="Ej. gasolina"
          onChange={(e) => setNote(e.target.value)}
        />
        {g.cards.length > 1 && (
          <Select
            label="Tarjeta"
            value={cardId}
            onChange={(e) => setCardId(e.target.value)}
            options={g.cards.map((c) => ({ value: c.id, label: c.name }))}
          />
        )}
      </div>
    </Sheet>
  );
}

/** El día que se sientan a mover todo: palomean lo que ya se pasó. */
function SettleSheet({ group: g, onClose }: { group: CardMoney; onClose: () => void }) {
  const accounts = useData((s) => s.data.accounts).filter(
    (a) => !a.archived && !LIABILITY_TYPES.has(a.type) && a.id !== g.account?.id,
  );
  const [picked, setPicked] = useState(g.pending.map((m) => m.id));
  const [from, setFrom] = useState((accounts.find((a) => a.type === 'debit') ?? accounts[0])?.id);
  const moves = g.pending.filter((m) => picked.includes(m.id));
  const mine = moves.some((m) => !m.who);
  return (
    <Sheet
      open
      onClose={onClose}
      title="¿Qué ya se movió?"
      focusFirstField={false}
      footer={
        <Button
          block
          disabled={!moves.length || (mine && !from)}
          onClick={async () => {
            await settlePending(moves, {
              targetId: g.account?.id ?? null,
              fromAccountId: from ?? null,
            });
            onClose();
          }}
        >
          Ya se movió <Money cents={moves.reduce((s, m) => s + m.cents, 0)} />
        </Button>
      }
    >
      <div className="space-y-4">
        <div>
          {g.pending.map((m) => (
            <label key={m.id} className="flex items-center gap-3 py-2 text-ink">
              <input
                type="checkbox"
                className="h-5 w-5 accent-[var(--a-600)]"
                checked={picked.includes(m.id)}
                onChange={(e) =>
                  setPicked((p) => (e.target.checked ? [...p, m.id] : p.filter((x) => x !== m.id)))
                }
              />
              <span className="min-w-0 flex-1 truncate">
                {m.who || 'Tú'}
                {m.note && ` · ${m.note}`}
              </span>
              <Money cents={m.cents} className="font-medium" />
            </label>
          ))}
        </div>
        {mine && (
          <Select
            label="Lo tuyo salió de"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            options={accounts.map((a) => ({ value: a.id, label: a.name }))}
          />
        )}
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
          Entra a {g.account?.name ?? 'tu tarjeta, como pago'}.
        </p>
      </div>
    </Sheet>
  );
}
