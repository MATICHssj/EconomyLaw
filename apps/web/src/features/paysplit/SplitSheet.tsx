import { useEffect, useMemo, useState } from 'react';
import { Plus, RotateCcw, X } from 'lucide-react';
import {
  PAY_SPLIT_EXTRA_IDEAS,
  PAY_SPLIT_KIND_INFO,
  PAY_SPLIT_KINDS,
  extraSuggestions,
  formatMoney,
  newId,
  type PaySplit,
  type PaySplitKind,
} from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import {
  Button,
  Chip,
  IconButton,
  Input,
  Money,
  MoneyInput,
  Select,
  Sheet,
  cx,
} from '@/components/ui';
import { useCategoryMap, useToday } from '@/lib/finance';
import {
  commitPaySplit,
  draftFromPlan,
  draftRest,
  usePaySplitPlan,
  type DraftLine,
} from '@/lib/paysplit';
import { saveTargetOptions } from '@/lib/saving';
import { useDocs } from '@/stores/data';

export const KIND_ICON: Record<PaySplitKind, string> = {
  spend: 'i:wallet',
  save: 'i:piggy',
  card: 'i:card',
  give: 'i:heart',
};

type Target = Pick<DraftLine, 'kind' | 'categoryId' | 'accountId' | 'goalId'>;

/** Opciones para elegir a dónde va cada concepto. */
export function useTargetOptions() {
  const accounts = useDocs('accounts');
  const goals = useDocs('goals');
  const catMap = useCategoryMap();
  return useMemo(() => {
    const expenseCats = [...catMap.values()]
      .filter(
        (c) => c.type === 'expense' && !c.archived && !['review', 'adjustment'].includes(c.id),
      )
      .map((c) => ({ value: c.id, label: c.name }));
    const giveCats = catMap.has('family_support')
      ? expenseCats
      : [{ value: 'family_support', label: 'Apoyo a mi familia' }, ...expenseCats];
    return {
      save: saveTargetOptions(accounts, goals),
      card: accounts
        .filter((a) => !a.archived && a.type === 'credit')
        .map((a) => ({ value: a.id, label: a.name })),
      spend: [{ value: '', label: 'Todo lo demás (tus gastos)' }, ...expenseCats],
      give: giveCats,
    };
  }, [accounts, goals, catMap]);
}

/** "A tu meta Viajes", "Abono a Nu Crédito", "Para gasolina: te digo cuánto te queda"… */
export function useTargetText() {
  const accounts = useDocs('accounts');
  const goals = useDocs('goals');
  const catMap = useCategoryMap();
  return (t: Target): string => {
    const cat = t.categoryId ? catMap.get(t.categoryId) : undefined;
    switch (t.kind) {
      case 'spend':
        return cat
          ? `Para ${cat.name.toLowerCase()}: te digo cuánto te queda`
          : 'Se queda en tu cuenta para gastar';
      case 'save': {
        const goal = t.goalId ? goals.find((g) => g.id === t.goalId) : undefined;
        if (goal)
          return goal.savedCents > 0
            ? `A tu meta “${goal.name}” · llevas ${formatMoney(goal.savedCents)}`
            : `A tu meta “${goal.name}”`;
        const acc = t.accountId ? accounts.find((a) => a.id === t.accountId) : undefined;
        return acc ? `A ${acc.name}` : 'Sin cuenta ni meta: solo se anota';
      }
      case 'card': {
        const acc = t.accountId ? accounts.find((a) => a.id === t.accountId) : undefined;
        return acc ? `Abono a ${acc.name}` : 'Elige la tarjeta';
      }
      case 'give':
        return `Gasto en ${cat?.name ?? 'Apoyo a mi familia'}`;
    }
  };
}

/** Campo de monto chiquito para cada renglón. */
function AmountField({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (c: number) => void;
  label: string;
}) {
  const [text, setText] = useState(value ? String(value / 100) : '');
  useEffect(() => {
    const cur = Math.round(Number(text.replace(/[$,\s]/g, '')) * 100) || 0;
    if (cur !== value) setText(value ? String(value / 100) : '');
    // Solo cuando cambia el valor desde afuera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <div className="relative w-28 shrink-0">
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-sm text-muted">
        $
      </span>
      <input
        aria-label={label}
        inputMode="decimal"
        value={text}
        placeholder="0"
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,]/g, '');
          setText(t);
          onChange(Math.max(0, Math.round(Number(t.replace(/,/g, '')) * 100) || 0));
        }}
        className="h-10 w-full rounded-xl border border-line bg-surface pr-2 pl-6 text-right text-sm font-semibold text-ink tabular-nums focus:border-accent-500 focus:outline-none"
      />
    </div>
  );
}

