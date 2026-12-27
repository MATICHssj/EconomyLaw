import { normalizeText } from '@fina/core';
import { parseBankAmount, parseBankDate, rowHash, type ImportedRow } from './statements';

/**
 * Hojas de cálculo hechas a mano: varias hojas, y en cada una varias tablas lado a lado
 * (Fecha · Tipo · Concepto · Monto). Aquí se encuentran esas tablas aunque falte algún
 * título o empiecen en cualquier columna.
 */
export type Cell = string | number | boolean | Date | null | undefined;
export interface SheetRows {
  name: string;
  rows: Cell[][];
}

export interface LedgerRow extends ImportedRow {
  who?: string;
}
export interface LedgerTable {
  id: string;
  sheet: string;
  title: string;
  /** 'payments': abonos a algo que se va pagando (trae saldo restante y no dice ingreso/egreso). */
  kind: 'ledger' | 'payments';
  rows: LedgerRow[];
  /** Dice en cada renglón si fue ingreso o egreso. */
  hasType: boolean;
  /** Personas que aparecen en la columna "Quién". */
  people: string[];
  inCents: number;
  outCents: number;
  /** Solo 'payments': lo último que decía "saldo restante". */
  remainingCents?: number;
  /** Renglones con fecha o monto que no se entendieron. */
  skipped: number;
}

const DATE = /^(fecha|dia|date)\b/;
const HEAD = {
  type: /^(tipo|movimiento|ingreso ?\/ ?egreso)$/,
  amount: /^(monto|importe|cantidad|valor|abono|pago)$/,
  remaining: /^(saldo|saldo restante|restante|falta|por pagar)$/,
  who: /^(quien|persona|nombre|pago quien|quien pago)$/,
  description: /^(concepto|descripcion|lugar|detalle|motivo|gasto|que)$/,
};
const IN = /^(ingreso|entrada|abono|deposito|pago recibido|rendimiento)/;
const OUT = /^(egreso|gasto|salida|cargo|compra|retiro)/;

const isBlank = (c: Cell) => c === null || c === undefined || (typeof c === 'string' && !c.trim());
const text = (c: Cell) => (isBlank(c) || c instanceof Date || typeof c === 'boolean' ? '' : String(c).trim());
const norm = (c: Cell) => normalizeText(text(c));

function toDate(c: Cell): string | null {
  if (c instanceof Date) return Number.isNaN(c.getTime()) ? null : c.toISOString().slice(0, 10);
  // Excel guarda las fechas como días desde 1900: 36526 = año 2000, 73050 = año 2099.
  if (typeof c === 'number')
    return c >= 36526 && c <= 73050 ? new Date(Math.round((c - 25569) * 86400000)).toISOString().slice(0, 10) : null;
  return typeof c === 'string' ? parseBankDate(c) : null;
}
function toCents(c: Cell): number | null {
  if (typeof c === 'number') return Number.isFinite(c) ? Math.round(c * 100) : null;
  return typeof c === 'string' && /\d/.test(c) ? parseBankAmount(c) : null;
}

export function detectLedgers(sheets: SheetRows[]): LedgerTable[] {
  const out: LedgerTable[] = [];
  for (const { name, rows } of sheets) {
    rows.forEach((head, r) => {
      const starts = head.flatMap((c, i) => (DATE.test(norm(c)) ? [i] : []));
      starts.forEach((start, k) => {
        const table = readTable(name, rows, r, start, Math.min(starts[k + 1] ?? Infinity, start + 9));
        if (table) out.push(table);
      });
    });
  }
  return out;
}

