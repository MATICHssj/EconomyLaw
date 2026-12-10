import { Plus, X } from 'lucide-react';
import {
  INCOME_KINDS,
  INCOME_KIND_INFO,
  monthlyEstimate,
  newIncomeSource,
  type IncomeKind,
  type IncomeSource,
} from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import { Chip, Input, Money, MoneyInput, Toggle, cx } from '@/components/ui';

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const SCHEDULES: Array<{ type: IncomeSource['schedule']['type']; label: string }> = [
  { type: 'weekly', label: 'Cada semana' },
  { type: 'biweekly', label: 'Cada quincena' },
  { type: 'monthly', label: 'Cada mes' },
  { type: 'irregular', label: 'Cuando cae' },
];
const DEFAULT_DAYS: Record<IncomeSource['schedule']['type'], number[]> = {
  weekly: [5],
  biweekly: [15, 30],
  monthly: [1],
  irregular: [],
};

/**
 * Tus ingresos, todos los que tengas: dos sueldos, sueldo y negocio, el domingo y
 * unas ventas… Cada uno con su fecha (o "cuando cae") y su monto (fijo o variable).
 */
export function IncomeSourcesEditor({
  sources,
  onChange,
}: {
  sources: IncomeSource[];
  onChange: (next: IncomeSource[]) => void;
}) {
  const update = (id: string, patch: Partial<IncomeSource>) =>
    onChange(sources.map((s) => (s.id === id ? { ...s, ...patch } : s)));

  function add(kind: IncomeKind) {
    const same = sources.filter((s) => s.kind === kind).length;
    const base = newIncomeSource(kind);
    onChange([
      ...sources,
      {
        ...base,
        name: same ? `${base.name} ${same + 1}` : base.name,
        tag: kind === 'business' && same ? `negocio${same + 1}` : base.tag,
      },
    ]);
  }

  const normal = sources.reduce((s, x) => s + monthlyEstimate(x), 0);
  const base = sources.reduce((s, x) => s + monthlyEstimate(x, true), 0);

  return (
    <div className="space-y-3">
      {sources.map((s) => {
        const info = INCOME_KIND_INFO[s.kind];
        const irregular = s.schedule.type === 'irregular';
        return (
          <div
            key={s.id}
            className="space-y-3 rounded-2xl border border-line bg-surface p-3"
            aria-label={`Ingreso: ${s.name}`}
            role="group"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-2 text-accent-700 dark:text-accent-300">
                <EmojiIcon emoji={info.icon} className="h-5 w-5" />
              </span>
              <Input
                aria-label="Nombre del ingreso"
                value={s.name}
                maxLength={40}
                onChange={(e) => update(s.id, { name: e.target.value })}
                className="font-semibold"
              />
              <button
                type="button"
                aria-label={`Quitar ${s.name}`}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted hover:bg-surface-2"
                onClick={() => onChange(sources.filter((x) => x.id !== s.id))}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="-mt-1 text-xs text-muted">
              {info.label} · {info.hint}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {SCHEDULES.map((o) => (
                <Chip
                  key={o.type}
                  active={s.schedule.type === o.type}
                  onClick={() =>
                    update(s.id, { schedule: { type: o.type, days: DEFAULT_DAYS[o.type] } })
                  }
                >
                  {o.label}
                </Chip>
              ))}
            </div>
            {s.schedule.type === 'weekly' && (
              <div className="flex flex-wrap gap-1.5" aria-label="¿Qué día?">
                {DAYS.map((d, i) => (
                  <Chip
                    key={d}
                    active={s.schedule.days[0] === i}
                    onClick={() => update(s.id, { schedule: { type: 'weekly', days: [i] } })}
                  >
                    {d}
                  </Chip>
                ))}
              </div>
            )}
            {s.schedule.type === 'biweekly' && (
              <p className="text-xs text-muted">Los días 15 y último de cada mes.</p>
            )}
            {s.schedule.type === 'monthly' && (
              <Input
                label="¿Qué día del mes?"
                type="number"
                min={1}
                max={31}
                value={s.schedule.days[0] ?? 1}
                onChange={(e) =>
                  update(s.id, {
                    schedule: {
                      type: 'monthly',
                      days: [Math.min(31, Math.max(1, Number(e.target.value) || 1))],
                    },
                  })
                }
              />
            )}
            <Toggle
              checked={s.variable}
              onChange={(v) => update(s.id, { variable: v })}
              label="El monto cambia"
              description="Comisiones, ventas, propinas o trabajos: unos meses más, otros menos."
            />
            <div className={cx('grid gap-3', s.variable && 'grid-cols-2')}>
              <MoneyInput
                label={
                  irregular || s.variable
                    ? 'En un mes normal'
                    : s.schedule.type === 'weekly'
                      ? '¿Cuánto cada semana?'
                      : s.schedule.type === 'biweekly'
                        ? '¿Cuánto cada quincena?'
                        : '¿Cuánto cada mes?'
                }
                value={s.amountCents}
                onChange={(v) => update(s.id, { amountCents: v })}
              />
              {s.variable && (
                <MoneyInput
                  label="En un mes flojo"
                  value={s.minMonthlyCents ?? 0}
                  onChange={(v) => update(s.id, { minMonthlyCents: v || undefined })}
                />
              )}
            </div>
            {s.variable && (
              <p className="-mt-1 text-xs text-muted">
                Planeo con lo del mes flojo para que no te quedes corto; lo que caiga de más te digo
                que lo apartes.
              </p>
            )}
            {s.kind === 'business' && (
              <Input
                label="Etiqueta para los gastos de este negocio"
                value={s.tag ?? ''}
                maxLength={30}
                onChange={(e) =>
                  update(s.id, {
                    tag: e.target.value.replace(/[^\p{L}\p{N}_-]/gu, '').toLowerCase() || undefined,
                  })
                }
                hint={`Anota sus gastos con #${s.tag || 'negocio'} (“harina 300 #${s.tag || 'negocio'}”) y te digo cuánto ganas.`}
              />
            )}
          </div>
        );
      })}

      <div>
        <p className="mb-1.5 text-sm font-medium text-ink">
          {sources.length ? '¿Te cae dinero de algo más?' : '¿De dónde te llega dinero?'}
        </p>
        <div className="flex flex-wrap gap-2">
          {INCOME_KINDS.map((k) => (
            <Chip key={k} onClick={() => add(k)}>
              <Plus className="mr-1 inline h-3.5 w-3.5" aria-hidden />
              {INCOME_KIND_INFO[k].label}
            </Chip>
          ))}
        </div>
      </div>

      {normal > 0 && (
        <p className="rounded-2xl bg-surface-2 p-3 text-sm text-muted">
          En un mes normal te caen <Money cents={normal} className="font-semibold text-ink" />
          {base < normal && (
            <>
              {' '}
              y en uno flojo <Money cents={base} className="font-semibold text-ink" />
            </>
          )}
          .
        </p>
      )}
    </div>
  );
}
