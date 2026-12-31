import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { PiggyBank, X } from 'lucide-react';
import {
  addMonthsKey,
  buildReport,
  daysBetween,
  formatMonthKey,
  isIncome,
  monthEnd,
  monthKey,
  monthStart,
  newId,
  percent,
  splitGroupsOf,
  splitLabel,
  type Transaction,
} from '@fina/core';
import { commitWithUndo, currentSpace, defaultAccountId } from '@/lib/actions';
import { defaultSaveTarget, hasSaveTarget, moveToSavings, saveTargetLabel } from '@/lib/saving';
import { useFinance, useMoneyDocs } from '@/lib/finance';
import { useFeatures } from '@/lib/features';
import { useData, useDocs } from '@/stores/data';
import { Button, Card, CardTitle, Money } from '@/components/ui';

const read = (k: string) => {
  try {
    return localStorage.getItem(k) ?? '';
  } catch {
    return '';
  }
};
const write = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* sin almacenamiento */
  }
};

/**
 * "Te cayó tu quincena: repártela" — en cuanto registras un ingreso grande,
 * te propone cuánto va a pagos, cuánto a ahorro y cuánto queda libre al día.
 * Es la regla de "págate primero": apartar el ahorro apenas cae el dinero.
 */
export function IncomeSplitCard() {
  const f = useFinance();
  const on = useFeatures();
  const { accounts, transactions: txs } = useMoneyDocs();
  const [dismissed, setDismissed] = useState(() => read('fina:split-done'));
  const settings = useData((s) => s.settings);
  const splitSavePct =
    settings.budgetMethod === 'split'
      ? splitGroupsOf(settings.budgetSplit)
          .filter((g) => g.kind === 'savings')
          .reduce((sum, g) => sum + g.pct, 0) || 10
      : 10;
  const latest = useMemo(
    () =>
      txs
        .filter(
          (t) =>
            isIncome(t) &&
            t.source !== 'demo' &&
            t.amountMxnCents >= 100_000 &&
            daysBetween(t.date, f.today) <= 3 &&
            t.date <= f.today,
        )
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0],
    [txs, f.today],
  );
  if (!latest || dismissed === latest.id) return null;
  // Con "págate primero" automático, el ahorro ya se apartó solo.
  const autoSaved = txs.find((t) => t.id === `pf_${latest.id}`);
  const savings = accounts.find((a) => !a.archived && a.type === 'savings');
  const amount = latest.amountMxnCents;
  const toPay = Math.min(amount, f.committed);
  // Con tu reparto (50/30/20, págate primero…) apartas lo que diga tu grupo de ahorro.
  const savePct = splitSavePct;
  const save = autoSaved
    ? autoSaved.amountMxnCents
    : settings.budgetMethod === 'split'
      ? Math.min(Math.max(0, amount - toPay), Math.round((amount * savePct) / 100))
      : Math.round(Math.max(0, amount - toPay) * 0.1);
  const free = Math.max(0, amount - toPay - save);
  const days = f.nextPayday ? Math.max(1, daysBetween(f.today, f.nextPayday)) : 15;
  const done = () => {
    write('fina:split-done', latest.id);
    setDismissed(latest.id);
  };

  async function setAside() {
    if (!savings || !save) return;
    const stamp = new Date().toISOString();
    const tx: Transaction = {
      id: newId(),
      kind: 'transfer',
      amountCents: save,
      currency: 'MXN',
      amountMxnCents: save,
      accountId: latest!.accountId ?? defaultAccountId(),
      toAccountId: savings.id,
      categoryId: null,
      tags: [],
      description: 'Ahorro: me pagué primero',
      date: f.today,
      createdAt: stamp,
      updatedAt: stamp,
      source: 'app',
      status: 'cleared',
      reconciled: false,
      attachments: [],
    };
    await commitWithUndo(
      [{ space: currentSpace(), col: 'transactions', before: null, after: tx }],
      `Apartaste ${Math.round(save / 100)} pesos en ${savings.name}`,
    );
    done();
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <CardTitle>
          Te cayeron <Money cents={amount} />: repártelo
        </CardTitle>
        <button type="button" aria-label="Ya lo repartí" className="text-muted" onClick={done}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <ul className="space-y-1.5 text-sm">
        <li className="flex justify-between gap-2">
          <span className="text-muted">Para tus pagos antes de tu próximo ingreso</span>
          <Money cents={toPay} className="font-semibold text-ink" />
        </li>
        <li className="flex justify-between gap-2">
          <span className="text-muted">
            {autoSaved ? (
              'Ya lo apartamos solo (págate primero)'
            ) : (
              <>
                Para ahorrar ({savePct} %
                {settings.budgetMethod === 'split'
                  ? `, según tu ${splitLabel(settings.budgetSplit)}`
                  : ''}
                , apártalo primero)
              </>
            )}
          </span>
          <Money cents={save} className="font-semibold text-income" />
        </li>
        <li className="flex justify-between gap-2">
          <span className="text-muted">Disponible · ~{days} días</span>
          <span className="font-semibold text-ink">
            <Money cents={free} /> <span className="text-xs font-normal text-muted">(</span>
            <Money cents={Math.round(free / days)} className="text-xs font-normal text-muted" />
            <span className="text-xs font-normal text-muted">/día)</span>
          </span>
        </li>
      </ul>
      <div className="flex gap-2">
        {autoSaved ? null : savings && save > 0 ? (
          <Button size="sm" variant="soft" onClick={() => void setAside()}>
            <PiggyBank className="h-4 w-4" /> Apartar en {savings.name}
          </Button>
        ) : (
          <Link to="/metas" className="text-sm font-semibold text-accent-700">
            Crear una meta de ahorro
          </Link>
        )}
        <Button size="sm" variant="ghost" onClick={done}>
          Ya lo repartí
        </Button>
      </div>
      {on('paySplit') && (
        <Link to="/reparto" className="block text-sm font-semibold text-accent-700">
          ¿Lo divides en conceptos (ahorro, lo de mamá, gastos…)? Arma tu reparto
        </Link>
      )}
    </Card>
  );
}

