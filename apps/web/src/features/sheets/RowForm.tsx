import { useState } from 'react';
import { ChevronDown, ChevronUp, Trash2 } from 'lucide-react';
import {
  newId,
  todayISO,
  trackerPeople,
  type Tracker,
  type TrackerColumn,
  type TrackerRow,
} from '@fina/core';
import {
  Button,
  Chip,
  IconButton,
  Input,
  MoneyInput,
  Segmented,
  Sheet,
  Toggle,
} from '@/components/ui';
import { moveRow, removeRow, saveRow } from '@/lib/sheets';

export const blankRow = (t: Tracker): TrackerRow => ({
  id: newId(),
  v: Object.fromEntries(
    t.columns.flatMap((c): Array<[string, string]> =>
      c.type === 'flow'
        ? [[c.id, 'out']]
        : c.type === 'date' && t.mode === 'remaining'
          ? [[c.id, todayISO()]]
          : [],
    ),
  ),
});

export function RowForm({
  sheet,
  row,
  onClose,
}: {
  sheet: Tracker;
  row: TrackerRow;
  onClose: () => void;
}) {
  const [d, setD] = useState(row);
  const [round, setRound] = useState(0);
  const isNew = !sheet.rows.some((r) => r.id === row.id);
  const set = (id: string, value: string | number | boolean | null) => {
    const v = { ...d.v };
    if (value === null || value === '') delete v[id];
    else v[id] = value;
    setD({ ...d, v });
  };
  // Los que ya vienen puestos (hoy, "sale") no cuentan como escribir algo.
  const filled = sheet.columns.some(
    (c) => c.type !== 'flow' && d.v[c.id] !== undefined && d.v[c.id] !== blankRow(sheet).v[c.id],
  );

  return (
    <Sheet
      open
      onClose={onClose}
      title={isNew ? 'Nuevo renglón' : 'Editar renglón'}
      footer={
        <div className="flex gap-2">
          {!isNew && (
            <Button
              variant="secondary"
              aria-label="Borrar renglón"
              onClick={() => {
                void removeRow(sheet.id, row.id);
                onClose();
              }}
            >
              <Trash2 className="h-5 w-5 text-rose-600" />
            </Button>
          )}
          {isNew && (
            <Button
              variant="secondary"
              block
              disabled={!filled}
              onClick={() => {
                void saveRow(sheet.id, d);
                setD(blankRow(sheet));
                setRound(round + 1);
              }}
            >
              Guardar y otro
            </Button>
          )}
          <Button
            block
            disabled={!filled}
            onClick={() => {
              void saveRow(sheet.id, d);
              onClose();
            }}
          >
            Guardar
          </Button>
        </div>
      }
    >
      <div key={round} className="space-y-3">
        {sheet.columns.map((c) => (
          <CellField
            key={c.id}
            col={c}
            value={d.v[c.id]}
            people={trackerPeople(sheet)}
            onChange={(v) => set(c.id, v)}
          />
        ))}
        {!isNew && sheet.rows.length > 1 && (
          <div className="flex items-center justify-between text-sm text-muted">
            Mover en la lista
            <span className="flex">
              <IconButton label="Subir renglón" onClick={() => void moveRow(sheet.id, row.id, -1)}>
                <ChevronUp className="h-5 w-5" />
              </IconButton>
              <IconButton label="Bajar renglón" onClick={() => void moveRow(sheet.id, row.id, 1)}>
                <ChevronDown className="h-5 w-5" />
              </IconButton>
            </span>
          </div>
        )}
      </div>
    </Sheet>
  );
}

function CellField({
  col,
  value,
  people,
  onChange,
}: {
  col: TrackerColumn;
  value: string | number | boolean | undefined;
  people: string[];
  onChange: (v: string | number | boolean | null) => void;
}) {
  const text = typeof value === 'string' ? value : '';
  switch (col.type) {
    case 'money':
      return (
        <MoneyInput
          label={col.name}
          value={typeof value === 'number' ? value : 0}
          onChange={(v) => onChange(v || null)}
        />
      );
    case 'check':
      return (
        <Toggle label={col.name} checked={value === true} onChange={(v) => onChange(v || null)} />
      );
    case 'flow':
      return (
        <Segmented
          label={col.name}
          value={value === 'in' ? 'in' : 'out'}
          onChange={onChange}
          options={[
            { value: 'in', label: 'Entra' },
            { value: 'out', label: 'Sale' },
          ]}
        />
      );
    case 'person':
    case 'choice': {
      const options = col.type === 'person' ? people : (col.options ?? []);
      return (
        <div className="space-y-2">
          <Input
            label={col.name}
            value={text}
            maxLength={40}
            onChange={(e) => onChange(e.target.value)}
          />
          {options.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {options.map((o) => (
                <Chip key={o} active={o === text} onClick={() => onChange(o === text ? null : o)}>
                  {o}
                </Chip>
              ))}
            </div>
          )}
        </div>
      );
    }
    default:
      return (
        <Input
          label={col.name}
          type={col.type === 'date' ? 'date' : 'text'}
          value={text}
          maxLength={200}
          onChange={(e) => onChange(e.target.value)}
        />
      );
  }
}
