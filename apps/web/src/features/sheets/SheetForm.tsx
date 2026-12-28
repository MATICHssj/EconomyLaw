import { useState } from 'react';
import { ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react';
import {
  newId,
  TRACKER_COLUMN_TYPES,
  TRACKER_MODE_INFO,
  TRACKER_MODES,
  type Tracker,
  type TrackerColumn,
  type TrackerMode,
} from '@fina/core';
import { IconPicker, type IconName } from '@/components/icons';
import { Button, IconButton, Input, MoneyInput, Select, Sheet } from '@/components/ui';
import { toast } from '@/stores/ui';

const TYPE_LABELS: Record<TrackerColumn['type'], string> = {
  text: 'Texto',
  money: 'Dinero',
  date: 'Fecha',
  check: 'Palomita',
  person: 'Persona',
  choice: 'Lista de opciones',
  flow: 'Entra o sale',
};
const ICONS: IconName[] = [
  'note',
  'card',
  'scale',
  'sliders',
  'hammer',
  'house',
  'bed',
  'basket',
  'store',
  'people',
  'piggy',
  'cake',
  'check',
  'plane',
  'car',
  'heart',
  'school',
  'dog',
  'gym',
  'gift',
  'tools',
  'phone',
  'chartLine',
  'baby',
];
/** Qué columnas necesita cada cuenta para poder salir. */
const NEEDS: Record<TrackerMode, Partial<Record<TrackerColumn['type'], number>>> = {
  sum: {},
  remaining: { money: 1 },
  pending: { money: 1, check: 1 },
  balance: { money: 1, flow: 1 },
  profit: { money: 2 },
  compare: { money: 2 },
  shared: { money: 1, person: 1 },
  checks: { check: 1 },
};
export function missingColumns(t: Pick<Tracker, 'mode' | 'columns'>): string[] {
  return Object.entries(NEEDS[t.mode]).flatMap(([type, n]) => {
    const have = t.columns.filter((c) => c.type === type).length;
    return have >= n ? [] : [`${n - have} de “${TYPE_LABELS[type as TrackerColumn['type']]}”`];
  });
}

/** Lista de nombres: escribe y agrega. */
export function PeopleField({
  value,
  onChange,
  label = '¿Entre quiénes?',
}: {
  value: string[];
  onChange: (v: string[]) => void;
  label?: string;
}) {
  const [name, setName] = useState('');
  const add = () => {
    const n = name.trim().slice(0, 40);
    if (n && !value.includes(n) && value.length < 12) onChange([...value, n]);
    setName('');
  };
  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Input
            label={label}
            value={name}
            placeholder="Un nombre"
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
        </div>
        <Button variant="soft" onClick={add} disabled={!name.trim()}>
          Agregar
        </Button>
      </div>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {value.map((n) => (
            <button
              key={n}
              type="button"
              aria-label={`Quitar a ${n}`}
              onClick={() => onChange(value.filter((x) => x !== n))}
              className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5 text-sm font-medium text-ink"
            >
              {n} <X className="h-3.5 w-3.5 text-muted" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Cambia nombre, ícono, qué calcula y las columnas de la hoja. */
export function SheetForm({
  sheet,
  onClose,
  onSave,
}: {
  sheet: Tracker;
  onClose: () => void;
  onSave: (t: Tracker) => void;
}) {
  const [d, setD] = useState(sheet);
  const setCol = (id: string, patch: Partial<TrackerColumn>) =>
    setD({ ...d, columns: d.columns.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  const move = (i: number, dir: -1 | 1) => {
    const columns = [...d.columns];
    [columns[i], columns[i + dir]] = [columns[i + dir]!, columns[i]!];
    setD({ ...d, columns });
  };
  const missing = missingColumns(d);

  function save() {
    // Si cambiaste el tipo o quitaste una columna, lo que ya no cabe se limpia.
    const kept = new Set(
      d.columns
        .filter((c) => {
          const old = sheet.columns.find((o) => o.id === c.id);
          const text = (t?: string) => t === 'text' || t === 'person' || t === 'choice';
          return !old || old.type === c.type || (text(old.type) && text(c.type));
        })
        .map((c) => c.id),
    );
    const rows = d.rows.map((r) => ({
      ...r,
      v: Object.fromEntries(Object.entries(r.v).filter(([k]) => kept.has(k))),
    }));
    if (missing.length)
      toast(`Para esa cuenta falta una columna: ${missing.join(' y ')}.`, 'error');
    else
      onSave({
        ...d,
        rows,
        name: d.name.trim(),
        columns: d.columns.map((c) => ({ ...c, name: c.name.trim() || TYPE_LABELS[c.type] })),
      });
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Editar hoja"
      focusFirstField={false}
      footer={
        <Button block disabled={!d.name.trim()} onClick={save}>
          Guardar
        </Button>
      }
    >
      <div className="space-y-4">
        <Input
          label="Nombre"
          value={d.name}
          maxLength={60}
          onChange={(e) => setD({ ...d, name: e.target.value })}
        />
        <Select
          label="¿Qué quieres que calcule?"
          value={d.mode}
          onChange={(e) => setD({ ...d, mode: e.target.value as TrackerMode })}
          options={TRACKER_MODES.map((m) => ({ value: m, label: TRACKER_MODE_INFO[m].label }))}
          hint={TRACKER_MODE_INFO[d.mode].hint}
        />
        {d.mode === 'remaining' && (
          <MoneyInput
            label="¿Cuánto cuesta en total?"
            value={d.goalCents ?? 0}
            onChange={(v) => setD({ ...d, goalCents: v || undefined })}
          />
        )}
        {(d.mode === 'remaining' || d.mode === 'shared' || d.people.length > 0) && (
          <PeopleField value={d.people} onChange={(people) => setD({ ...d, people })} />
        )}
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-medium text-ink">Columnas</legend>
          {d.columns.map((c, i) => (
            <div key={c.id} className="space-y-2 rounded-xl border border-line p-2">
              <div className="flex items-center gap-1">
                <Input
                  aria-label={`Nombre de la columna ${i + 1}`}
                  value={c.name}
                  maxLength={40}
                  onChange={(e) => setCol(c.id, { name: e.target.value })}
                />
                <IconButton
                  label={`Subir ${c.name}`}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                  className="disabled:opacity-30"
                >
                  <ChevronUp className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={`Bajar ${c.name}`}
                  disabled={i === d.columns.length - 1}
                  onClick={() => move(i, 1)}
                  className="disabled:opacity-30"
                >
                  <ChevronDown className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={`Quitar ${c.name}`}
                  disabled={d.columns.length === 1}
                  onClick={() => setD({ ...d, columns: d.columns.filter((x) => x.id !== c.id) })}
                  className="disabled:opacity-30"
                >
                  <Trash2 className="h-4 w-4 text-rose-600" />
                </IconButton>
              </div>
              <Select
                aria-label={`Tipo de ${c.name}`}
                value={c.type}
                onChange={(e) => setCol(c.id, { type: e.target.value as TrackerColumn['type'] })}
                options={TRACKER_COLUMN_TYPES.map((t) => ({ value: t, label: TYPE_LABELS[t] }))}
              />
              {c.type === 'choice' && (
                <Input
                  aria-label={`Opciones de ${c.name}`}
                  placeholder="Opciones separadas por comas"
                  defaultValue={(c.options ?? []).join(', ')}
                  onChange={(e) =>
                    setCol(c.id, {
                      options: e.target.value
                        .split(',')
                        .map((x) => x.trim().slice(0, 40))
                        .filter(Boolean)
                        .slice(0, 30),
                    })
                  }
                />
              )}
            </div>
          ))}
          {d.columns.length < 14 && (
            <Button
              variant="soft"
              block
              onClick={() =>
                setD({
                  ...d,
                  columns: [...d.columns, { id: newId(), name: 'Nueva columna', type: 'text' }],
                })
              }
            >
              <Plus className="h-4 w-4" /> Agregar columna
            </Button>
          )}
        </fieldset>
        <IconPicker value={d.icon} options={ICONS} onChange={(icon) => setD({ ...d, icon })} />
      </div>
    </Sheet>
  );
}
