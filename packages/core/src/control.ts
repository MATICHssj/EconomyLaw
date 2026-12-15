import { addDays, addMonthsKey, daysBetween, MONTHS_ES, monthEnd, monthKey, type ISODate } from './dates';
import { normalizeText } from './ids';
import { formatMoney } from './money';
import { isSpending, spendingAmount, summarizePeriod } from './balances';
import type { InstallmentPlan, Transaction } from './schemas';

// ——————————————————— Por quincena ———————————————————

export interface Quincena {
  /** 'YYYY-MM-1' (del 1 al 15) o 'YYYY-MM-2' (del 16 al fin de mes). */
  key: string;
  from: ISODate;
  to: ISODate;
  /** "1ª quincena de diciembre" */
  label: string;
  /** "1–15 dic" */
  short: string;
}

const SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function quincenaFromKey(key: string): Quincena {
  const [y, m, half] = key.split('-');
  const mk = `${y}-${m}`;
  const first = half === '1';
  const to = first ? `${mk}-15` : monthEnd(mk);
  const month = Number(m);
  return {
    key,
    from: first ? `${mk}-01` : `${mk}-16`,
    to,
    label: `${first ? '1ª' : '2ª'} quincena de ${MONTHS_ES[month - 1]}`,
    short: `${first ? '1' : '16'}–${Number(to.slice(8))} ${SHORT[month - 1]}`,
  };
}

/** La quincena en la que cae una fecha. */
export function quincenaOf(date: ISODate): Quincena {
  return quincenaFromKey(`${monthKey(date)}-${Number(date.slice(8)) <= 15 ? 1 : 2}`);
}

/** Quincena n veces antes (-) o después (+). */
export function addQuincenas(q: Quincena, n: number): Quincena {
  const [y, m, half] = q.key.split('-');
  const index = Number(half) - 1 + n;
  const months = Math.floor(index / 2);
  const h = ((index % 2) + 2) % 2;
  return quincenaFromKey(`${addMonthsKey(`${y}-${m}`, months)}-${h + 1}`);
}

export interface QuincenaSummary extends Quincena {
  incomeCents: number;
  spentCents: number;
  byCategory: Record<string, number>;
}

/** Lo que te entró y lo que gastaste en las últimas quincenas (la más reciente al final). */
export function quincenaSummaries(
  transactions: Transaction[],
  plans: InstallmentPlan[],
  today: ISODate,
  count = 6,
): QuincenaSummary[] {
  const current = quincenaOf(today);
  const out: QuincenaSummary[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const q = addQuincenas(current, -i);
    const s = summarizePeriod(transactions, plans, q.from, q.to > today && i === 0 ? today : q.to);
    out.push({ ...q, incomeCents: s.incomeCents, spentCents: s.spentCents, byCategory: s.byCategory });
  }
  return out;
}

// ——————————————————— Cobros raros ———————————————————

export type ChargeAlertKind = 'price_up' | 'double' | 'unknown' | 'tiny';

export interface ChargeAlert {
  /** Estable: sirve para "ya lo revisé". */
  id: string;
  kind: ChargeAlertKind;
  txId: string;
  otherTxId?: string;
  name: string;
  title: string;
  text: string;
  amountCents: number;
  previousCents?: number;
  date: ISODate;
}

/** Fuentes que vienen del banco (no las anotaste tú). */
export const BANK_SOURCES: ReadonlyArray<Transaction['source']> = ['email', 'notification', 'import'];
const MANUAL_SOURCES: ReadonlyArray<Transaction['source']> = ['app', 'whatsapp', 'voice', 'shortcut', 'receipt'];

