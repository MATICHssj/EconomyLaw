import { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { Check, Copy, Download, Eraser, Pencil, Pin, PinOff, Plus, Trash2 } from 'lucide-react';
import {
  formatShortDate,
  MAX_TRACKER_ROWS,
  summarizeTracker,
  type Tracker,
  type TrackerColumn,
  type TrackerRow,
  placeHomeFirst,
} from '@fina/core';
import {
  Button,
  Card,
  EmptyState,
  IconButton,
  Money,
  PageHeader,
  Segmented,
  confirmDialog,
  cx,
} from '@/components/ui';
import {
  clearChecks,
  copySheet,
  deleteSheet,
  exportSheet,
  saveSheet,
  toggleCheck,
  useSheets,
} from '@/lib/sheets';
import { useStored } from '@/features/tools/useStored';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';
import { PrintButton } from '@/components/PrintButton';
import { blankRow, RowForm } from './RowForm';
import { SheetForm } from './SheetForm';
import { SheetSummary } from './SheetSummary';

/** Qué quiere decir el número gris de cada renglón. */
const PER_ROW: Partial<Record<Tracker['mode'], string>> = {
  remaining: 'Quedaba',
  balance: 'Quedaba',
  profit: 'Ganancia',
  compare: 'Falta',
};

export default function SheetPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const sheets = useSheets();
  const sheet = sheets.find((t) => t.id === id);
  const anyPinned = sheets.some((t) => t.pinned && !t.archived);
  const home = useData((s) => s.settings.home);
  const updateSettings = useData((s) => s.updateSettings);
  const [row, setRow] = useState<TrackerRow | null>(null);
  const [editing, setEditing] = useState(false);
  const [views, setViews] = useStored<Record<string, 'list' | 'table'>>('fina:hojas-vista', {});
  const summary = useMemo(() => (sheet ? summarizeTracker(sheet) : null), [sheet]);
  if (!sheet || !summary) return <Navigate to="/hojas" replace />;

  const checks = sheet.columns.filter((c) => c.type === 'check');
  const view = views[sheet.id] ?? (checks.length > 1 ? 'table' : 'list');
  const full = sheet.rows.length >= MAX_TRACKER_ROWS;
  const add = () => setRow(blankRow(sheet));

  return (
    <div className="space-y-4">
      <PageHeader
        title={sheet.name}
        back
        actions={
          <>
            <PrintButton />
            <IconButton
              label={sheet.pinned ? 'Quitar de Inicio' : 'Fijar en Inicio'}
              onClick={() => {
                // La primera que fijas sube hasta arriba de Inicio.
                if (!sheet.pinned && !anyPinned)
                  void updateSettings({ home: placeHomeFirst(home, 'sheets') });
                void saveSheet(
                  { ...sheet, pinned: !sheet.pinned },
                  sheet.pinned ? 'Ya no sale en Inicio' : 'Lista: ya sale en Inicio',
                );
              }}
            >
              {sheet.pinned ? <PinOff className="h-5 w-5" /> : <Pin className="h-5 w-5" />}
            </IconButton>
            <IconButton label="Editar hoja" onClick={() => setEditing(true)}>
              <Pencil className="h-5 w-5" />
            </IconButton>
          </>
        }
      />
      <SheetSummary sheet={sheet} />
      {sheet.rows.length === 0 ? (
        <EmptyState
          emoji={sheet.icon}
          title="Agrega tu primer renglón"
          text="Las cuentas de arriba se hacen solas."
          action={
            <Button onClick={add}>
              <Plus className="h-4 w-4" /> Agregar renglón
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex items-center gap-2">
            <Segmented
              className="flex-1"
              label="Cómo verla"
              value={view}
              onChange={(v) => setViews({ ...views, [sheet.id]: v })}
              options={[
                { value: 'list', label: 'Lista' },
                { value: 'table', label: 'Tabla' },
              ]}
            />
            <Button size="md" onClick={add} disabled={full}>
              <Plus className="h-4 w-4" /> Renglón
            </Button>
          </div>
          {full && (
            <p className="text-sm text-muted">
              Esta hoja ya tiene {MAX_TRACKER_ROWS} renglones, que es el máximo. Haz una copia para
              seguir.
            </p>
          )}
          {view === 'table' ? (
            <Table sheet={sheet} perRow={summary.perRow} onEdit={setRow} />
          ) : (
            <Card className="divide-y divide-line !p-0">
              {sheet.rows.map((r) => (
                <Row key={r.id} sheet={sheet} row={r} left={summary.perRow[r.id]} onEdit={setRow} />
              ))}
            </Card>
          )}
        </>
      )}
      <div className="flex flex-wrap gap-2">
        {checks.length > 0 && sheet.rows.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => void clearChecks(sheet.id)}>
            <Eraser className="h-4 w-4" /> Quitar palomitas
          </Button>
        )}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void copySheet(sheet).then((newId) => nav(`/hojas/${newId}`))}
        >
          <Copy className="h-4 w-4" /> Copiar hoja
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            void exportSheet(sheet).catch(() => toast('No se pudo crear el Excel.', 'error'))
          }
        >
          <Download className="h-4 w-4" /> Excel
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={async () => {
            if (
              await confirmDialog(`¿Borrar “${sheet.name}”?`, {
                text: 'Tus movimientos y cuentas no cambian.',
                danger: true,
                ok: 'Borrar',
              })
            )
              void deleteSheet(sheet);
          }}
        >
          <Trash2 className="h-4 w-4 text-rose-600" /> Borrar
        </Button>
      </div>
      <p className="px-1 text-sm text-muted">
        Lo que pones aquí es tuyo para organizarte: no mueve el saldo de tus cuentas ni sale en tus
        gastos.
      </p>
      {row && <RowForm sheet={sheet} row={row} onClose={() => setRow(null)} />}
      {editing && (
        <SheetForm
          sheet={sheet}
          onClose={() => setEditing(false)}
          onSave={(t) => {
            void saveSheet(t, 'Hoja guardada');
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

function CheckBox({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className="flex h-10 w-10 shrink-0 items-center justify-center"
    >
      <span
        className={cx(
          'flex h-6 w-6 items-center justify-center rounded-md border-2 transition',
          on ? 'border-accent-600 bg-accent-600 text-white' : 'border-muted/50',
        )}
      >
        {on && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
    </button>
  );
}

const plain = (c: TrackerColumn, r: TrackerRow): string => {
  const v = r.v[c.id];
  if (typeof v !== 'string' || !v) return '';
  if (c.type === 'flow') return v === 'in' ? 'Entra' : 'Sale';
  return c.type === 'date' ? formatShortDate(v) : v;
};
const rowTitle = (sheet: Tracker, r: TrackerRow) => {
  const main = sheet.columns.find((c) => c.type === 'text' && r.v[c.id]);
  const other = sheet.columns.find((c) => c.type !== 'flow' && plain(c, r));
  const col = main ?? other;
  return { col, text: col ? plain(col, r) : 'Sin nombre' };
};

function Row({
  sheet,
  row,
  left,
  onEdit,
}: {
  sheet: Tracker;
  row: TrackerRow;
  left?: number;
  onEdit: (r: TrackerRow) => void;
}) {
  const title = rowTitle(sheet, row);
  const checks = sheet.columns.filter((c) => c.type === 'check');
  const amounts = sheet.columns.filter((c) => c.type === 'money' && row.v[c.id] !== undefined);
  const rest = sheet.columns
    .filter((c) => c !== title.col && c.type !== 'money' && c.type !== 'check')
    .map((c) => plain(c, row))
    .filter(Boolean);
  const done = checks.length === 1 && row.v[checks[0]!.id] === true;
  return (
    <div className="flex items-center gap-1 pr-4 pl-2">
      {checks.length === 1 && (
        <CheckBox
          on={done}
          label={`${checks[0]!.name}: ${title.text}`}
          onClick={() => void toggleCheck(sheet.id, row.id, checks[0]!.id)}
        />
      )}
      <button
        type="button"
        onClick={() => onEdit(row)}
        className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-2 text-left"
      >
        <span className="min-w-0 flex-1">
          <span className={cx('block font-medium text-ink', done && 'text-muted line-through')}>
            {title.text}
          </span>
          {rest.length > 0 && (
            <span className="block truncate text-sm text-muted">{rest.join(' · ')}</span>
          )}
          {checks.length > 1 && (
            <span className="block text-sm text-muted">
              {checks.filter((c) => row.v[c.id] === true).length} de {checks.length}
            </span>
          )}
        </span>
        <span className="shrink-0 text-right">
          {amounts.map((c) => (
            <span key={c.id} className="block text-sm">
              {amounts.length > 1 && <span className="text-muted">{c.name} </span>}
              <Money cents={row.v[c.id] as number} className="font-semibold text-ink" />
            </span>
          ))}
          {left !== undefined && (
            <span className="block text-xs text-muted">
              {PER_ROW[sheet.mode]} <Money cents={left} />
            </span>
          )}
        </span>
      </button>
    </div>
  );
}

function Table({
  sheet,
  perRow,
  onEdit,
}: {
  sheet: Tracker;
  perRow: Record<string, number>;
  onEdit: (r: TrackerRow) => void;
}) {
  const extra = PER_ROW[sheet.mode] && Object.keys(perRow).length ? PER_ROW[sheet.mode] : undefined;
  const amounts = sheet.columns.filter((c) => c.type === 'money');
  return (
    <Card className="relative overflow-x-auto !p-0">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-muted">
            {sheet.columns.map((c) => (
              <th
                key={c.id}
                scope="col"
                className={cx(
                  'px-3 py-2 font-medium whitespace-nowrap',
                  c.type === 'money' && 'text-right',
                  c.type === 'check' && '!px-0 text-center',
                )}
              >
                {c.name}
              </th>
            ))}
            {extra && (
              <th scope="col" className="px-3 py-2 text-right font-medium">
                {extra}
              </th>
            )}
            <th className="w-10">
              <span className="sr-only">Editar</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {sheet.rows.map((r) => {
            const name = rowTitle(sheet, r).text;
            return (
              <tr key={r.id} className="border-b border-line last:border-0">
                {sheet.columns.map((c) => (
                  <td
                    key={c.id}
                    className={cx(
                      'px-3 py-1.5 text-ink',
                      c.type === 'money' && 'text-right whitespace-nowrap',
                      c.type === 'check' && '!px-0 text-center',
                      c.type === 'date' && 'whitespace-nowrap',
                    )}
                  >
                    {c.type === 'check' ? (
                      <CheckBox
                        on={r.v[c.id] === true}
                        label={`${c.name}: ${name}`}
                        onClick={() => void toggleCheck(sheet.id, r.id, c.id)}
                      />
                    ) : c.type === 'money' ? (
                      r.v[c.id] !== undefined && <Money cents={r.v[c.id] as number} />
                    ) : (
                      plain(c, r)
                    )}
                  </td>
                ))}
                {extra && (
                  <td className="px-3 py-1.5 text-right whitespace-nowrap text-muted">
                    {perRow[r.id] !== undefined && <Money cents={perRow[r.id]!} />}
                  </td>
                )}
                <td>
                  <IconButton label={`Editar ${name}`} onClick={() => onEdit(r)}>
                    <Pencil className="h-4 w-4" />
                  </IconButton>
                </td>
              </tr>
            );
          })}
        </tbody>
        {amounts.length > 0 && sheet.mode !== 'balance' && (
          <tfoot>
            <tr className="border-t border-line font-semibold text-ink">
              {sheet.columns.map((c, i) => (
                <td
                  key={c.id}
                  className={cx('px-3 py-2', c.type === 'money' && 'text-right whitespace-nowrap')}
                >
                  {c.type === 'money' ? (
                    <Money cents={sheet.rows.reduce((s, r) => s + (Number(r.v[c.id]) || 0), 0)} />
                  ) : (
                    i === 0 && 'Total'
                  )}
                </td>
              ))}
              {extra && <td />}
              <td />
            </tr>
          </tfoot>
        )}
      </table>
    </Card>
  );
}
