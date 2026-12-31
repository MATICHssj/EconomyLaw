import { Fragment, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ChevronRight, Plus, Scale, Send, SlidersHorizontal } from 'lucide-react';
import {
  cardPartsOf,
  owesMessage,
  type CardBreakdown,
  type CardPart,
  type PotSummary,
} from '@fina/core';
import {
  Button,
  Card,
  CardTitle,
  EmptyState,
  LinkButton,
  Money,
  PageHeader,
  ProgressBar,
  Sheet,
  Tip,
} from '@/components/ui';
import { AccountIcon } from '@/components/icons';
import { OwnerLabel } from '@/features/household/OwnerField';
import { useCardPots } from '@/lib/cardpots';
import { shareText } from '@/lib/share';
import { useData } from '@/stores/data';
import { CardWays } from './CardWays';
import { WhereCard } from './WhereCard';
import { MatchSheet } from './MoneySheets';
import { ImportPots } from './ImportPots';
import { PotSheet } from './PotSheet';
import { SetAsideCard } from './SetAsideCard';

const potPath = (id: string) => `/tarjetas/quien-debe/${id}`;

/**
 * ¿Quién debe qué?: el banco da un saldo por tarjeta; aquí se ve de quién es cada peso,
 * por tarjeta, por persona y por cosa.
 */
