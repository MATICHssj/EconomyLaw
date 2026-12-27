import { useMemo, useState } from 'react';
import {
  addMonthsKey,
  couplePanorama,
  formatMonthKey,
  monthEnd,
  monthKey,
  monthStart,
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
} from '@/components/ui';
import { useCardPots } from '@/lib/cardpots';
import { useToday } from '@/lib/finance';
import { useData } from '@/stores/data';
import { usePartner } from './usePartner';

type Row = { key: keyof Omit<PersonMoney, 'uid' | 'name'>; label: string; hint: string };
const MONTH_ROWS: Row[] = [
  { key: 'earnedCents', label: 'Ganó', hint: 'Lo que entró a sus cuentas.' },
  { key: 'spentCents', label: 'Gastó', hint: 'Lo suyo más su parte de lo de los dos.' },
  { key: 'paidCents', label: 'Pagó', hint: 'Lo que salió de su bolsa, aunque fuera para los dos.' },
];
const NOW_ROWS: Row[] = [
  { key: 'haveCents', label: 'Tiene', hint: 'Cuentas y efectivo.' },
  { key: 'investedCents', label: 'Invertido', hint: 'Inversiones.' },
  { key: 'cardsCents', label: 'Debe en tarjetas', hint: 'Lo que le toca pagar.' },
];

/** Yo, mi pareja y los dos: cada quien lleva lo suyo y aquí se junta. */
export default function CouplePage() {
  const { household, uid, partner } = usePartner();
  const accounts = useData((s) => s.data.accounts);
  const transactions = useData((s) => s.data.transactions);
  const investments = useData((s) => s.data.investments);
  const cards = useCardPots();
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
          })
        : null,
    [household, uid, accounts, cards, transactions, investments, month],
  );
  if (!d || !partner || !household)
    return (
      <div className="space-y-4">
        <PageHeader title="Yo, mi pareja y los dos" back />
        <EmptyState
          emoji="i:people"
          title="Primero activen el modo pareja"
          text="Cada quien lleva su dinero como quiera y aquí ven lo de cada uno y lo de los dos juntos."
          action={<LinkButton to="/hogar">Activar modo pareja</LinkButton>}
        />
      </div>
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
            <dd>
              <Money cents={single[r.key]} className="font-bold text-ink" />
            </dd>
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
                    Gastó: 'Gastaron',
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
                    <Money cents={p[r.key]} className="shrink-0 text-ink" />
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
      <PageHeader
        title="Yo, mi pareja y los dos"
        subtitle="Cada quien lleva lo suyo; aquí se junta."
        back
      />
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
      {household.local ? (
        !partnerOwns && (
          <Tip>
            Para ver lo de {partner.name}, abre sus cuentas y tarjetas en Cuentas → Editar y elige{' '}
            <b>De {partner.name}</b> en “¿De quién es?”.
          </Tip>
        )
      ) : (
        <Tip>
          Lo personal de {partner.name} es privado: aquí solo entra lo tuyo y lo que comparten.
        </Tip>
      )}
    </div>
  );
}
