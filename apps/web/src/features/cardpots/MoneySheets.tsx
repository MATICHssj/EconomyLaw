import { useEffect, useMemo, useState } from 'react';
import {
  formatShortDate,
  isCardCharge,
  LIABILITY_TYPES,
  normalizeText,
  todayISO,
  type CardBreakdown,
  type CardPot,
  type PotSummary,
} from '@fina/core';
import { guessCategory } from '@fina/parser';
import {
  Button,
  Chip,
  EmptyState,
  Input,
  Money,
  MoneyInput,
  Segmented,
  Select,
  Sheet,
} from '@/components/ui';
import { addPotCharge, addPotPayment, assignCharges, matchBank } from '@/lib/cardpots';
import { useData } from '@/stores/data';

/** Anotar un abono: quién, cuánto y por dónde llegó. */
export function PaymentSheet({
  summary,
  open,
  onClose,
}: {
  summary: PotSummary;
  open: boolean;
  onClose: () => void;
}) {
  const { pot, members, byCard } = summary;
  const accounts = useData((s) => s.data.accounts);
  const cards = accounts.filter((a) => a.type === 'credit' && !a.archived);
  const mine = accounts.filter((a) => !a.archived && !LIABILITY_TYPES.has(a.type));
  const [who, setWho] = useState('');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayISO());
  const [route, setRoute] = useState('');
  const [cardId, setCardId] = useState('');
  const row = members.find((m) => m.member.id === who) ?? members[0]!;

  const pick = (id: string) => {
    const m = members.find((x) => x.member.id === id) ?? members[0]!;
    setWho(m.member.id);
    setAmount(Math.max(0, m.owesCents));
    setRoute('');
  };
  useEffect(() => {
    if (!open) return;
    pick((members.find((m) => m.owesCents > 0) ?? members[0]!).member.id);
    setDate(todayISO());
    const biggest = Object.entries(byCard).sort((a, b) => b[1] - a[1])[0]?.[0];
    setCardId(biggest ?? pot.accountId ?? cards[0]?.id ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const me = row.member.isMe;
  const toMe = !me && !!route;
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Anotar abono"
      focusFirstField={false}
      footer={
        <Button
          block
          disabled={!amount || (!toMe && !cardId)}
          onClick={async () => {
            await addPotPayment({
              pot,
              member: row.member,
              cardId: cardId || null,
              amountCents: amount,
              date,
              ...(route ? (me ? { fromAccountId: route } : { toAccountId: route }) : {}),
            });
            onClose();
          }}
        >
          Guardar abono
        </Button>
      }
    >
      <div className="space-y-4">
        {members.length > 1 && (
          <div>
            <p className="mb-1.5 text-sm font-medium text-ink">¿Quién abonó?</p>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => (
                <Chip
                  key={m.member.id}
                  active={m.member.id === row.member.id}
                  onClick={() => pick(m.member.id)}
                >
                  {m.member.isMe ? 'Yo' : m.member.name}
                </Chip>
              ))}
            </div>
          </div>
        )}
        <MoneyInput
          label="¿Cuánto?"
          value={amount}
          onChange={setAmount}
          hint={row.owesCents > 0 ? 'Puse lo que falta; cámbialo si abonó menos.' : undefined}
        />
        <Select
          label={me ? '¿De qué cuenta salió?' : '¿A dónde llegó el dinero?'}
          value={route}
          onChange={(e) => setRoute(e.target.value)}
          options={[
            { value: '', label: me ? 'No la tengo en Fina' : 'Directo a la tarjeta' },
            ...mine.map((a) => ({ value: a.id, label: me ? a.name : `Me lo dio a mí: ${a.name}` })),
          ]}
        />
        {toMe && (
          <p className="text-xs text-muted">
            {row.member.name} ya no lo debe. Como el dinero lo tienes tú, ahora te toca a ti pagarlo
            a la tarjeta.
          </p>
        )}
        {!toMe && cards.length > 1 && (
          <Select
            label="¿A qué tarjeta?"
            value={cardId}
            onChange={(e) => setCardId(e.target.value)}
            options={cards.map((c) => ({ value: c.id, label: c.name }))}
          />
        )}
        <Input
          label="Fecha"
          type="date"
          value={date}
          onChange={(e) => e.target.value && setDate(e.target.value)}
        />
      </div>
    </Sheet>
  );
}

