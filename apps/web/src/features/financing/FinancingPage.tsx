import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Plus } from 'lucide-react';
import {
  FINANCING_INFO,
  LOAN_FREQUENCY_LABELS,
  formatLongDate,
  formatMonthKey,
  planStatus,
  prepaymentEffect,
  financingStatus,
  todayISO,
  type Debt,
} from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import { deleteDoc } from '@/lib/actions';
import { payFinancing, prepayFinancing } from '@/lib/financing';
import { useDocs } from '@/stores/data';
import {
  Badge,
  Button,
  Card,
  CardTitle,
  EmptyState,
  Money,
  MoneyInput,
  PageHeader,
  ProgressBar,
  Select,
  Sheet,
  Stat,
  Tip,
  cx,
} from '@/components/ui';
import { FinancingSheet } from './FinancingSheet';

/** Compras a plazos: auto, casa, compu… y tus MSI en tarjeta, todo en un lugar. */
export default function FinancingPage() {
  const debts = useDocs('debts');
  const plans = useDocs('installmentPlans');
  const accounts = useDocs('accounts');
  const today = todayISO();
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<Debt | null>(null);
  const [prepay, setPrepay] = useState<Debt | null>(null);

  const items = useMemo(
    () =>
      debts
        .filter((d) => d.plan)
        .map((d) => ({ d, st: financingStatus(d.plan!, today) }))
        .sort(
          (a, b) =>
            Number(a.st.done) - Number(b.st.done) ||
            (a.st.next?.date ?? '').localeCompare(b.st.next?.date ?? ''),
        ),
    [debts, today],
  );
  const active = items.filter((x) => !x.st.done);
  const done = items.filter((x) => x.st.done);
  const cardPlans = plans.map((p) => ({ p, st: planStatus(p, today) })).filter((x) => !x.st.done);
  const owed = active.reduce((s, x) => s + x.st.balanceCents, 0);
  const monthly =
    active.reduce((s, x) => {
      const pay = x.st.next?.paymentCents ?? 0;
      const fq = x.d.plan!.frequency;
      return (
        s + (fq === 'weekly' ? Math.round((pay * 52) / 12) : fq === 'biweekly' ? pay * 2 : pay)
      );
    }, 0) + cardPlans.reduce((s, x) => s + x.st.monthlyCents, 0);
  const interestLeft = active.reduce((s, x) => s + x.st.interestLeftCents, 0);
  const accountName = (id?: string | null) => accounts.find((a) => a.id === id)?.name;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Compras a plazos"
        subtitle="Auto, casa, compu, celular… lo que pagas en mensualidades."
        back
        actions={
          <Button size="sm" onClick={() => setCreating(true)}>
            <Plus className="h-4 w-4" /> Nueva
          </Button>
        }
      />

      {active.length + cardPlans.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Debes (capital)" value={<Money cents={owed} />} />
          <Stat label="Pagas al mes" value={<Money cents={monthly} />} />
          <Stat label="Intereses que faltan" value={<Money cents={interestLeft} />} />
        </div>
      )}

      {items.length + cardPlans.length === 0 && (
        <EmptyState
          emoji="i:car"
          title="¿Compraste algo a plazos?"
          text="Agrega tu auto, casa, compu o celular a meses: te digo cuánto debes, cuándo pagas, cuánto pagas de intereses y cuánto ahorras si abonas a capital. También sirve para simular antes de comprar."
          action={<Button onClick={() => setCreating(true)}>Agregar o simular</Button>}
        />
      )}

      {active.map(({ d, st }) => {
        const plan = d.plan!;
        const info = FINANCING_INFO[plan.item];
        const overdue = st.overdueCount > 0;
        return (
          <Card key={d.id} className="space-y-3">
            <button
              type="button"
              className="flex w-full items-start gap-3 text-left"
              onClick={() => setDetail(d)}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-surface-2 text-ink/70">
                <EmojiIcon emoji={info.icon} className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{d.name}</span>
                <span className="block text-sm text-muted">
                  Pago {st.paidCount} de {st.totalCount}
                  {plan.lender ? ` · ${plan.lender}` : ''}
                  {plan.annualRate === 0
                    ? ' · sin intereses'
                    : ` · ${Math.round(plan.annualRate * 1000) / 10} % anual`}
                </span>
              </span>
              <span className="text-right">
                <span className="block text-xs text-muted">Debes</span>
                <Money cents={st.balanceCents} className="font-bold text-ink" />
              </span>
            </button>
            <ProgressBar
              value={st.progressPct}
              status="accent"
              label={`Llevas ${st.progressPct} % pagado`}
            />
            {st.next && (
              <div className="flex items-center justify-between gap-2">
                <p className={cx('text-sm', overdue ? 'font-medium text-rose-600' : 'text-muted')}>
                  {overdue
                    ? `${st.overdueCount === 1 ? 'Tienes 1 pago vencido' : `Tienes ${st.overdueCount} pagos vencidos`}`
                    : `Próximo: ${formatLongDate(st.next.date)}`}{' '}
                  · <Money cents={st.next.paymentCents} className="font-semibold text-ink" />
                  {plan.autopay && ' · domiciliado'}
                </p>
                <div className="flex shrink-0 gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => setPrepay(d)}>
                    Abonar
                  </Button>
                  <Button size="sm" variant="soft" onClick={() => void payFinancing(d.id)}>
                    Ya lo pagué
                  </Button>
                </div>
              </div>
            )}
          </Card>
        );
      })}

      {cardPlans.length > 0 && (
        <Card className="space-y-2">
          <CardTitle>A meses en tus tarjetas</CardTitle>
          <ul className="divide-y divide-line">
            {cardPlans.map(({ p, st }) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">{p.description}</span>
                  <span className="text-muted">
                    {st.paidCount} de {p.months} · {accountName(p.accountId) ?? 'tarjeta'}
                  </span>
                </span>
                <span className="text-right">
                  <Money cents={st.monthlyCents} className="font-semibold text-ink" />
                  <span className="block text-xs text-muted">al mes</span>
                </span>
              </li>
            ))}
          </ul>
          <Link to="/tarjetas" className="text-sm font-medium text-accent-700">
            Ver mis tarjetas →
          </Link>
        </Card>
      )}

      {done.length > 0 && (
        <Card className="space-y-1">
          <CardTitle>Ya terminaste de pagar</CardTitle>
          {done.map(({ d }) => (
            <p key={d.id} className="flex items-center gap-2 text-sm text-muted">
              <Badge tone="good">Pagado</Badge> {d.name}
            </p>
          ))}
        </Card>
      )}

      <Tip emoji="i:sparkles">
        <b>Abonar a capital</b> es lo que más te ahorra: cada peso extra baja lo que debes y ya no
        genera intereses. Antes de abonar, pide en tu banco que sea “a reducir plazo”.
      </Tip>

      <FinancingSheet open={creating} onClose={() => setCreating(false)} />
      <DetailSheet debt={detail} onClose={() => setDetail(null)} />
      <PrepaySheet debt={prepay} onClose={() => setPrepay(null)} />
    </div>
  );
}