function chargeKey(tx: Transaction): string {
  return normalizeText(tx.merchant ?? tx.description)
    .replace(/[0-9#$.,+\-/*]+/g, ' ')
    .split(' ')
    .filter((w) => w.length > 2)
    .slice(0, 3)
    .join(' ');
}

/** Gastos que cambian cada vez (súper, comida, gasolina…): no son "subió de precio". */
const VARIABLE_CATEGORIES = new Set([
  'groceries',
  'food',
  'snacks',
  'coffee',
  'delivery',
  'gas',
  'transport',
  'clothing',
  'shopping',
  'entertainment',
  'health',
]);

const nameOf = (t: Transaction) => (t.merchant ?? t.description).trim() || 'Cargo';

/**
 * Cobros que vale la pena revisar:
 * - Una suscripción o cargo que se repite y subió de precio.
 * - El mismo cargo dos veces el mismo día o al día siguiente.
 * - Un comercio nuevo que llegó del banco con un cargo grande, en otra moneda o muy chiquito
 *   (así prueban a veces una tarjeta robada).
 */
export function unusualCharges(transactions: Transaction[], today: ISODate, windowDays = 45): ChargeAlert[] {
  const since = addDays(today, -windowDays);
  const expenses = transactions
    .filter((t) => t.kind === 'expense' && t.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const groups = new Map<string, Transaction[]>();
  for (const t of expenses) {
    const k = chargeKey(t);
    if (!k) continue;
    const arr = groups.get(k) ?? [];
    arr.push(t);
    groups.set(k, arr);
  }
  const out: ChargeAlert[] = [];

  // 1) Subió de precio: cargos parecidos y periódicos, y el último más caro.
  for (const list of groups.values()) {
    const real = list.filter((t) => t.source !== 'recurring');
    // Al menos 2 cobros iguales antes del último: así no confundimos el súper con una suscripción.
    if (real.length < 3) continue;
    const last = real[real.length - 1]!;
    if (last.date < since) continue;
    const prev = real.slice(0, -1).slice(-4);
    if (VARIABLE_CATEGORIES.has(last.categoryId ?? '')) continue;
    const prevAmounts = prev.map((t) => t.amountMxnCents);
    const base = prevAmounts[prevAmounts.length - 1]!;
    // Una suscripción cobra lo mismo cada vez (si es en dólares, varía un poco por el tipo de cambio).
    const tolerance = last.currency === 'MXN' ? Math.max(100, base * 0.01) : base * 0.03;
    if (!prevAmounts.every((a) => Math.abs(a - base) <= tolerance)) continue;
    const gap = daysBetween(prev[prev.length - 1]!.date, last.date);
    const periodic = (gap >= 26 && gap <= 35) || (gap >= 350 && gap <= 380) || (gap >= 6 && gap <= 8);
    if (!periodic) continue;
    const diff = last.amountMxnCents - base;
    if (diff < 500 || diff < base * 0.04 || diff > base * 0.6) continue;
    const yearly = gap >= 350 ? diff : gap <= 8 ? diff * 52 : diff * 12;
    out.push({
      id: `price_up:${last.id}`,
      kind: 'price_up',
      txId: last.id,
      name: nameOf(last),
      title: `${nameOf(last)} subió de precio`,
      text: `Antes pagabas ${formatMoney(base)} y ahora ${formatMoney(last.amountMxnCents)}: son ${formatMoney(yearly)} más al año. Revisa si te avisaron o si te conviene otro plan.`,
      amountCents: last.amountMxnCents,
      previousCents: base,
      date: last.date,
    });
  }

  // 2) Cobro doble: mismo comercio y mismo monto, el mismo día o al siguiente.
  const recent = expenses.filter((t) => t.date >= since);
  const seenPairs = new Set<string>();
  for (let i = 0; i < recent.length; i++) {
    const a = recent[i]!;
    for (let j = i + 1; j < recent.length; j++) {
      const b = recent[j]!;
      if (daysBetween(a.date, b.date) > 1) break;
      if (a.amountMxnCents !== b.amountMxnCents || chargeKey(a) !== chargeKey(b) || !chargeKey(a)) continue;
      if (a.duplicateOf === b.id || b.duplicateOf === a.id) continue;
      if (a.installmentPlanId || b.installmentPlanId || a.splitId || b.splitId) continue;
      const bothBank = BANK_SOURCES.includes(a.source) && BANK_SOURCES.includes(b.source);
      if (a.amountMxnCents < (bothBank ? 5_000 : 20_000)) continue;
      const pair = `${a.id}:${b.id}`;
      if (seenPairs.has(pair)) continue;
      seenPairs.add(pair);
      const manual = MANUAL_SOURCES.includes(a.source) && MANUAL_SOURCES.includes(b.source);
      out.push({
        id: `double:${pair}`,
        kind: 'double',
        txId: b.id,
        otherTxId: a.id,
        name: nameOf(b),
        title: manual ? `¿Anotaste dos veces ${nameOf(b)}?` : `¿Te cobraron dos veces en ${nameOf(b)}?`,
        text: `Hay dos cargos de ${formatMoney(b.amountMxnCents)} ${a.date === b.date ? 'el mismo día' : 'en días seguidos'}. ${
          manual ? 'Si es el mismo gasto, borra uno.' : 'Si solo compraste una vez, pide la aclaración a tu banco.'
        }`,
        amountCents: b.amountMxnCents,
        date: b.date,
      });
    }
  }

  // 3) Comercio nuevo que llegó del banco.
  const firstSeen = new Map<string, string>();
  for (const t of expenses) {
    const k = chargeKey(t);
    if (k && !firstSeen.has(k)) firstSeen.set(k, t.id);
  }
  for (const t of expenses) {
    if (t.date < addDays(today, -15) || !BANK_SOURCES.includes(t.source)) continue;
    const k = chargeKey(t);
    if (!k || firstSeen.get(k) !== t.id) continue;
    const foreign = t.currency !== 'MXN';
    if (t.amountMxnCents <= 2_000) {
      out.push({
        id: `tiny:${t.id}`,
        kind: 'tiny',
        txId: t.id,
        name: nameOf(t),
        title: `Cargo chiquito de un comercio nuevo: ${nameOf(t)}`,
        text: `Son ${formatMoney(t.amountMxnCents)}. A veces así prueban una tarjeta robada antes de hacer cargos grandes. Si no lo reconoces, avisa a tu banco.`,
        amountCents: t.amountMxnCents,
        date: t.date,
      });
    } else if (t.amountMxnCents >= 50_000 || foreign) {
      out.push({
        id: `unknown:${t.id}`,
        kind: 'unknown',
        txId: t.id,
        name: nameOf(t),
        title: `Cargo nuevo: ${nameOf(t)}`,
        text: `${formatMoney(t.amountMxnCents)}${foreign ? ` (en ${t.currency})` : ''} en un comercio que no habíamos visto. ¿Lo reconoces?`,
        amountCents: t.amountMxnCents,
        date: t.date,
      });
    }
  }

  return out.sort((a, b) => b.date.localeCompare(a.date));
}

// ——————————————————— Por persona o cosa (etiquetas) ———————————————————

export interface TagSummary {
  tag: string;
  totalCents: number;
  monthCents: number;
  count: number;
  lastDate: ISODate;
  /** Categoría donde más se gasta en esta etiqueta. */
  topCategoryId: string | null;
}

/** Cuánto gastas por persona o cosa (#coche, #mamá, #perro…). */
export function tagSummaries(transactions: Transaction[], today: ISODate): TagSummary[] {
  const month = monthKey(today);
  const map = new Map<string, TagSummary & { cats: Map<string, number> }>();
  for (const t of transactions) {
    if (!isSpending(t) || !t.tags.length) continue;
    const amount = spendingAmount(t);
    for (const raw of new Set(t.tags)) {
      const tag = raw.trim().toLowerCase();
      if (!tag) continue;
      const s =
        map.get(tag) ??
        { tag, totalCents: 0, monthCents: 0, count: 0, lastDate: t.date, topCategoryId: null, cats: new Map() };
      s.totalCents += amount;
      if (t.date.startsWith(month)) s.monthCents += amount;
      s.count++;
      if (t.date > s.lastDate) s.lastDate = t.date;
      const c = t.categoryId ?? 'other';
      s.cats.set(c, (s.cats.get(c) ?? 0) + amount);
      map.set(tag, s);
    }
  }
  return [...map.values()]
    .map(({ cats, ...s }) => ({
      ...s,
      topCategoryId: [...cats.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null,
    }))
    .sort((a, b) => b.monthCents - a.monthCents || b.totalCents - a.totalCents);
}

// ——————————————————— Garantías ———————————————————

export const WARRANTY_OPTIONS = [
  { months: 3, label: '3 meses' },
  { months: 6, label: '6 meses' },
  { months: 12, label: '1 año' },
  { months: 24, label: '2 años' },
  { months: 36, label: '3 años' },
] as const;

/** Hasta cuándo dura una garantía que empieza en `from`. */
export function warrantyEndDate(from: ISODate, months: number): ISODate {
  const target = addMonthsKey(monthKey(from), months);
  const day = Math.min(Number(from.slice(8)), Number(monthEnd(target).slice(8)));
  return `${target}-${String(day).padStart(2, '0')}`;
}

export interface WarrantyStatus {
  daysLeft: number;
  expired: boolean;
  /** Se vence en los próximos 30 días. */
  soon: boolean;
}

export function warrantyStatus(until: ISODate, today: ISODate): WarrantyStatus {
  const daysLeft = daysBetween(today, until);
  return { daysLeft, expired: daysLeft < 0, soon: daysLeft >= 0 && daysLeft <= 30 };
}