/**
 * Repartir un pago: sale tu reparto con los montos de siempre; esta vez puedes
 * cambiar montos, quitar algo o agregar "otros" (abono a la tarjeta, gasolina, el carro…).
 */
export function SplitSheet({
  open,
  onClose,
  incomeCents,
  incomeTxId,
  accountId,
  onDone,
}: {
  open: boolean;
  onClose: () => void;
  incomeCents?: number;
  incomeTxId?: string;
  accountId?: string | null;
  onDone?: (s: PaySplit) => void;
}) {
  const plan = usePaySplitPlan();
  const splits = useDocs('paySplits');
  const accounts = useDocs('accounts');
  const today = useToday();
  const options = useTargetOptions();
  const targetText = useTargetText();
  const [amount, setAmount] = useState(0);
  const [from, setFrom] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [adding, setAdding] = useState<{ name: string; kind: PaySplitKind } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    const a = incomeCents ?? 0;
    setAmount(a);
    setFrom(accountId ?? accounts.find((x) => !x.archived && x.type === 'debit')?.id ?? '');
    setLines(draftFromPlan(plan, a));
    setAdding(null);
    // Se arma al abrir; después lo cambias tú.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Si cambias el monto del pago, los porcentajes se recalculan.
  const changeAmount = (cents: number) => {
    setAmount(cents);
    setLines((ls) =>
      ls.map((l) => {
        const item = plan.find((i) => i.id === l.itemId);
        return item?.mode === 'pct'
          ? { ...l, amountCents: Math.round((cents * item.pct) / 100) }
          : l;
      }),
    );
  };

  const { rest, over } = draftRest(lines, amount);
  const restLine = lines.find((l) => l.rest && !l.off);
  const names = new Set(lines.map((l) => l.name.trim().toLowerCase()));
  const ideas = [
    ...extraSuggestions(splits, plan),
    ...PAY_SPLIT_EXTRA_IDEAS.map((i) => ({ ...i, amountCents: 0, accountId: null, goalId: null })),
  ].filter((i, idx, all) => {
    const k = i.name.trim().toLowerCase();
    return !names.has(k) && all.findIndex((x) => x.name.trim().toLowerCase() === k) === idx;
  });
  const firstCard = options.card[0]?.value ?? null;

  const update = (key: string, patch: Partial<DraftLine>) =>
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const addLine = (l: Omit<DraftLine, 'key'>) =>
    setLines((ls) => {
      const line = { ...l, key: newId() };
      // Los "otros" van antes de "lo que sobra".
      const i = ls.findIndex((x) => x.rest);
      return i < 0 ? [...ls, line] : [...ls.slice(0, i), line, ...ls.slice(i)];
    });

  async function confirm() {
    setSaving(true);
    try {
      const split = await commitPaySplit({
        lines,
        incomeCents: amount,
        incomeTxId,
        fromAccountId: from || null,
        date: today,
      });
      onDone?.(split);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Repartir tu pago"
      footer={
        <div className="space-y-2">
          <p
            className={cx(
              'text-center text-sm',
              over ? 'font-semibold text-rose-600' : 'text-muted',
            )}
            aria-live="polite"
          >
            {over > 0
              ? `Te pasas por ${formatMoney(over)}. Baja algún monto.`
              : restLine
                ? `Lo que sobra (${formatMoney(rest)}) va a “${restLine.name}”.`
                : rest > 0
                  ? `Sin repartir: ${formatMoney(rest)} (se queda en tu cuenta).`
                  : 'Repartiste todo.'}
          </p>
          <Button
            block
            size="lg"
            disabled={!amount || over > 0 || saving}
            onClick={() => void confirm()}
          >
            Repartir {formatMoney(amount)}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <MoneyInput
            label="¿Cuánto te cayó?"
            value={amount}
            onChange={changeAmount}
            autoFocus={!incomeCents}
          />
          <Select
            label="¿En qué cuenta?"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            options={[
              { value: '', label: 'Sin cuenta' },
              ...accounts
                .filter((a) => !a.archived && a.type !== 'credit' && a.type !== 'loan')
                .map((a) => ({ value: a.id, label: a.name })),
            ]}
          />
        </div>

        <ul className="divide-y divide-line">
          {lines.map((l) => {
            const needsTarget =
              !l.off &&
              ((l.kind === 'save' && !l.goalId && !l.accountId && options.save.length > 0) ||
                (l.kind === 'card' && !l.accountId && options.card.length > 0));
            return (
              <li key={l.key} className={cx('py-2.5', l.off && 'opacity-50')}>
                <div className="flex items-center gap-3">
                  <EmojiIcon emoji={KIND_ICON[l.kind]} className="h-5 w-5 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-ink">{l.name}</p>
                    <p className="truncate text-xs text-muted">
                      {l.off ? 'No va esta vez' : l.rest ? 'Lo que sobra' : targetText(l)}
                    </p>
                  </div>
                  {l.off ? null : l.rest ? (
                    <Money
                      cents={rest}
                      className="w-28 shrink-0 pr-2 text-right font-semibold text-ink"
                    />
                  ) : (
                    <AmountField
                      label={`Monto para ${l.name}`}
                      value={l.amountCents}
                      onChange={(c) => update(l.key, { amountCents: c })}
                    />
                  )}
                  {l.itemId ? (
                    <IconButton
                      label={l.off ? `Volver a poner ${l.name}` : `Quitar ${l.name} esta vez`}
                      onClick={() => update(l.key, { off: !l.off })}
                      className="-mr-2"
                    >
                      {l.off ? <RotateCcw className="h-4 w-4" /> : <X className="h-4 w-4" />}
                    </IconButton>
                  ) : (
                    <IconButton
                      label={`Quitar ${l.name}`}
                      onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                      className="-mr-2"
                    >
                      <X className="h-4 w-4" />
                    </IconButton>
                  )}
                </div>
                {needsTarget && (
                  <Select
                    aria-label={`¿A dónde va ${l.name}?`}
                    className="mt-2 h-10 text-sm"
                    value=""
                    onChange={(e) => {
                      const v = e.target.value;
                      if (l.kind === 'card') update(l.key, { accountId: v || null });
                      else if (v.startsWith('g:'))
                        update(l.key, { goalId: v.slice(2), accountId: null });
                      else if (v.startsWith('a:'))
                        update(l.key, { accountId: v.slice(2), goalId: null });
                    }}
                    options={[
                      {
                        value: '',
                        label: l.kind === 'card' ? '¿Qué tarjeta?' : '¿A dónde va? (opcional)',
                      },
                      ...(l.kind === 'card' ? options.card : options.save),
                    ]}
                  />
                )}
              </li>
            );
          })}
        </ul>

        <div>
          <p className="mb-2 text-sm font-medium text-ink">¿Algo más esta vez?</p>
          <div className="flex flex-wrap gap-2">
            {ideas.slice(0, 6).map((i) => (
              <Chip
                key={i.name}
                onClick={() =>
                  addLine({
                    name: i.name,
                    kind: i.kind,
                    amountCents: i.amountCents,
                    categoryId: i.categoryId,
                    accountId: i.kind === 'card' ? (i.accountId ?? firstCard) : i.accountId,
                    goalId: i.goalId,
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden /> {i.name}
                {i.amountCents > 0 && (
                  <span className="text-muted"> · {formatMoney(i.amountCents)}</span>
                )}
              </Chip>
            ))}
            <Chip
              active={!!adding}
              onClick={() => setAdding(adding ? null : { name: '', kind: 'spend' })}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden /> Otro
            </Chip>
          </div>
          {adding && (
            <div className="mt-3 space-y-2 rounded-2xl border border-line p-3">
              <Input
                label="¿Para qué es?"
                value={adding.name}
                maxLength={40}
                placeholder="Ej. Onix, cumpleaños, dentista"
                onChange={(e) => setAdding({ ...adding, name: e.target.value })}
              />
              <Select
                label="¿Qué haces con este dinero?"
                value={adding.kind}
                onChange={(e) => setAdding({ ...adding, kind: e.target.value as PaySplitKind })}
                options={PAY_SPLIT_KINDS.map((k) => ({
                  value: k,
                  label: PAY_SPLIT_KIND_INFO[k].label,
                }))}
                hint={PAY_SPLIT_KIND_INFO[adding.kind].hint}
              />
              <Button
                size="sm"
                disabled={!adding.name.trim()}
                onClick={() => {
                  addLine({
                    name: adding.name.trim(),
                    kind: adding.kind,
                    amountCents: 0,
                    categoryId: adding.kind === 'give' ? 'family_support' : null,
                    accountId: adding.kind === 'card' ? firstCard : null,
                    goalId: null,
                  });
                  setAdding(null);
                }}
              >
                Agregar
              </Button>
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
}