function readTable(sheet: string, rows: Cell[][], r: number, start: number, limit: number): LedgerTable | null {
  const head = rows[r]!;
  // La tabla termina donde empieza otra lista de fechas en la misma columna.
  let end = rows.length;
  for (let i = r + 1; i < rows.length; i++)
    if (DATE.test(norm(rows[i]?.[start]))) {
      end = i;
      break;
    }
  const body = rows.slice(r + 1, end).filter((x) => x.slice(start, limit).some((c) => !isBlank(c)));
  const dated = body.filter((x) => toDate(x[start]) !== null);
  if (!dated.length) return null;

  const cols: number[] = [];
  for (let c = start + 1; c < limit; c++) {
    const used = !isBlank(head[c]) || dated.some((x) => !isBlank(x[c]));
    if (!used && cols.some((x) => dated.some((d) => typeof d[x] === 'number'))) break;
    if (used) cols.push(c);
  }
  const numbers = (c: number) => dated.filter((x) => typeof x[c] !== 'boolean' && toCents(x[c]) !== null && !(x[c] instanceof Date)).length;
  const words = (c: number) => dated.filter((x) => typeof x[c] === 'string' && toCents(x[c]) === null && !isBlank(x[c])).length;
  const byHead = (re: RegExp) => cols.find((c) => re.test(norm(head[c])));

  const remaining = byHead(HEAD.remaining);
  const named = byHead(HEAD.amount);
  const amount =
    named !== undefined && numbers(named)
      ? named
      : cols.filter((c) => c !== remaining && numbers(c) > 0).sort((a, b) => numbers(b) - numbers(a))[0];
  if (amount === undefined) return null;
  const type = byHead(HEAD.type) ?? cols.find((c) => dated.some((x) => /^(ingreso|egreso)$/.test(norm(x[c]))));
  const who = byHead(HEAD.who);
  const taken = new Set([amount, type, who, remaining]);
  // Tras el monto empiezan otras cuentas (resúmenes): solo cuentan los textos de antes o con título.
  const descriptions = cols.filter((c) => !taken.has(c) && (HEAD.description.test(norm(head[c])) || c < amount) && words(c) > 0);

  const title = [rows[r - 1], rows[r - 2], rows[r - 3]].map((x) => x?.slice(start, limit).map(text).find((t) => t && !/^\d/.test(t))).filter(Boolean).pop() || sheet;
  const result: LedgerRow[] = [];
  let skipped = 0;
  let last: string | null = null;
  let remainingCents: number | undefined;
  for (const x of body) {
    const cents = toCents(x[amount]);
    // Sin fecha pero con tipo o concepto: es del mismo día que el de arriba.
    const labelled = [type, ...descriptions].some((c) => c !== undefined && !isBlank(x[c]));
    const date: string | null = toDate(x[start]) ?? (isBlank(x[start]) && labelled ? last : null);
    if (!date || !cents) {
      if (date || (cents && labelled)) skipped++;
      continue;
    }
    last = date;
    const kindText = type === undefined ? '' : norm(x[type]);
    const direction = IN.test(kindText) ? 'in' : OUT.test(kindText) ? 'out' : cents < 0 ? 'in' : 'out';
    const parts = [...new Set(descriptions.map((c) => text(x[c])).filter(Boolean))];
    const description = (parts.join(' · ') || (type !== undefined && text(x[type])) || title).slice(0, 120);
    const amountCents = Math.abs(cents);
    const person = who === undefined ? '' : text(x[who]);
    if (remaining !== undefined) remainingCents = toCents(x[remaining]) ?? remainingCents;
    result.push({ date, description, amountCents, direction, hash: rowHash(date, amountCents, description, direction), ...(person ? { who: person.slice(0, 40) } : {}) });
  }
  if (!result.length) return null;
  const sum = (d: 'in' | 'out') => result.filter((x) => x.direction === d).reduce((s, x) => s + x.amountCents, 0);
  return {
    id: `${sheet}:${r}:${start}`,
    sheet,
    title: title.slice(0, 60),
    kind: type === undefined && remaining !== undefined ? 'payments' : 'ledger',
    rows: result,
    hasType: type !== undefined,
    people: [...new Set(result.flatMap((x) => (x.who ? [x.who] : [])))].slice(0, 10),
    inCents: sum('in'),
    outCents: sum('out'),
    ...(remainingCents === undefined ? {} : { remainingCents: Math.max(0, remainingCents) }),
    skipped,
  };
}
