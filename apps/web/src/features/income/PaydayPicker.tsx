import { todayISO, type PaydaySchedule } from '@fina/core';
import { Chip, Input, Select } from '@/components/ui';

const DAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTH_DAYS = [
  ...Array.from({ length: 29 }, (_, i) => ({ value: String(i + 1), label: `Día ${i + 1}` })),
  { value: '30', label: 'Último día' },
];

const same = (s: PaydaySchedule, every: number, unit: 'days' | 'months') =>
  s.type === 'every' && s.every === every && (s.unit ?? 'days') === unit;

/** Las formas de cobrar. "make" arma el horario al elegirla. */
const OPTIONS: Array<{
  label: string;
  active: (s: PaydaySchedule) => boolean;
  make: () => PaydaySchedule;
}> = [
  {
    label: 'Cada semana',
    active: (s) => s.type === 'weekly',
    make: () => ({ type: 'weekly', days: [5] }),
  },
  {
    label: 'Cada 14 días',
    active: (s) => same(s, 14, 'days'),
    make: () => ({ type: 'every', every: 14, unit: 'days', anchor: todayISO(), days: [] }),
  },
  {
    label: 'Cada quincena',
    active: (s) => s.type === 'biweekly',
    make: () => ({ type: 'biweekly', days: [15, 30] }),
  },
  {
    label: 'Cada mes',
    active: (s) => s.type === 'monthly',
    make: () => ({ type: 'monthly', days: [1] }),
  },
  {
    label: 'Cada 2 meses',
    active: (s) => same(s, 2, 'months'),
    make: () => ({ type: 'every', every: 2, unit: 'months', anchor: todayISO(), days: [] }),
  },
  {
    label: 'Otro lapso',
    active: (s) => s.type === 'every' && !same(s, 14, 'days') && !same(s, 2, 'months'),
    make: () => ({ type: 'every', every: 10, unit: 'days', anchor: todayISO(), days: [] }),
  },
  {
    label: 'Sin fecha fija',
    active: (s) => s.type === 'irregular',
    make: () => ({ type: 'irregular', days: [] }),
  },
];

/** ¿Cada cuándo te cae? Con los días que sean, no solo 15 y último. */
export function PaydayPicker({
  value: s,
  onChange,
}: {
  value: PaydaySchedule;
  onChange: (s: PaydaySchedule) => void;
}) {
  const unit = s.unit ?? 'days';
  const byDate =
    s.type === 'biweekly' || s.type === 'monthly' || (s.type === 'every' && unit === 'months');
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="¿Cada cuándo te cae?">
        {OPTIONS.map((o) => (
          <Chip
            key={o.label}
            active={o.active(s)}
            onClick={() => {
              if (!o.active(s)) onChange(o.make());
            }}
          >
            {o.label}
          </Chip>
        ))}
      </div>
      {s.type === 'weekly' && (
        <div>
          <p className="mb-1.5 text-sm text-muted">¿Qué día? Puedes marcar varios.</p>
          <div className="flex flex-wrap gap-1.5">
            {DAYS.map((d, i) => {
              const on = s.days.includes(i);
              return (
                <Chip
                  key={d}
                  active={on}
                  onClick={() => {
                    const days = on ? s.days.filter((x) => x !== i) : [...s.days, i];
                    if (days.length) onChange({ ...s, days });
                  }}
                >
                  {d}
                </Chip>
              );
            })}
          </div>
        </div>
      )}
      {(s.type === 'biweekly' || s.type === 'monthly') && (
        <div className="grid grid-cols-2 gap-3">
          {s.days.map((d, i) => (
            <Select
              key={i}
              label={s.days.length > 1 ? (i ? 'Segundo pago' : 'Primer pago') : '¿Qué día?'}
              value={String(Math.min(d, 30))}
              onChange={(e) =>
                onChange({
                  ...s,
                  days: s.days.map((x, k) => (k === i ? Number(e.target.value) : x)),
                })
              }
              options={MONTH_DAYS}
            />
          ))}
        </div>
      )}
      {s.type === 'every' && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Cada cuántos"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              value={s.every || ''}
              onChange={(e) =>
                onChange({
                  ...s,
                  every: Math.min(365, Math.max(1, Math.round(Number(e.target.value)) || 1)),
                })
              }
            />
            <Select
              label="Días o meses"
              value={unit}
              onChange={(e) => onChange({ ...s, unit: e.target.value as 'days' | 'months' })}
              options={[
                { value: 'days', label: 'días' },
                { value: 'months', label: 'meses' },
              ]}
            />
          </div>
          <Input
            label="Un día que te pagaron o te van a pagar"
            type="date"
            value={s.anchor ?? ''}
            onChange={(e) => e.target.value && onChange({ ...s, anchor: e.target.value })}
            hint="De ahí cuento los demás."
          />
        </>
      )}
      {byDate && (
        <Select
          label="Si cae en sábado o domingo"
          value={s.weekend ?? ''}
          onChange={(e) =>
            onChange({ ...s, weekend: (e.target.value || undefined) as PaydaySchedule['weekend'] })
          }
          options={[
            { value: '', label: 'Me cae ese mismo día' },
            { value: 'before', label: 'Me cae antes, el viernes' },
            { value: 'after', label: 'Me cae después, el lunes' },
          ]}
        />
      )}
    </div>
  );
}
