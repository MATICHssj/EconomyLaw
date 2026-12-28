import {
  MAX_TRACKER_ROWS,
  newId,
  todayISO,
  trackerToTable,
  type FoundTable,
  type Tracker,
  type TrackerRow,
} from '@fina/core';
import { useData } from '@/stores/data';
import { applyChanges, clean, commitWithUndo, find } from './actions';
import { saveFile } from './exporter';

const stamp = () => new Date().toISOString();

/** Guarda la hoja. Sin mensaje no avisa (palomitas y cambios chiquitos). */
export async function saveSheet(sheet: Tracker, message?: string): Promise<void> {
  const prev = find('trackers', sheet.id);
  const change = {
    space: 'personal' as const,
    col: 'trackers' as const,
    before: prev ? clean(prev) : null,
    after: { ...clean(sheet), updatedAt: stamp() },
  };
  if (message) await commitWithUndo([change], message);
  else await applyChanges([change]);
}

/** Cambia la versión más nueva de la hoja (no la que quedó en pantalla). */
async function edit(id: string, fn: (t: Tracker) => Tracker, message?: string) {
  const cur = find('trackers', id);
  if (cur) await saveSheet(fn(clean(cur) as Tracker), message);
}

export const saveRow = (id: string, row: TrackerRow) =>
  edit(id, (t) => ({
    ...t,
    rows: t.rows.some((r) => r.id === row.id)
      ? t.rows.map((r) => (r.id === row.id ? row : r))
      : [...t.rows, row].slice(0, MAX_TRACKER_ROWS),
  }));

export const removeRow = (id: string, rowId: string) =>
  edit(id, (t) => ({ ...t, rows: t.rows.filter((r) => r.id !== rowId) }), 'Renglón borrado');

export const moveRow = (id: string, rowId: string, dir: -1 | 1) =>
  edit(id, (t) => {
    const rows = [...t.rows];
    const i = rows.findIndex((r) => r.id === rowId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= rows.length) return t;
    [rows[i], rows[j]] = [rows[j]!, rows[i]!];
    return { ...t, rows };
  });

export const toggleCheck = (id: string, rowId: string, colId: string) =>
  edit(id, (t) => ({
    ...t,
    rows: t.rows.map((r) =>
      r.id === rowId ? { ...r, v: { ...r.v, [colId]: r.v[colId] !== true } } : r,
    ),
  }));

/** Empezar otra vez: quita todas las palomitas y deja los renglones. */
export const clearChecks = (id: string) =>
  edit(
    id,
    (t) => {
      const checks = new Set(t.columns.filter((c) => c.type === 'check').map((c) => c.id));
      return {
        ...t,
        rows: t.rows.map((r) => ({
          ...r,
          v: Object.fromEntries(Object.entries(r.v).filter(([k]) => !checks.has(k))),
        })),
      };
    },
    'Listo: sin palomitas',
  );

export async function copySheet(sheet: Tracker): Promise<string> {
  const id = newId();
  await saveSheet(
    {
      ...clean(sheet),
      id,
      name: `${sheet.name} (copia)`.slice(0, 60),
      pinned: false,
      createdAt: stamp(),
      updatedAt: stamp(),
    },
    'Hoja copiada',
  );
  return id;
}

export async function deleteSheet(sheet: Tracker): Promise<void> {
  await commitWithUndo(
    [{ space: 'personal', col: 'trackers', before: clean(sheet), after: null }],
    `Se borró “${sheet.name}”`,
  );
}

/** Las tablas que elegiste de tu Excel, cada una como hoja. */
export async function importTables(tables: FoundTable[]): Promise<void> {
  const now = stamp();
  await commitWithUndo(
    tables.map((t) => ({
      space: 'personal' as const,
      col: 'trackers' as const,
      before: null,
      after: {
        id: newId(),
        name: t.title,
        icon: 'i:note',
        mode: t.mode,
        people: [],
        columns: t.columns,
        rows: t.rows.map((v) => ({ id: newId(), v })),
        pinned: false,
        archived: false,
        createdAt: now,
        updatedAt: now,
      },
    })),
    tables.length === 1 ? `Listo: “${tables[0]!.title}”` : `Listo: ${tables.length} hojas nuevas`,
  );
}

export async function exportSheet(sheet: Tracker): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file');
  const [head, ...rows] = trackerToTable(sheet);
  const data = [
    head!.map((value) => ({ value: String(value), fontWeight: 'bold' as const })),
    ...rows.map((r) =>
      r.map((v) =>
        typeof v === 'number' ? { type: Number, value: v } : { type: String, value: v },
      ),
    ),
  ];
  const blob = (await writeXlsxFile(data as never, { buffer: false } as never)) as unknown as Blob;
  const name = sheet.name.replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'hoja';
  await saveFile(blob, `${name} ${todayISO()}.xlsx`);
}

export const useSheets = () => useData((s) => s.data.trackers);
