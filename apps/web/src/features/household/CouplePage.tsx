import { useMemo, useState } from 'react';
import {
  addMonthsKey,
  couplePanorama,
  formatMonthKey,
  monthEnd,
  monthKey,
  monthStart,
  type CoupleShare,
  type PersonMoney,
} from '@fina/core';
import {
  Card,
  CardTitle,
  EmptyState,
  LinkButton,
  Money,
  PageHeader,
  Segmented,
  Tip,
  Toggle,
} from '@/components/ui';
import { useCardPots } from '@/lib/cardpots';
import { useToday } from '@/lib/finance';
import { useData } from '@/stores/data';
import { usePartner } from './usePartner';

type Row = { key: keyof Omit<PersonMoney, 'uid' | 'name'>; label: string; hint: string };
const MONTH_ROWS: Row[] = [
  { key: 'earnedCents', label: 'Ganó', hint: 'Lo que entró a sus cuentas.' },
  { key: 'spentCents', label: 'Utilizó', hint: 'Lo suyo más su parte de lo de los dos.' },
  { key: 'paidCents', label: 'Pagó', hint: 'Lo que salió de su bolsa, aunque fuera para los dos.' },
];
const NOW_ROWS: Row[] = [
  { key: 'haveCents', label: 'Tiene', hint: 'Cuentas y efectivo.' },
  { key: 'investedCents', label: 'Invertido', hint: 'Inversiones.' },
  { key: 'cardsCents', label: 'Debe en tarjetas', hint: 'Lo que le toca pagar.' },
];

/** La misma vista del panel Pareja de Inicio, en su propia pantalla. */
export default function CouplePage() {
  return (
    <div className="space-y-4">
      <PageHeader
        title="Yo, mi pareja y los dos"
        subtitle="Cada quien lleva lo suyo; aquí se junta."
        back
      />
      <CouplePanel />
    </div>
  );
}

const SHARE_OPTIONS: Array<{ key: keyof CoupleShare; label: string; hint: string }> = [
  { key: 'earned', label: 'Cuánto gano', hint: 'El total que te entró en el mes.' },
  { key: 'spent', label: 'Cuánto gasto y pago', hint: 'Solo el total, no en qué.' },
  { key: 'have', label: 'Cuánto tengo e invierto', hint: 'La suma, no cada cuenta.' },
  { key: 'cards', label: 'Cuánto debo en tarjetas', hint: 'El nombre y el saldo de cada una.' },
];

/** Dos cuentas: cada quien decide qué totales suyos ve la otra persona. */
function ShareCard({ partnerName }: { partnerName: string }) {
  const share = useData((s) => s.settings.coupleShare);
  const update = useData((s) => s.updateSettings);
  return (
    <Card className="space-y-3">
      <CardTitle>Qué ve {partnerName} de lo tuyo</CardTitle>
      <p className="text-sm text-muted">
        Solo totales de este mes y el pasado. Tus movimientos personales nunca se comparten.
      </p>
      {SHARE_OPTIONS.map((o) => (
        <Toggle
          key={o.key}
          label={o.label}
          description={o.hint}
          checked={share[o.key]}
          onChange={(v) => void update({ coupleShare: { ...share, [o.key]: v } })}
        />
      ))}
    </Card>
  );
}

const SHARE_OF: Record<Row['key'], keyof CoupleShare> = {
  earnedCents: 'earned',
  spentCents: 'spent',
  paidCents: 'spent',
  haveCents: 'have',
  investedCents: 'have',
  cardsCents: 'cards',
};

