import { useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import {
  SPLIT_KINDS,
  SPLIT_KIND_INFO,
  SPLIT_PRESETS,
  presetGroups,
  splitAmounts,
  splitGroupsOf,
  splitProblem,
  type BudgetSplit,
  type SplitGroup,
  type SplitKind,
  monthlyEstimate,
} from '@fina/core';
import { useData } from '@/stores/data';
import { setBudgetMethod } from '@/lib/actions';
import { CatIcon } from '@/components/icons';
import { Button, Chip, IconButton, Input, Money, Select, Sheet, cx } from '@/components/ui';
import { toast } from '@/stores/ui';

const EXAMPLE_INCOME = 1000000;

/** Ingreso para los ejemplos: el tuyo si lo sabemos, si no $10,000. */
export function useExampleIncome(): number {
  const profile = useData((s) => s.profile);
  const fromSources = (profile?.incomeSources ?? [])
    .filter((x) => x.active)
    .reduce((s, x) => s + monthlyEstimate(x), 0);
  const income = profile?.monthlyIncomeCents || fromSources;
  return income > 0 ? income : EXAMPLE_INCOME;
}

/** Barras con lo que le toca a cada grupo (para explicar un reparto con números). */
export function SplitExample({
  groups,
  incomeCents,
  compact,
}: {
  groups: SplitGroup[];
  incomeCents: number;
  compact?: boolean;
}) {
  const amounts = splitAmounts(groups, incomeCents);
  return (
    <div className="space-y-1.5">
      <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-2" aria-hidden>
        {amounts.map((a, i) => (
          <span
            key={a.id}
            className={cx(
              'h-full',
              [
                'bg-accent-600',
                'bg-accent-400',
                'bg-accent-200',
                'bg-slate-400',
                'bg-slate-300',
                'bg-slate-200',
              ][i],
            )}
            style={{ width: `${a.pct}%` }}
          />
        ))}
      </div>
      {!compact && (
        <ul className="space-y-0.5 text-sm">
          {amounts.map((a) => (
            <li key={a.id} className="flex justify-between gap-3">
              <span className="text-ink">
                {a.label} <span className="text-muted">{a.pct} %</span>
              </span>
              <Money cents={a.cents} className="font-semibold text-ink" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

let nextId = 0;
const newGroupId = () => `g${Date.now().toString(36)}${(nextId++).toString(36)}`.slice(0, 20);

/**
 * Arma tu forma de repartir: elige una lista (50/30/20, 70/20/10, págate
 * primero…) o haz la tuya con tus nombres, tus porcentajes y tus categorías.
 */
export function SplitEditorSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const settings = useData((s) => s.settings);
  const categories = useData((s) => s.data.categories);
  const income = useExampleIncome();
  const [preset, setPreset] = useState('50-30-20');
  const [groups, setGroups] = useState<SplitGroup[]>([]);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(false);
  if (open && !wasOpen) {
    setWasOpen(true);
    setPreset(settings.budgetSplit?.preset ?? '50-30-20');
    setGroups(structuredClone(splitGroupsOf(settings.budgetSplit)));
    setOpenGroup(null);
  }
  if (!open && wasOpen) setWasOpen(false);

  const problem = splitProblem(groups);
  const total = groups.reduce((s, g) => s + g.pct, 0);
  const expenseCats = categories.filter(
    (c) => c.type === 'expense' && !c.archived && c.id !== 'adjustment' && !c.parentId,
  );

  function edit(id: string, patch: Partial<SplitGroup>) {
    setPreset('custom');
    setGroups((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  }
  function toggleCategory(groupId: string, catId: string) {
    setPreset('custom');
    setGroups((gs) =>
      gs.map((g) => {
        const has = g.categoryIds.includes(catId);
        if (g.id === groupId)
          return {
            ...g,
            categoryIds: has ? g.categoryIds.filter((c) => c !== catId) : [...g.categoryIds, catId],
          };
        // Una categoría solo puede estar en un grupo.
        return { ...g, categoryIds: g.categoryIds.filter((c) => c !== catId) };
      }),
    );
  }

  async function save() {
    if (problem) return;
    const split: BudgetSplit = {
      preset,
      groups: groups.map((g) => ({ ...g, label: g.label.trim() })),
    };
    await setBudgetMethod({ budgetMethod: 'split', budgetSplit: split });
    toast('Listo: así vas a repartir tu dinero', 'success');
    onClose();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Tu forma de repartir"
      focusFirstField={false}
      footer={
        <Button block disabled={!!problem} onClick={() => void save()}>
          {problem ?? 'Usar este reparto'}
        </Button>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted">
          No todos usan 50/30/20. Elige una lista o cambia nombres y porcentajes hasta que se
          parezca a tu vida. Debe sumar 100 %.
        </p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Repartos listos">
          {SPLIT_PRESETS.map((p) => (
            <Chip
              key={p.id}
              active={preset === p.id}
              onClick={() => {
                setPreset(p.id);
                setGroups(presetGroups(p.id));
                setOpenGroup(null);
              }}
            >
              {p.label} · {p.title}
            </Chip>
          ))}
          <Chip active={preset === 'custom'} onClick={() => setPreset('custom')}>
            El mío
          </Chip>
        </div>
        {preset !== 'custom' && (
          <p className="text-sm text-muted">{SPLIT_PRESETS.find((p) => p.id === preset)?.forWho}</p>
        )}

        <ul className="space-y-3">
          {groups.map((g, i) => (
            <li key={g.id} className="space-y-2 rounded-2xl border border-line p-3">
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    label={`Grupo ${i + 1}`}
                    value={g.label}
                    maxLength={30}
                    onChange={(e) => edit(g.id, { label: e.target.value })}
                  />
                </div>
                {groups.length > 1 && (
                  <IconButton
                    label={`Quitar ${g.label || 'grupo'}`}
                    onClick={() => {
                      setPreset('custom');
                      setGroups((gs) => gs.filter((x) => x.id !== g.id));
                    }}
                  >
                    <Trash2 className="h-5 w-5 text-muted" />
                  </IconButton>
                )}
              </div>
              <div className="flex items-center gap-2">
                <IconButton
                  label={`Menos a ${g.label}`}
                  onClick={() => edit(g.id, { pct: Math.max(0, g.pct - 5) })}
                >
                  <Minus className="h-4 w-4" />
                </IconButton>
                <label className="flex items-center gap-1 rounded-xl border border-line px-2 py-1.5">
                  <span className="sr-only">Porcentaje de {g.label}</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    value={g.pct}
                    onChange={(e) =>
                      edit(g.id, {
                        pct: Math.max(0, Math.min(100, Math.round(Number(e.target.value) || 0))),
                      })
                    }
                    className="w-12 bg-transparent text-center font-semibold text-ink outline-none"
                  />
                  <span className="text-muted">%</span>
                </label>
                <IconButton
                  label={`Más a ${g.label}`}
                  onClick={() => edit(g.id, { pct: Math.min(100, g.pct + 5) })}
                >
                  <Plus className="h-4 w-4" />
                </IconButton>
                <Money
                  cents={Math.round((income * g.pct) / 100)}
                  className="ml-auto text-sm text-muted"
                />
              </div>
              <Select
                label="Qué junta"
                hint={SPLIT_KIND_INFO[g.kind].hint}
                value={g.kind}
                onChange={(e) => edit(g.id, { kind: e.target.value as SplitKind })}
                options={SPLIT_KINDS.map((k) => ({ value: k, label: SPLIT_KIND_INFO[k].label }))}
              />
              <button
                type="button"
                className="text-sm font-semibold text-accent-700"
                aria-expanded={openGroup === g.id}
                onClick={() => setOpenGroup((o) => (o === g.id ? null : g.id))}
              >
                {g.categoryIds.length
                  ? `${g.categoryIds.length} ${g.categoryIds.length === 1 ? 'categoría elegida' : 'categorías elegidas'}`
                  : 'Elegir categorías (opcional)'}
              </button>
              {openGroup === g.id && (
                <div className="flex flex-wrap gap-1.5">
                  {expenseCats.map((c) => (
                    <Chip
                      key={c.id}
                      active={g.categoryIds.includes(c.id)}
                      onClick={() => toggleCategory(g.id, c.id)}
                      className="text-xs"
                    >
                      <CatIcon category={c} size="sm" /> {c.name}
                    </Chip>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between gap-2">
          <Button
            size="sm"
            variant="soft"
            disabled={groups.length >= 6}
            onClick={() => {
              setPreset('custom');
              const id = newGroupId();
              setGroups((gs) => [
                ...gs,
                {
                  id,
                  label: 'Nuevo grupo',
                  pct: Math.max(0, 100 - total),
                  kind: 'other',
                  categoryIds: [],
                },
              ]);
            }}
          >
            <Plus className="h-4 w-4" /> Agregar grupo
          </Button>
          <span
            className={cx(
              'text-sm font-semibold',
              total === 100 ? 'text-emerald-700' : 'text-amber-700',
            )}
            aria-live="polite"
          >
            Suma {total} %
          </span>
        </div>
        <div className="rounded-2xl bg-surface-2 p-3">
          <p className="mb-2 text-sm font-medium text-ink">
            Con <Money cents={income} /> al mes te tocaría:
          </p>
          <SplitExample groups={groups} incomeCents={income} />
        </div>
        <p className="text-xs text-muted">
          Las categorías que no elijas van solas según su tipo (necesidad, gusto o ahorro). Lo que
          apartas a metas o inversiones cuenta como ahorro y los abonos a deudas, como deudas.
        </p>
      </div>
    </Sheet>
  );
}