function DetailSheet({ debt, onClose }: { debt: Debt | null; onClose: () => void }) {
  const [all, setAll] = useState(false);
  const today = todayISO();
  if (!debt?.plan) return null;
  const plan = debt.plan;
  const st = financingStatus(plan, today);
  const rows = all ? st.rows : st.rows.slice(Math.max(0, st.paidCount - 1), st.paidCount + 11);
  return (
    <Sheet open onClose={onClose} title={debt.name} wide>
      <div className="space-y-4">
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div>
            <dt className="text-muted">Precio</dt>
            <dd className="font-semibold text-ink">
              <Money cents={plan.priceCents} />
            </dd>
          </div>
          <div>
            <dt className="text-muted">Enganche</dt>
            <dd className="font-semibold text-ink">
              <Money cents={plan.downPaymentCents} />
            </dd>
          </div>
          <div>
            <dt className="text-muted">Pagos</dt>
            <dd className="font-semibold text-ink">
              {st.totalCount} · {LOAN_FREQUENCY_LABELS[plan.frequency].toLowerCase()}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Tasa</dt>
            <dd className="font-semibold text-ink">
              {plan.annualRate === 0
                ? 'Sin intereses'
                : `${Math.round(plan.annualRate * 1000) / 10} %${plan.ivaOnInterest ? ' + IVA' : ''}`}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Intereses pagados</dt>
            <dd className="font-semibold text-ink">
              <Money cents={st.interestPaidCents} />
            </dd>
          </div>
          <div>
            <dt className="text-muted">Intereses que faltan</dt>
            <dd className="font-semibold text-amber-600 dark:text-amber-400">
              <Money cents={st.interestLeftCents} />
            </dd>
          </div>
        </dl>
        <div className="overflow-x-auto" data-no-swipe>
          <table className="w-full text-right text-xs tabular-nums">
            <thead className="text-muted">
              <tr>
                <th className="py-1 text-left font-medium">#</th>
                <th className="font-medium">Fecha</th>
                <th className="font-medium">Pago</th>
                <th className="font-medium">Capital</th>
                <th className="font-medium">Intereses</th>
                <th className="font-medium">Debes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r) => (
                <tr
                  key={r.n}
                  className={cx(
                    r.n <= st.paidCount ? 'text-muted' : 'text-ink',
                    r.n === st.paidCount + 1 && 'font-semibold',
                  )}
                >
                  <td className="py-1.5 text-left">{r.n}</td>
                  <td>{r.date.split('-').reverse().join('/')}</td>
                  <td>
                    <Money cents={r.paymentCents} />
                  </td>
                  <td>
                    <Money cents={r.principalCents} />
                  </td>
                  <td>
                    <Money cents={r.interestCents} />
                  </td>
                  <td>
                    <Money cents={r.balanceCents} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!all && st.rows.length > rows.length && (
          <Button variant="ghost" block onClick={() => setAll(true)}>
            Ver los {st.rows.length} pagos
          </Button>
        )}
        <Button
          variant="ghost"
          block
          className="text-rose-600"
          onClick={() => {
            void deleteDoc('debts', debt.id, 'Compra a plazos borrada');
            onClose();
          }}
        >
          Borrar esta compra a plazos
        </Button>
      </div>
    </Sheet>
  );
}

