import { useEffect, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import {
  PAY_SPLIT_IDEAS,
  PAY_SPLIT_KIND_INFO,
  PAY_SPLIT_KINDS,
  formatMoney,
  previewSplit,
  type Account,
  type Goal,
  type PaySplitItem,
  type PaySplitKind,
} from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import { Button, Chip, Input, MoneyInput, Segmented, Select, Sheet, cx } from '@/components/ui';
import { NEW_GOAL, newPlanItem, savePaySplitPlan, usePaySplitPlan } from '@/lib/paysplit';
import { useDocs } from '@/stores/data';
import { toast } from '@/stores/ui';
import { KIND_ICON, useTargetOptions, useTargetText } from './SplitSheet';

/**
 * A dónde va algo que apartas, si no dices nada: una meta con ese nombre si ya
 * existe, tu inversión, tu cuenta de ahorro o, si no hay, una meta nueva.
 */
function guessSaveTarget(
  name: string,
  accounts: Account[],
  goals: Goal[],
): Pick<PaySplitItem, 'accountId' | 'goalId'> {
  const n = name.trim().toLowerCase();
  const goal = goals.find(
    (g) =>
      !g.archived && n && (g.name.toLowerCase().includes(n) || n.includes(g.name.toLowerCase())),
  );
  if (goal) return { goalId: goal.id, accountId: null };
  const open = accounts.filter((a) => !a.archived);
  const invest = open.find((a) => a.type === 'investment');
  if (n.includes('inversi') && invest) return { accountId: invest.id, goalId: null };
  const savings = open.find((a) => a.type === 'savings');
  if (n.includes('ahorr') && savings) return { accountId: savings.id, goalId: null };
  return { accountId: null, goalId: n ? NEW_GOAL : null };
}

/** Para empezar: ahorro primero y lo demás para tus gastos. */
function starter(accounts: Account[], goals: Goal[]): PaySplitItem[] {
  return [
    newPlanItem({
      name: 'Ahorro',
      kind: 'save',
      mode: 'pct',
      pct: 10,
      ...guessSaveTarget('Ahorro', accounts, goals),
    }),
    newPlanItem({ name: 'Gastos de la quincena', kind: 'spend', mode: 'rest' }),
  ];
}

export function amountLabel(i: PaySplitItem): string {
  if (i.mode === 'rest') return 'Lo que sobre';
  if (i.mode === 'pct') return `${i.pct} %`;
  return formatMoney(i.amountCents);
}

/** Arma o cambia tu reparto: tus conceptos de cada quincena. */
export function PlanEditor({
  open,
  onClose,
  exampleCents,
}: {
  open: boolean;
  onClose: () => void;
  /** Un pago de ejemplo para enseñar cómo quedaría. */
  exampleCents: number;
}) {
  const plan = usePaySplitPlan();
  const accounts = useDocs('accounts');
  const goals = useDocs('goals');
  const options = useTargetOptions();
  const targetText = useTargetText();
  const [items, setItems] = useState<PaySplitItem[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setItems(plan.length ? plan : starter(accounts, goals));
    setOpenId(null);
    // Se arma al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const update = (id: string, patch: Partial<PaySplitItem>) =>
    setItems((xs) =>
      xs.map((x) => {
        if (x.id === id) return { ...x, ...patch };
        // Solo uno puede llevarse "lo que sobre".
        if (patch.mode === 'rest' && x.mode === 'rest') return { ...x, mode: 'fixed' as const };
        return x;
      }),
    );

  const names = new Set(items.map((i) => i.name.trim().toLowerCase()));
  const ideas = PAY_SPLIT_IDEAS.filter((i) => !names.has(i.name.toLowerCase()));
  const hasRest = items.some((i) => i.mode === 'rest');
  const preview = previewSplit(items, exampleCents);
  const valid = items.length > 0 && items.every((i) => i.name.trim());

  function add(idea: Pick<PaySplitItem, 'name' | 'kind'> & Partial<PaySplitItem>) {
    const mode = idea.mode === 'rest' && hasRest ? 'fixed' : (idea.mode ?? 'fixed');
    const item = newPlanItem({
      ...idea,
      mode,
      ...(idea.kind === 'save' ? guessSaveTarget(idea.name, accounts, goals) : {}),
      ...(idea.kind === 'card' ? { accountId: options.card[0]?.value ?? null } : {}),
    });
    setItems((xs) => {
      // Lo nuevo va antes de "lo que sobre" para que se lea en orden.
      const i = xs.findIndex((x) => x.mode === 'rest');
      return i < 0 || mode === 'rest' ? [...xs, item] : [...xs.slice(0, i), item, ...xs.slice(i)];
    });
    setOpenId(item.id);
  }

  async function save() {
    await savePaySplitPlan(items.map((i) => ({ ...i, name: i.name.trim() })));
    toast('Listo, guardamos tu reparto.', 'success');
    onClose();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Tu reparto"
      footer={
        <Button block size="lg" disabled={!valid} onClick={() => void save()}>
          Guardar mi reparto
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted">
          Tus conceptos de cada pago. Cada uno puede ser un monto fijo, un porcentaje o lo que
          sobre.
        </p>
        <ul className="space-y-2">
          {items.map((i) => {
            const expanded = openId === i.id;
            const saveValue = i.goalId
              ? i.goalId === NEW_GOAL
                ? NEW_GOAL
                : `g:${i.goalId}`
              : i.accountId
                ? `a:${i.accountId}`
                : '';
            return (
              <li key={i.id} className="rounded-2xl border border-line">
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenId(expanded ? null : i.id)}
                  className="flex w-full items-center gap-3 p-3 text-left"
                >
                  <EmojiIcon emoji={KIND_ICON[i.kind]} className="h-5 w-5 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-ink">
                      {i.name || 'Sin nombre'}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {i.goalId === NEW_GOAL ? `A una meta nueva “${i.name}”` : targetText(i)}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-ink">{amountLabel(i)}</span>
                  <ChevronDown
                    className={cx(
                      'h-4 w-4 shrink-0 text-muted transition',
                      expanded && 'rotate-180',
                    )}
                    aria-hidden
                  />
                </button>
                {expanded && (
                  <div className="space-y-3 border-t border-line p-3">
                    <Input
                      label="Nombre"
                      value={i.name}
                      maxLength={40}
                      onChange={(e) => update(i.id, { name: e.target.value })}
                    />
                    <Select
                      label="¿Qué haces con este dinero?"
                      value={i.kind}
                      hint={PAY_SPLIT_KIND_INFO[i.kind].hint}
                      onChange={(e) => {
                        const kind = e.target.value as PaySplitKind;
                        update(i.id, {
                          kind,
                          categoryId: kind === 'give' ? 'family_support' : null,
                          accountId: kind === 'card' ? (options.card[0]?.value ?? null) : null,
                          goalId: null,
                        });
                      }}
                      options={PAY_SPLIT_KINDS.map((k) => ({
                        value: k,
                        label: PAY_SPLIT_KIND_INFO[k].label,
                      }))}
                    />
                    {i.kind === 'save' && (
                      <Select
                        label="¿A dónde va?"
                        value={saveValue}
                        onChange={(e) => {
                          const v = e.target.value;
                          if (v === NEW_GOAL) update(i.id, { goalId: NEW_GOAL, accountId: null });
                          else if (v.startsWith('g:'))
                            update(i.id, { goalId: v.slice(2), accountId: null });
                          else if (v.startsWith('a:'))
                            update(i.id, { accountId: v.slice(2), goalId: null });
                          else update(i.id, { accountId: null, goalId: null });
                        }}
                        options={[
                          { value: '', label: 'Solo anotarlo' },
                          ...options.save,
                          {
                            value: NEW_GOAL,
                            label: `Crear una meta “${i.name.trim() || 'nueva'}”`,
                          },
                        ]}
                      />
                    )}
                    {i.kind === 'card' && (
                      <Select
                        label="¿Qué tarjeta?"
                        value={i.accountId ?? ''}
                        onChange={(e) => update(i.id, { accountId: e.target.value || null })}
                        options={[{ value: '', label: 'La elijo cada vez' }, ...options.card]}
                      />
                    )}
                    {(i.kind === 'spend' || i.kind === 'give') && (
                      <Select
                        label={
                          i.kind === 'spend'
                            ? '¿Para qué categoría?'
                            : '¿En qué categoría se anota?'
                        }
                        value={i.categoryId ?? ''}
                        onChange={(e) => update(i.id, { categoryId: e.target.value || null })}
                        options={i.kind === 'spend' ? options.spend : options.give}
                      />
                    )}
                    <Segmented
                      label={`¿Cuánto para ${i.name}?`}
                      value={i.mode}
                      onChange={(mode) => update(i.id, { mode })}
                      options={[
                        { value: 'fixed', label: 'Monto fijo' },
                        { value: 'pct', label: 'Porcentaje' },
                        { value: 'rest', label: 'Lo que sobre' },
                      ]}
                    />
                    {i.mode === 'fixed' && (
                      <MoneyInput
                        label="Monto"
                        value={i.amountCents}
                        onChange={(c) => update(i.id, { amountCents: c })}
                      />
                    )}
                    {i.mode === 'pct' && (
                      <Input
                        label="Porcentaje de tu pago"
                        inputMode="numeric"
                        value={i.pct ? String(i.pct) : ''}
                        placeholder="10"
                        onChange={(e) =>
                          update(i.id, {
                            pct: Math.min(
                              100,
                              Math.max(0, Number(e.target.value.replace(/\D/g, '')) || 0),
                            ),
                          })
                        }
                      />
                    )}
                    {i.mode === 'rest' && (
                      <p className="text-sm text-muted">
                        Se lleva lo que quede después de los demás conceptos.
                      </p>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setItems((xs) => xs.filter((x) => x.id !== i.id))}
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" aria-hidden /> Quitar este concepto
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div>
          <p className="mb-2 text-sm font-medium text-ink">Agregar un concepto</p>
          <div className="flex flex-wrap gap-2">
            {ideas.map((idea) => (
              <Chip key={idea.name} onClick={() => add(idea)}>
                <Plus className="h-3.5 w-3.5" aria-hidden /> {idea.name}
              </Chip>
            ))}
            <Chip onClick={() => add({ name: '', kind: 'save' })}>
              <Plus className="h-3.5 w-3.5" aria-hidden /> Otro
            </Chip>
          </div>
        </div>

        {exampleCents > 0 && (
          <div className="rounded-2xl bg-surface-2 p-3 text-sm">
            <p className="mb-1 font-medium text-ink">
              Con un pago de {formatMoney(exampleCents)} quedaría:
            </p>
            <ul className="space-y-0.5 text-muted">
              {preview.lines.map((l) => (
                <li key={l.item.id} className="flex justify-between gap-2">
                  <span className="truncate">{l.item.name || 'Sin nombre'}</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatMoney(l.amountCents)}
                  </span>
                </li>
              ))}
              {!preview.hasRest && preview.restCents > 0 && (
                <li className="flex justify-between gap-2">
                  <span>Sin repartir (se queda en tu cuenta)</span>
                  <span className="font-semibold text-ink tabular-nums">
                    {formatMoney(preview.restCents)}
                  </span>
                </li>
              )}
            </ul>
            {preview.overCents > 0 && (
              <p className="mt-2 font-semibold text-rose-600">
                Con ese pago te pasarías por {formatMoney(preview.overCents)}. Baja algún monto o
                porcentaje.
              </p>
            )}
          </div>
        )}
      </div>
    </Sheet>
  );
}
