import { useMemo, useState } from 'react';
import { ArrowLeftRight, ArrowRight } from 'lucide-react';
import {
  addDays,
  bankDashboard,
  FLOW_KIND_LABEL,
  formatShortDate,
  LIABILITY_TYPES,
  monthEnd,
  monthKey,
  monthStart,
  addMonthsKey,
  type BankGroup,
} from '@fina/core';
import { AccountIcon } from '@/components/icons';
import {
  Button,
  Card,
  CardTitle,
  EmptyState,
  ListItem,
  Money,
  PageHeader,
  Segmented,
  Tip,
} from '@/components/ui';
import { MoveMoneySheet } from './MoveMoneySheet';
import { QuickAccount } from './QuickAccount';
import { useFinance, useToday } from '@/lib/finance';
import { useDocs, type WithSpace } from '@/stores/data';
import { SpaceSwitcher } from '@/features/household/SpaceSwitcher';

type Period = '30d' | 'month' | 'last';

/**
 * Tus bancos: cuánto tienes en cada banco o app (BBVA, Nu, Mercado Pago,
 * efectivo…) y lo que mueves de uno a otro.
 */
export default function BanksPage() {
  const accounts = useDocs('accounts');
  const txs = useDocs('transactions');
  const goals = useDocs('goals');
  const f = useFinance();
  const today = useToday();
  const [period, setPeriod] = useState<Period>('30d');
  const [moving, setMoving] = useState(false);
  const [allFlows, setAllFlows] = useState(false);

  const range = useMemo(() => {
    const mk = monthKey(today);
    if (period === 'month') return { from: monthStart(mk), to: today };
    if (period === 'last') {
      const prev = addMonthsKey(mk, -1);
      return { from: monthStart(prev), to: monthEnd(prev) };
    }
    return { from: addDays(today, -29), to: today };
  }, [period, today]);

  const d = useMemo(
    () =>
      bankDashboard({
        accounts,
        transactions: txs,
        balances: f.balances,
        goals,
        ...range,
      }),
    [accounts, txs, f.balances, goals, range],
  );
  const flows = allFlows ? d.flows : d.flows.slice(0, 6);
  const withMoney = d.groups.filter((g) => g.haveCents > 0);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Tus bancos"
        subtitle="Cuánto tienes en cada banco o app y lo que mueves entre ellos."
        back
        actions={
          accounts.length > 1 ? (
            <Button size="sm" onClick={() => setMoving(true)}>
              <ArrowLeftRight className="h-4 w-4" aria-hidden /> Mover
            </Button>
          ) : undefined
        }
      />
      <SpaceSwitcher />

      {accounts.length === 0 ? (
        <EmptyState
          emoji="i:bank"
          title="Agrega tus cuentas"
          text="Tu débito, tu tarjeta, Mercado Pago, el efectivo… Aquí verás cuánto tienes en cada uno."
        />
      ) : (
        <>
          <Card className="space-y-3">
            <div>
              <p className="text-sm text-muted">Tienes en total</p>
              <Money cents={d.haveCents} className="text-3xl font-bold text-ink" />
              <p className="text-sm text-muted">
                en {d.groups.length} {d.groups.length === 1 ? 'banco o app' : 'bancos y apps'}
                {d.owedCents > 0 && (
                  <>
                    {' · '}debes <Money cents={d.owedCents} className="font-semibold text-ink" /> en
                    tarjetas
                  </>
                )}
              </p>
            </div>
            {withMoney.length > 1 && d.haveCents > 0 && (
              <>
                <div
                  className="flex h-3 overflow-hidden rounded-full bg-surface-2"
                  role="img"
                  aria-label={`Cómo se reparte tu dinero: ${withMoney
                    .map((g) => `${g.name} ${Math.round((g.haveCents / d.haveCents) * 100)} %`)
                    .join(', ')}`}
                >
                  {withMoney.map((g) => (
                    <div
                      key={g.key}
                      style={{
                        width: `${(g.haveCents / d.haveCents) * 100}%`,
                        backgroundColor: g.color,
                      }}
                      className="h-full border-r-2 border-surface last:border-r-0"
                    />
                  ))}
                </div>
                <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                  {withMoney.map((g) => (
                    <li key={g.key} className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: g.color }}
                        aria-hidden
                      />
                      <span className="truncate text-muted">{g.name}</span>
                      <span className="ml-auto font-semibold text-ink">
                        {Math.round((g.haveCents / d.haveCents) * 100)} %
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Card>

          <Segmented<Period>
            label="Periodo"
            value={period}
            onChange={setPeriod}
            options={[
              { value: '30d', label: '30 días' },
              { value: 'month', label: 'Este mes' },
              { value: 'last', label: 'Mes pasado' },
            ]}
          />

          <Card className="p-2">
            <div className="flex items-baseline justify-between gap-2 px-2 pt-1 pb-2">
              <CardTitle>Entre tus cuentas</CardTitle>
              {d.movedCents > 0 && (
                <Money cents={d.movedCents} className="text-sm font-semibold text-muted" />
              )}
            </div>
            {flows.length === 0 ? (
              <p className="px-2 pb-2 text-sm text-muted">
                En este periodo no moviste dinero de una cuenta a otra.
              </p>
            ) : (
              <ul>
                {flows.map((fl) => (
                  <li
                    key={`${fl.fromAccountId}>${fl.toAccountId ?? fl.toName}`}
                    className="flex items-center gap-3 rounded-xl px-2 py-2.5"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-2 text-muted">
                      <ArrowLeftRight className="h-5 w-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-ink">{fl.fromName}</p>
                      <p className="flex min-w-0 items-center gap-1 font-medium text-ink">
                        <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-label="a" />
                        <span className="truncate">{fl.toName}</span>
                      </p>
                      <p className="text-xs text-muted">
                        {FLOW_KIND_LABEL[fl.kind]} · {fl.count} {fl.count === 1 ? 'vez' : 'veces'} ·{' '}
                        {formatShortDate(fl.lastDate)}
                      </p>
                    </div>
                    <Money cents={fl.amountCents} className="font-semibold text-ink" />
                  </li>
                ))}
              </ul>
            )}
            {d.flows.length > 6 && (
              <Button variant="ghost" size="sm" block onClick={() => setAllFlows((v) => !v)}>
                {allFlows ? 'Ver menos' : `Ver los ${d.flows.length}`}
              </Button>
            )}
          </Card>

          {d.groups.map((g) => (
            <BankCard key={g.key} group={g} />
          ))}

          <Tip emoji="i:bank">
            Si algo no cuadra con la app de tu banco, entra a la cuenta y toca “Ajustar saldo”: Fina
            anota la diferencia sin que tengas que buscarla.
          </Tip>
        </>
      )}
      <MoveMoneySheet open={moving} onClose={() => setMoving(false)} />
    </div>
  );
}

function BankCard({ group: g }: { group: BankGroup }) {
  const stats = [
    { label: 'Te entró', cents: g.inCents },
    { label: 'Utilizado', cents: g.spentCents },
    { label: 'Llegó de tus otras cuentas', cents: g.movedInCents },
    { label: 'Mandaste a otras cuentas', cents: g.movedOutCents },
  ].filter((s) => s.cents > 0);
  return (
    <Card className="p-2" aria-label={g.name}>
      <div className="flex items-center gap-3 px-2 pt-1 pb-2">
        <span
          className="h-3 w-3 shrink-0 rounded-full"
          style={{ backgroundColor: g.color }}
          aria-hidden
        />
        <h2 className="min-w-0 flex-1 truncate font-semibold text-ink">{g.name}</h2>
        <div className="text-right">
          {(g.haveCents !== 0 || g.owedCents === 0) && (
            <Money cents={g.haveCents} className="font-bold text-ink" />
          )}
          {g.owedCents > 0 && (
            <div className="text-xs text-muted">
              debes <Money cents={g.owedCents} className="font-semibold text-ink" />
            </div>
          )}
        </div>
      </div>
      {stats.length > 0 && (
        <dl className="mx-2 mb-2 grid grid-cols-2 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl bg-surface-2 px-3 py-2">
              <dt className="text-xs text-muted">{s.label}</dt>
              <dd>
                <Money cents={s.cents} className="text-sm font-semibold text-ink" />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {g.accounts.map(({ account: a, balanceCents }) => (
        <div key={a.id} className="flex items-center">
          <ListItem
            className="min-w-0 flex-1"
            to={`/cuentas/${a.id}`}
            icon={<AccountIcon account={a} />}
            title={a.name}
            subtitle={a.archived ? 'Archivada' : undefined}
            right={
              LIABILITY_TYPES.has(a.type) ? (
                <div className="text-right">
                  <Money cents={Math.max(0, -balanceCents)} className="font-semibold text-ink" />
                  <div className="text-xs text-muted">debes</div>
                </div>
              ) : (
                <Money cents={balanceCents} className="font-semibold text-ink" />
              )
            }
          />
          <QuickAccount account={a as WithSpace<typeof a>} className="shrink-0" />
        </div>
      ))}
    </Card>
  );
}