/** Agregar compras: una nueva o varias que ya están anotadas. */
export function ChargesSheet({
  pot,
  open,
  onClose,
}: {
  pot: CardPot;
  open: boolean;
  onClose: () => void;
}) {
  const accounts = useData((s) => s.data.accounts);
  const txs = useData((s) => s.data.transactions);
  const cards = accounts.filter((a) => a.type === 'credit' && !a.archived);
  const [mode, setMode] = useState<'pick' | 'new'>('pick');
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [what, setWhat] = useState('');
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState(todayISO());
  const [cardId, setCardId] = useState('');
  const free = useMemo(
    () =>
      txs
        .filter((t) => !t.cardPotId && isCardCharge(t, accounts) && t.categoryId !== 'adjustment')
        .sort((a, b) => b.date.localeCompare(a.date)),
    [txs, accounts],
  );
  useEffect(() => {
    if (!open) return;
    setMode(free.length ? 'pick' : 'new');
    setQ('');
    setPicked([]);
    setWhat('');
    setAmount(0);
    setDate(todayISO());
    setCardId(pot.accountId ?? cards[0]?.id ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const nq = normalizeText(q);
  const found = free.filter((t) =>
    normalizeText(`${t.description} ${t.merchant ?? ''}`).includes(nq),
  );
  const list = found.slice(0, 60);
  const nameOf = (id: string | null) => accounts.find((a) => a.id === id)?.name ?? '';

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`Compras de ${pot.name}`}
      focusFirstField={false}
      footer={
        mode === 'pick' ? (
          <Button
            block
            disabled={!picked.length}
            onClick={async () => {
              await assignCharges(picked, pot);
              onClose();
            }}
          >
            Agregar {picked.length || ''} {picked.length === 1 ? 'compra' : 'compras'}
          </Button>
        ) : (
          <Button
            block
            disabled={!amount || !cardId}
            onClick={async () => {
              await addPotCharge({
                pot,
                cardId,
                amountCents: amount,
                description: what.trim() || pot.name,
                categoryId:
                  guessCategory(what, 'expense')?.categoryId ?? (pot.tripId ? 'travel' : 'review'),
                date,
              });
              onClose();
            }}
          >
            Guardar compra
          </Button>
        )
      }
    >
      <div className="space-y-4">
        <Segmented
          label="Cómo agregar"
          value={mode}
          onChange={setMode}
          options={[
            { value: 'pick', label: 'Ya anotadas' },
            { value: 'new', label: 'Compra nueva' },
          ]}
        />
        {mode === 'pick' ? (
          free.length === 0 ? (
            <EmptyState
              emoji="i:check"
              title="No hay compras sin repartir"
              text="Anota una compra nueva."
            />
          ) : (
            <>
              <Input
                label="Buscar"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Ej. vuelo, súper"
              />
              <ul className="divide-y divide-line">
                {list.map((t) => (
                  <li key={t.id}>
                    <label className="flex items-center gap-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={picked.includes(t.id)}
                        onChange={(e) =>
                          setPicked((p) =>
                            e.target.checked ? [...p, t.id] : p.filter((x) => x !== t.id),
                          )
                        }
                        className="h-5 w-5 shrink-0 accent-[var(--a-600)]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-ink">{t.description}</span>
                        <span className="block truncate text-xs text-muted">
                          {formatShortDate(t.date)} · {nameOf(t.accountId)}
                        </span>
                      </span>
                      <Money cents={t.amountMxnCents} className="font-semibold text-ink" />
                    </label>
                  </li>
                ))}
              </ul>
              {found.length > list.length && (
                <p className="text-xs text-muted">
                  Hay {found.length - list.length} más: usa el buscador.
                </p>
              )}
            </>
          )
        ) : (
          <>
            <MoneyInput label="¿Cuánto?" value={amount} onChange={setAmount} />
            <Input
              label="¿Qué compraron?"
              value={what}
              maxLength={120}
              onChange={(e) => setWhat(e.target.value)}
            />
            <Select
              label="¿Con qué tarjeta?"
              value={cardId}
              onChange={(e) => setCardId(e.target.value)}
              options={
                cards.length
                  ? cards.map((c) => ({ value: c.id, label: c.name }))
                  : [{ value: '', label: 'Primero agrega una tarjeta' }]
              }
            />
            <Input
              label="Fecha"
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
          </>
        )}
      </div>
    </Sheet>
  );
}

/** Comparar con la app del banco hasta que la diferencia sea $0. */
export function MatchSheet({ card, onClose }: { card: CardBreakdown | null; onClose: () => void }) {
  const [bank, setBank] = useState(0);
  const id = card?.account.id;
  useEffect(() => {
    if (card) setBank(Math.max(0, card.owedCents));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  if (!card) return null;
  const diff = bank - card.owedCents;
  return (
    <Sheet
      open
      onClose={onClose}
      title={`Cuadrar ${card.account.name}`}
      footer={
        <Button
          block
          disabled={!diff}
          onClick={async () => {
            await matchBank(card.account.id, bank, -card.owedCents);
            onClose();
          }}
        >
          {diff ? 'Anotar la diferencia' : 'Todo cuadra'}
        </Button>
      }
    >
      <div className="space-y-4">
        <MoneyInput
          label="Saldo que ves en la app de tu banco"
          value={bank}
          onChange={setBank}
          hint="Lo que debes en total, no solo el pago del mes."
        />
        <dl className="space-y-1.5 rounded-xl bg-surface-2 p-3 text-sm">
          <div className="flex justify-between gap-2">
            <dt className="text-muted">En Fina debes</dt>
            <dd>
              <Money cents={card.owedCents} className="font-semibold text-ink" />
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className="text-muted">Diferencia</dt>
            <dd>
              <Money cents={Math.abs(diff)} className="font-semibold text-ink" />
            </dd>
          </div>
        </dl>
        {diff !== 0 && (
          <p className="text-sm text-muted">
            {diff > 0
              ? 'El banco tiene más: quizá falta anotar una compra. Si la encuentras, anótala con su nombre; si no, guarda la diferencia.'
              : 'El banco tiene menos: quizá falta anotar un abono. Si lo encuentras, anótalo; si no, guarda la diferencia.'}
          </p>
        )}
      </div>
    </Sheet>
  );
}
