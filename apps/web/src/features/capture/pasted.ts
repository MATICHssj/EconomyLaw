import { parseBankAmount, parseBankDate } from '@fina/bank-profiles';
import { normalizeText, type TxKind } from '@fina/core';
import { guessCategory, parse, type ParseContext, type ParsedEntry } from '@fina/parser';

export interface PastedRow {
  raw: string;
  /** null = no encontré monto en ese renglón. */
  entry: ParsedEntry | null;
}

type Role = 'date' | 'out' | 'in' | 'amount' | 'skip' | 'kind' | 'text';

/** Qué trae cada columna, según su título. */
function roleOf(title: string): Role {
  const n = normalizeText(title);
  if (/fecha|^dia$/.test(n)) return 'date';
  if (/saldo|folio|referencia/.test(n)) return 'skip';
  if (/^(tipo|movimiento)$/.test(n)) return 'kind';
  if (/cargo|retiro|egreso|gasto/.test(n)) return 'out';
  if (/abono|deposito|ingreso|entrada/.test(n)) return 'in';
  if (/monto|importe|cantidad|total|precio|costo/.test(n)) return 'amount';
  return 'text';
}

const IN_WORD = /^(ingreso|entrada|abono|deposito)s?$/;
const OUT_WORD = /^(egreso|gasto|cargo|retiro|salida)s?$/;

function fromCells(cells: string[], roles: Role[] | null, ctx: ParseContext): ParsedEntry | null {
  let date: string | null = null;
  let cents: number | null = null;
  let kind: TxKind | null = null;
  const words: string[] = [];
  cells.forEach((cell, i) => {
    const role = roles?.[i];
    if (!cell || role === 'skip') return;
    const d = !date && (!role || role === 'date') ? parseBankDate(cell) : null;
    // Un número de cinco cifras solo es fecha de Excel si la columna dice "fecha".
    if (d && (role === 'date' || !/^\d+(\.\d+)?$/.test(cell))) {
      date = d;
      return;
    }
    if (role === 'date') return;
    const money = role === 'text' || role === 'kind' ? null : parseBankAmount(cell);
    if (money !== null) {
      if (cents !== null || money === 0) return;
      cents = Math.abs(money);
      if (role === 'out') kind = 'expense';
      if (role === 'in') kind = 'income';
      return;
    }
    const word = normalizeText(cell);
    if (IN_WORD.test(word)) kind = 'income';
    else if (OUT_WORD.test(word)) kind = 'expense';
    else words.push(cell);
  });
  if (cents === null) return null;
  const text = words.join(' ') || (kind === 'income' ? 'Ingreso' : 'Gasto');
  const amount: number = cents;
  const r = parse(`${text.replace(/\d+/g, ' ')} ${amount / 100}`, ctx);
  if (!r.ok) return null;
  const entry: ParsedEntry = {
    ...r.entry,
    amountCents: amount,
    amountMxnCents: amount,
    currency: 'MXN',
    fxRate: 1,
    installments: undefined,
    recurrence: undefined,
    description: (words[0] ?? text).slice(0, 120),
    rawText: cells.filter(Boolean).join(' ').slice(0, 300),
    date: date ?? r.entry.date,
  };
  return kind && kind !== entry.kind ? withKind(entry, kind) : entry;
}

/** Cambia entre gasto e ingreso, con una categoría que sí corresponda. */
export function withKind(entry: ParsedEntry, kind: 'expense' | 'income'): ParsedEntry {
  return {
    ...entry,
    kind,
    toAccountId: undefined,
    toAccountHint: undefined,
    categoryId:
      guessCategory(entry.description, kind)?.categoryId ??
      (kind === 'income' ? 'other_income' : 'review'),
  };
}

/** Texto copiado de Excel (columnas) o de notas y chats (un movimiento por renglón). */
export function readPasted(text: string, ctx: ParseContext = {}): PastedRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/, ''))
    .filter((l) => l.trim());
  let roles: Role[] | null = null;
  const out: PastedRow[] = [];
  for (const line of lines.slice(0, 300)) {
    if (!line.includes('\t')) {
      const r = parse(line.trim(), ctx);
      out.push({ raw: line.trim(), entry: r.ok ? r.entry : null });
      continue;
    }
    const cells = line.split('\t').map((c) => c.trim());
    // El renglón de títulos dice qué es cada columna; no es un movimiento.
    const titles: Role[] = cells.map(roleOf);
    if (!cells.some((c) => /\d/.test(c)) && titles.some((t) => t !== 'text')) {
      roles = titles;
      continue;
    }
    out.push({ raw: cells.filter(Boolean).join(' · '), entry: fromCells(cells, roles, ctx) });
  }
  return out;
}