/** Los primeros días del mes: así te fue el mes pasado (con link al resumen completo). */
export function MonthCloseCard() {
  const f = useFinance();
  const { transactions: txs } = useMoneyDocs();
  const plans = useDocs('installmentPlans');
  const categories = useData((s) => s.data.categories);
  const last = addMonthsKey(monthKey(f.today), -1);
  const [hidden, setHidden] = useState(() => read('fina:close-seen') === last);
  const r = useMemo(
    () =>
      buildReport({
        transactions: txs,
        plans,
        categories,
        from: monthStart(last),
        to: monthEnd(last),
        scope: 'all',
      }),
    [txs, plans, categories, last],
  );
  const prev = useMemo(() => {
    const k = addMonthsKey(last, -1);
    return buildReport({
      transactions: txs,
      plans,
      categories,
      from: monthStart(k),
      to: monthEnd(k),
      scope: 'all',
    });
  }, [txs, plans, categories, last]);
  const accounts = useData((s) => s.data.accounts);
  const goals = useData((s) => s.data.goals);
  const leftoverOn = useData((s) => s.settings.saving?.leftover ?? true);
  const day = Number(f.today.slice(8));
  if (hidden || day > 6 || (r.incomeCents === 0 && r.spentCents === 0)) return null;
  // Lo que te sobró: se propone mandarlo a tu ahorro (una vez por mes).
  const target = defaultSaveTarget(accounts, goals);
  const leftoverId = `lo_${last}`;
  const alreadyMoved = txs.some((t) => t.id === leftoverId);
  const leftover = Math.max(
    0,
    Math.min(r.balanceCents, f.hasAccounts ? f.available - f.committed : r.balanceCents),
  );
  const showLeftover = leftoverOn && !alreadyMoved && leftover >= 10_000 && hasSaveTarget(target);
  const sendLeftover = (amountCents: number) =>
    void moveToSavings({
      id: leftoverId,
      amountCents: Math.round(amountCents / 100) * 100,
      target,
      kind: 'leftover',
      description: `Ahorro: lo que me sobró de ${formatMonthKey(last, false).toLowerCase()}`,
    });
  const diff = prev.spentCents ? percent(r.spentCents - prev.spentCents, prev.spentCents) : null;
  const top = r.spendingByCategory[0];
  const name = formatMonthKey(last, false).toLowerCase();
  const close = () => {
    write('fina:close-seen', last);
    setHidden(true);
  };
  return (
    <Card className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <CardTitle>Así te fue en {name}</CardTitle>
        <button
          type="button"
          aria-label="Cerrar resumen del mes"
          className="text-muted"
          onClick={close}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2 text-sm">
        <div>
          <p className="text-xs text-muted">Te entró</p>
          <Money cents={r.incomeCents} className="font-bold text-ink" />
        </div>
        <div>
          <p className="text-xs text-muted">Utilizado</p>
          <Money cents={r.spentCents} className="font-bold text-ink" />
        </div>
        <div>
          <p className="text-xs text-muted">Te quedó</p>
          <Money
            cents={r.balanceCents}
            signed
            className={r.balanceCents >= 0 ? 'font-bold text-income' : 'font-bold text-rose-600'}
          />
        </div>
      </div>
      <p className="text-sm text-muted">
        {top && (
          <>
            En lo que más se fue: <b className="text-ink">{top.name}</b> (
            <Money cents={top.cents} />
            ).{' '}
          </>
        )}
        {diff !== null && Math.abs(diff) >= 3 && (
          <>
            Utilizaste {Math.abs(diff)} % {diff < 0 ? 'menos' : 'más'} que el mes anterior .
          </>
        )}
      </p>
      {showLeftover && (
        <div className="space-y-2 rounded-xl bg-emerald-50 p-3 dark:bg-emerald-950/40">
          <p className="text-sm text-ink">
            Te sobraron <Money cents={leftover} className="font-semibold" />. ¿Los mandas a{' '}
            {saveTargetLabel(target, accounts, goals)} antes de que se usen?
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={() => sendLeftover(leftover)}>
              <span>
                Todo (<Money cents={leftover} />)
              </span>
            </Button>
            <Button size="sm" variant="soft" onClick={() => sendLeftover(leftover / 2)}>
              La mitad
            </Button>
          </div>
        </div>
      )}
      <Link
        to="/resumen?periodo=mes-pasado"
        onClick={close}
        className="inline-block text-sm font-semibold text-accent-700"
      >
        Ver el resumen completo y bajarlo en Excel →
      </Link>
    </Card>
  );
}