export default function CardPotsPage() {
  const o = useCardPots();
  const saved = useData((x) => x.settings.cardParts);
  const [adding, setAdding] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [matching, setMatching] = useState<CardBreakdown | null>(null);
  const [showDone, setShowDone] = useState(false);
  const active = o.pots.filter((p) => !p.pot.archived);
  const done = o.pots.filter((p) => p.pot.archived);

  if (!o.cards.length)
    return (
      <div className="space-y-4">
        <PageHeader title="¿Quién debe qué?" back />
        <EmptyState
          emoji="i:card"
          title="Primero agrega tu tarjeta"
          text="Con el saldo de tu tarjeta podrás repartir de quién es cada compra."
          action={<LinkButton to="/tarjetas">Ir a Tus tarjetas</LinkButton>}
        />
      </div>
    );

  const parts = cardPartsOf(saved);
  const splits = parts.some((x) => x === 'people' || x === 'pots');
  const sections: Record<CardPart, () => ReactNode> = {
    where: () => o.money.map((g) => <WhereCard key={g.cards[0]!.id} group={g} cards={o.cards} />),
    aside: () =>
      parts.includes('where') ? null : <SetAsideCard cards={o.cards} setAsides={o.setAsides} />,
    people: () => (
      <>
        {o.people.length > 0 && (
          <Card>
            <CardTitle>Por persona</CardTitle>
            <ul className="divide-y divide-line">
              {o.people.map((p) => (
                <li key={p.key} className="py-2.5">
                  <div className="flex justify-between gap-3">
                    <span className="min-w-0 truncate font-medium text-ink">
                      {p.isMe ? 'Tú (de lo repartido)' : p.name}
                    </span>
                    <Money cents={Math.abs(p.cents)} className="font-bold text-ink" />
                  </div>
                  {!p.isMe && p.cents > 0 && (
                    <button
                      type="button"
                      aria-label={`Mandarle la cuenta a ${p.name}`}
                      onClick={() => shareText(owesMessage(p))}
                      className="float-right -mr-2 inline-flex min-h-9 items-center gap-1.5 px-2 text-sm font-semibold text-accent-700"
                    >
                      <Send className="h-4 w-4" aria-hidden /> Mandar cuenta
                    </button>
                  )}
                  <p className="text-xs text-muted">
                    {p.cents < 0 && 'Pagó de más · '}
                    {p.items.map((i, n) => (
                      <span key={i.potId}>
                        {n > 0 && ' · '}
                        <Link to={potPath(i.potId)} className="underline-offset-2 hover:underline">
                          {i.name} <Money cents={i.cents} />
                        </Link>
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </>
    ),
    pots: () => (
      <>
        {active.length > 0 && (
          <Card>
            <CardTitle>Personas y cosas</CardTitle>
            <PotList pots={active} />
          </Card>
        )}

        {done.length > 0 && (
          <Card>
            <button
              type="button"
              className="w-full text-left text-sm font-semibold text-accent-700"
              aria-expanded={showDone}
              onClick={() => setShowDone((v) => !v)}
            >
              {showDone ? 'Ocultar' : 'Ver'} lo ya terminado ({done.length})
            </button>
            {showDone && <PotList pots={done} />}
          </Card>
        )}
      </>
    ),
    cards: () => (
      <>
        <h2 className="px-1 font-semibold text-ink">Por tarjeta</h2>
        {o.cards.map((c) => (
          <CardBlock key={c.account.id} card={c} onMatch={() => setMatching(c)} />
        ))}
      </>
    ),
    import: () => <ImportPots />,
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="¿Quién debe qué?"
        subtitle="El saldo de tus tarjetas, repartido entre personas y cosas."
        back
        actions={
          <Button size="sm" onClick={() => setAdding(true)}>
            <Plus className="h-4 w-4" /> Agregar
          </Button>
        }
      />
      <Card className="space-y-3">
        <div>
          <p className="text-sm text-muted">Se debe en todas tus tarjetas</p>
          <Money cents={o.owedCents} className="text-3xl font-bold text-ink" />
        </div>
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
      </Card>

      <Button block variant="secondary" onClick={() => setChoosing(true)}>
        <SlidersHorizontal className="h-4 w-4" aria-hidden /> Cómo llevo mis tarjetas
      </Button>

      {!o.pots.length && splits && (
        <EmptyState
          emoji="i:people"
          title="Reparte el saldo de tu tarjeta"
          text="Agrega a una persona (tu pareja, un hijo) o algo que pagan entre varios (un viaje, un seguro). Fina te dice cuánto ha abonado y cuánto le falta a cada quien."
          action={<Button onClick={() => setAdding(true)}>Agregar el primero</Button>}
        />
      )}

      {parts.map((id) => (
        <Fragment key={id}>{sections[id]()}</Fragment>
      ))}
      <Tip>
        Una vez al mes compara cada tarjeta con la app de tu banco en <b>Cuadrar</b>. Cuando la
        diferencia es $0, sabes que no falta nada por anotar.
      </Tip>
      <Sheet
        open={choosing}
        onClose={() => setChoosing(false)}
        title="Cómo llevo mis tarjetas"
        focusFirstField={false}
        footer={
          <Button block onClick={() => setChoosing(false)}>
            Listo
          </Button>
        }
      >
        <CardWays />
      </Sheet>
      <PotSheet open={adding} onClose={() => setAdding(false)} />
      <MatchSheet card={matching} onClose={() => setMatching(null)} />
    </div>
  );
}

function PotList({ pots }: { pots: PotSummary[] }) {
  return (
    <ul className="divide-y divide-line">
      {pots.map((s) => (
        <li key={s.pot.id}>
          <Link to={potPath(s.pot.id)} className="block py-2.5">
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ink">{s.pot.name}</span>
                <span className="block text-xs text-muted">
                  Abonado <Money cents={s.paidCents} /> de <Money cents={s.totalCents} />
                </span>
              </span>
              <span className="text-right">
                <Money cents={Math.abs(s.owedCents)} className="block font-bold text-ink" />
                <span className="block text-xs text-muted">
                  {s.owedCents > 0 ? 'falta' : s.owedCents < 0 ? 'de más' : 'pagado'}
                </span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
            </div>
            {s.totalCents > 0 && (
              <ProgressBar
                className="mt-1.5"
                value={Math.min(100, (s.paidCents / s.totalCents) * 100)}
              />
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CardBlock({ card: c, onMatch }: { card: CardBreakdown; onMatch: () => void }) {
  return (
    <Card aria-label={c.account.name}>
      <div className="flex items-center gap-3">
        <AccountIcon account={c.account} />
        <Link to={`/cuentas/${c.account.id}`} className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink">
            {c.account.name}
            <OwnerLabel ownerUid={c.account.ownerUid} />
          </span>
          {c.account.purpose && (
            <span className="block truncate text-xs text-muted">{c.account.purpose}</span>
          )}
        </Link>
        <div className="text-right">
          <Money cents={Math.max(0, c.owedCents)} className="font-bold text-ink" />
          <p className="text-xs text-muted">se debe</p>
        </div>
      </div>
      <dl className="mt-3 space-y-1.5 text-sm">
        {c.parts.map((x) => (
          <div key={x.pot.id} className="flex justify-between gap-3">
            <dt className="min-w-0 truncate">
              <Link to={potPath(x.pot.id)} className="text-ink underline-offset-2 hover:underline">
                {x.pot.name}
              </Link>
            </dt>
            <dd>
              <Money cents={x.cents} className="font-medium text-ink" />
            </dd>
          </div>
        ))}
        {c.restCents >= 0 ? (
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Tuyo o sin repartir</dt>
            <dd>
              <Money cents={c.restCents} className="font-medium text-ink" />
            </dd>
          </div>
        ) : (
          <p className="rounded-xl bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
            Repartiste <Money cents={-c.restCents} className="font-semibold" /> más de lo que se
            debe: quizá falta anotar de quién fue un abono.
          </p>
        )}
      </dl>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
        <p className="text-xs text-muted">
          {c.limitCents > 0 && (
            <>
              Disponible <Money cents={c.availableCents} className="font-semibold text-ink" /> de{' '}
              <Money cents={c.limitCents} />
            </>
          )}
        </p>
        <Button
          size="sm"
          variant="soft"
          onClick={onMatch}
          aria-label={`Cuadrar ${c.account.name} con el banco`}
        >
          <Scale className="h-4 w-4" aria-hidden /> Cuadrar
        </Button>
      </div>
    </Card>
  );
}