function PrepaySheet({ debt, onClose }: { debt: Debt | null; onClose: () => void }) {
  const accounts = useDocs('accounts');
  const [amount, setAmount] = useState(0);
  const [fromId, setFromId] = useState('');
  const today = todayISO();
  const payable = accounts.filter((a) => !a.archived && a.type !== 'credit' && a.type !== 'loan');
  const effect = debt?.plan && amount > 0 ? prepaymentEffect(debt.plan, amount, today) : null;
  return (
    <Sheet
      open={!!debt}
      onClose={() => {
        setAmount(0);
        onClose();
      }}
      title="Abonar a capital"
      footer={
        <Button
          block
          disabled={!amount || !debt}
          onClick={() => {
            if (debt) void prepayFinancing(debt.id, amount, fromId || null);
            setAmount(0);
            onClose();
          }}
        >
          Anotar abono
        </Button>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-muted">
          Lo que abones se descuenta de lo que debes. Tu pago sigue igual y terminas antes.
        </p>
        <MoneyInput label="¿Cuánto vas a abonar?" value={amount} onChange={setAmount} autoFocus />
        <Select
          label="Desde"
          value={fromId}
          onChange={(e) => setFromId(e.target.value)}
          options={[
            { value: '', label: 'La cuenta de siempre' },
            ...payable.map((a) => ({ value: a.id, label: a.name })),
          ]}
        />
        {effect && (
          <p className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
            Te ahorras <Money cents={effect.interestSavedCents} className="font-bold" /> de
            intereses
            {effect.paymentsSaved > 0 && (
              <>
                {' '}
                y te quitas <b>{effect.paymentsSaved} pagos</b>
              </>
            )}
            {effect.newLastDate && (
              <> · terminas en {formatMonthKey(effect.newLastDate.slice(0, 7)).toLowerCase()}</>
            )}
            .
          </p>
        )}
      </div>
    </Sheet>
  );
}