/** Panel Pareja: lo que gana, gasta, tiene y debe cada quien, y los dos juntos. */
export function CouplePanel() {
  const { household, uid, partner } = usePartner();
  const accounts = useData((s) => s.data.accounts);
  const transactions = useData((s) => s.data.transactions);
  const investments = useData((s) => s.data.investments);
  const cards = useCardPots();
  const summaries = useData((s) => s.summaries);
  const today = useToday();
  const [view, setView] = useState<string>('both');
  const [last, setLast] = useState(false);
  const month = last ? addMonthsKey(monthKey(today), -1) : monthKey(today);
  const d = useMemo(
    () =>
      household && uid
        ? couplePanorama({
            household,
            meUid: uid,
            accounts,
            balances: cards.balances,
            transactions,
            investments,
            cards,
            from: monthStart(month),
            to: monthEnd(month),
            month,
            summaries: summaries ?? [],
          })
        : null,
    [household, uid, accounts, cards, transactions, investments, month, summaries],
  );
  if (!d || !partner || !household)
    return (
      <EmptyState
        emoji="i:people"
        title={household ? 'Falta que se una tu pareja' : 'Primero activen el modo pareja'}
        text={
          household
            ? 'Mándale tu código de invitación. Entra con su cuenta en su teléfono y aquí ven lo de los dos.'
            : 'Cada quien lleva su dinero como quiera y aquí ven lo de cada uno y lo de los dos juntos.'
        }
        action={
          <LinkButton to="/hogar">
            {household ? 'Invitar a mi pareja' : 'Activar modo pareja'}
          </LinkButton>
        }
      />
    );
  const partnerSummary = summaries?.find((s) => s.uid === partner.uid);
  /** Lo personal de tu pareja que no está en este teléfono y no comparte. */
  const partial = (p: PersonMoney, key: Row['key']) =>
    p.uid === partner.uid &&
    (household.local ? !!household.perPhone : !partnerSummary?.shares.includes(SHARE_OF[key]));
  const anyPartial = [...MONTH_ROWS, ...NOW_ROWS].some((r) =>
    d.people.some((p) => partial(p, r.key)),
  );
  const amount = (p: PersonMoney, key: Row['key'], className: string) =>
    partial(p, key) && p[key] === 0 ? (
      <span className="shrink-0 text-xs text-muted">sin datos</span>
    ) : (
      <span className={className}>
        <Money cents={p[key]} />
        {partial(p, key) && '*'}
      </span>
    );
  const name = (p: PersonMoney) => (p.uid === uid ? 'Tú' : p.name);
  const single = d.people.find((p) => p.uid === view);
  const partnerOwns = accounts.some((a) => a.ownerUid === partner.uid);

  const table = (rows: Row[]) =>
    single ? (
      <dl className="space-y-3">
        {rows.map((r) => (
          <div key={r.key} className="flex items-start justify-between gap-3">
            <dt>
              <span className="font-medium text-ink">{r.label}</span>
              <span className="block text-xs text-muted">{r.hint}</span>
            </dt>
            <dd>{amount(single, r.key, 'font-bold text-ink')}</dd>
          </div>
        ))}
      </dl>
    ) : (
      <ul className="space-y-4">
        {rows.map((r) => {
          const max = Math.max(1, ...d.people.map((p) => Math.abs(p[r.key])));
          return (
            <li key={r.key}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-medium text-ink">
                  {{
                    Ganó: 'Ganaron',
                    Utilizó: 'Utilizaron',
                    Pagó: 'Pagaron',
                    Tiene: 'Tienen',
                    'Debe en tarjetas': 'Deben en tarjetas',
                  }[r.label] ?? r.label}
                </span>
                <Money cents={d.together[r.key]} className="font-bold text-ink" />
              </div>
              <ul className="mt-1 space-y-1">
                {d.people.map((p) => (
                  <li key={p.uid} className="flex items-center gap-2 text-sm">
                    <span className="w-16 shrink-0 truncate text-muted">{name(p)}</span>
                    <span
                      className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2"
                      aria-hidden
                    >
                      <span
                        className={`block h-full rounded-full ${p.uid === uid ? 'bg-accent-500' : 'bg-accent-300 dark:bg-accent-800'}`}
                        style={{ width: `${(Math.max(0, p[r.key]) / max) * 100}%` }}
                      />
                    </span>
                    {amount(p, r.key, 'shrink-0 text-ink')}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ul>
    );

  return (
    <div className="space-y-4">
      <Segmented
        label="¿De quién?"
        value={view}
        onChange={setView}
        options={[
          { value: 'both', label: 'Los dos' },
          ...d.people.map((p) => ({ value: p.uid, label: name(p) })),
        ]}
      />
      <Card>
        <CardTitle
          action={
            <button
              type="button"
              className="text-sm font-semibold text-accent-700"
              onClick={() => setLast((v) => !v)}
            >
              {last ? 'Ver este mes' : 'Ver mes pasado'}
            </button>
          }
        >
          {formatMonthKey(month)}
        </CardTitle>
        {table(MONTH_ROWS)}
      </Card>
      <Card>
        <CardTitle>Hoy</CardTitle>
        {table(NOW_ROWS)}
        {d.othersCardsCents > 0 && !single && (
          <p className="mt-3 text-sm text-muted">
            Aparte, otras personas les deben{' '}
            <Money cents={d.othersCardsCents} className="font-semibold text-ink" /> de sus tarjetas.
          </p>
        )}
        <LinkButton to="/tarjetas/quien-debe" size="sm" variant="soft" className="mt-3">
          ¿Quién debe qué en las tarjetas?
        </LinkButton>
      </Card>
      {!!partnerSummary?.cards.length && view !== uid && (
        <Card>
          <CardTitle>Tarjetas de {partner.name}</CardTitle>
          <ul className="space-y-2">
            {partnerSummary.cards.map((c, i) => (
              <li key={i} className="flex justify-between gap-3 text-ink">
                <span className="min-w-0 truncate">{c.name}</span>
                <Money cents={c.owedCents} className="font-semibold" />
              </li>
            ))}
          </ul>
        </Card>
      )}
      {anyPartial && (
        <Tip>
          {household.perPhone ? (
            <>
              * Lo personal de {partner.name} vive en su teléfono. Cuando los dos entren con su
              cuenta, aquí se juntará lo que cada quien elija compartir.
            </>
          ) : (
            <>
              * {partner.name} no comparte ese total: solo cuenta lo que ven los dos. Lo puede
              prender en su teléfono, en este mismo panel.
            </>
          )}
        </Tip>
      )}
      {!household.local && <ShareCard partnerName={partner.name} />}
      {household.local && !household.perPhone && !partnerOwns && (
        <Tip>
          Para ver lo de {partner.name}, abre sus cuentas y tarjetas en Cuentas → Editar y elige{' '}
          <b>De {partner.name}</b> en “¿De quién es?”.
        </Tip>
      )}
    </div>
  );
}
