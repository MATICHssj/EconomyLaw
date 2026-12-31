import { joinSums } from './numbers';
import {
  addDays,
  addMonths,
  daysInMonth,
  makeISODate,
  monthEnd,
  monthKey,
  splitISO,
  todayISO,
  weekday,
  type Frequency,
  type ISODate,
  type TxKind,
} from '@fina/core';
import { monthFromWord } from './dates';
import { guessCategory, normalizeWord, parse, type ParseContext } from './parse';

// ——————————————————— "pagar luz 500 el 15" ———————————————————

/** Algo por pagar o cobrar más adelante, para la agenda. */
export interface ParsedReminder {
  name: string;
  /** 0 = no dijiste cuánto. */
  amountCents: number;
  currency: string;
  direction: 'in' | 'out';
  kind: TxKind;
  date: ISODate;
  /** false = no dijiste el día y se usó el que venía por defecto. */
  dated: boolean;
  frequency: Frequency;
  categoryId?: string;
  accountId?: string;
  toAccountId?: string;
  merchant?: string;
  rawText: string;
}

export interface ReminderOptions {
  /** En la Agenda todo lo que escribes es un pendiente, aunque no digas "pagar". */
  always?: boolean;
  /** Día a usar si no dices cuándo. */
  defaultDate?: ISODate;
}

const WEEKDAYS: Record<string, number> = {
  domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6,
};
const SMALL: Record<string, number> = { un: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6 };
const FIRST = /^(primero|1ro|1ero)$/;
const LEAD = /^(el|la|este|esta|proximo|proxima|para|antes|del|dia|a|mas|tardar)$/;

interface When {
  date: ISODate;
  frequency?: Frequency;
  consumed: number[];
}

const dayOf = (t: string | undefined): number | null => {
  if (!t) return null;
  if (FIRST.test(t)) return 1;
  if (!/^\d{1,2}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= 31 ? n : null;
};

/** El próximo día N del mes (hoy cuenta). En meses cortos, el último día. */
function nextDayOfMonth(today: ISODate, day: number): ISODate {
  const { year, month } = splitISO(today);
  const here = makeISODate(year, month, Math.min(day, daysInMonth(year, month)));
  return here >= today ? here : addMonths(makeISODate(year, month, 1), 1, day);
}

/** Fechas hacia adelante: mañana, el viernes, el 15, 3 de enero, en 5 días, fin de mes, cada 10… */
export function findFutureDate(tokens: string[], today: ISODate): When | null {
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, k) => a + k);
  /** Suma las palabras de enlace de antes: "para el", "antes del", "el próximo". */
  const lead = (i: number) => {
    let a = i;
    while (a > 0 && LEAD.test(tokens[a - 1]!)) a--;
    return a;
  };
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    const n1 = tokens[i + 1];
    const n2 = tokens[i + 2];
    const prev = tokens[i - 1];

    if (t === 'cada' && n1) {
      const skip = n1 === 'dia' ? 1 : 0;
      const d = dayOf(tokens[i + 1 + skip]);
      if (d && !/^(dias?|semanas?|mes|meses)$/.test(tokens[i + 2 + skip] ?? ''))
        return { date: nextDayOfMonth(today, d), frequency: 'monthly', consumed: range(i, i + 1 + skip) };
      if (n1 in WEEKDAYS)
        return { date: addDays(today, (WEEKDAYS[n1]! - weekday(today) + 7) % 7 || 7), frequency: 'weekly', consumed: [i, i + 1] };
    }
    if (t === 'hoy') return { date: today, consumed: range(lead(i), i) };
    if (t === 'pasado' && n1 === 'manana') return { date: addDays(today, 2), consumed: [i, i + 1] };
    if (t === 'manana' && prev !== 'la') return { date: addDays(today, 1), consumed: range(lead(i), i) };
    if ((t === 'en' || t === 'dentro') && n1) {
      const at = t === 'dentro' && n1 === 'de' ? i + 2 : i + 1;
      const n = SMALL[tokens[at] ?? ''] ?? Number(tokens[at]);
      const unit = tokens[at + 1] ?? '';
      if (Number.isInteger(n) && n > 0 && n < 400) {
        const date = /^dias?$/.test(unit)
          ? addDays(today, n)
          : /^semanas?$/.test(unit)
            ? addDays(today, 7 * n)
            : /^(mes|meses)$/.test(unit)
              ? addMonths(today, n)
              : null;
        if (date) return { date, consumed: range(i, at + 1) };
      }
    }
    if (t === 'fin' && n1 === 'de' && n2 === 'mes')
      return { date: monthEnd(monthKey(today)), consumed: range(lead(i) === i && prev === 'a' ? i - 1 : lead(i), i + 2) };
    if (t === 'ultimo' && /^(dia|de|del)$/.test(n1 ?? '')) {
      const end = tokens.indexOf('mes', i);
      if (end > 0 && end - i <= 3) return { date: monthEnd(monthKey(today)), consumed: range(lead(i), end) };
    }
    if (/^(proxima|proximo)$/.test(t) && /^(semana|mes)$/.test(n1 ?? ''))
      return { date: n1 === 'semana' ? addDays(today, 7) : addMonths(today, 1), consumed: range(lead(i), i + 1) };
    if (/^(semana|mes)$/.test(t) && n1 === 'que' && n2 === 'viene')
      return { date: t === 'semana' ? addDays(today, 7) : addMonths(today, 1), consumed: range(lead(i), i + 2) };

    if (t in WEEKDAYS && !(t === 'domingo' && /^(mi|su|de)$/.test(prev ?? ''))) {
      // "el viernes 9 de enero": manda el número.
      if (dayOf(n1) && /^(el|este|proximo)$/.test(prev ?? '')) {
        const rest = findFutureDate(['el', ...tokens.slice(i + 1)], today);
        if (rest && rest.consumed[0] === 0)
          return { ...rest, consumed: [...range(lead(i), i), ...rest.consumed.filter((k) => k > 0).map((k) => k + i)] };
      }
      const diff = (WEEKDAYS[t]! - weekday(today) + 7) % 7;
      const end = n1 === 'que' && n2 === 'viene' ? i + 2 : n1 === 'proximo' ? i + 1 : i;
      return { date: addDays(today, diff || (prev === 'este' ? 0 : 7)), consumed: range(lead(i), end) };
    }

    // 2027-01-15, 15/01, 15/01/27
    const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    const dmy = t.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/);
    if (iso || dmy) {
      const day = Number(iso ? iso[3] : dmy![1]);
      const month = Number(iso ? iso[2] : dmy![2]);
      const y = iso ? iso[1] : dmy![3];
      if (day < 1 || day > 31 || month < 1 || month > 12) continue;
      const date = withYear(today, month, day, y);
      if (date) return { date, consumed: range(lead(i), i) };
      continue;
    }

    const day = dayOf(t);
    if (!day) continue;
    // "15 de enero (de 2027)"
    const at = n1 === 'de' ? i + 2 : i + 1;
    const month = monthFromWord(tokens[at] ?? '');
    if (month) {
      const yAt = /^(de|del)$/.test(tokens[at + 1] ?? '') ? at + 2 : at + 1;
      const y = /^20\d\d$/.test(tokens[yAt] ?? '') ? tokens[yAt] : undefined;
      const date = withYear(today, month, day, y);
      if (date) return { date, consumed: range(lead(i), y ? yAt : at) };
      continue;
    }
    // "el 15", "día 15", "antes del 15" (y no "el 15 msi")
    if (/^(el|dia|del)$/.test(prev ?? '') && !/^(msi|meses|mensualidades|pesos|dolares)$/.test(n1 ?? ''))
      return { date: nextDayOfMonth(today, day), consumed: range(lead(i), i) };
  }
  return null;
}

function withYear(today: ISODate, month: number, day: number, y?: string): ISODate | null {
  const { year } = splitISO(today);
  const on = (yy: number) => makeISODate(yy, month, Math.min(day, daysInMonth(yy, month)));
  if (y) {
    const date = on(Number(y) < 100 ? 2000 + Number(y) : Number(y));
    return date >= today ? date : null;
  }
  return on(year) >= today ? on(year) : on(year + 1);
}

/** Lo que deja claro que es un pendiente, aunque no digas el día. */
const STRONG = /^(recuerdame|recordarme|recordar|recordatorio|agendar|agendame|agenda)$/;
const WEAK = /^(pagar|pagarle|cobrar|cobrarle)$/;
const FILLER = /^(hay|que|tengo|debo|toca|me|de|del|el|la|los|las|lo|un|una|para|pago)$/;
const IN = /^(cobrar|cobrarle|pagan|depositan|pagaran|depositaran)$/;

function parseOne(text: string, ctx: ParseContext, opts: ReminderOptions, force: boolean): ParsedReminder | null {
  const today = ctx.today ?? todayISO();
  const words = text
    .replace(/\ba las? \d{1,2}(:\d\d)?\s*(am|pm|hrs?|horas)?\b/gi, ' ')
    .split(/\s+/)
    .map((raw) => ({ raw, norm: normalizeWord(raw) }))
    .filter((w) => w.norm);
  const when = findFutureDate(words.map((w) => w.norm), today);
  let rest = when ? words.filter((_, i) => !when.consumed.includes(i)) : words;

  // "cada dos meses" (la luz) no lo entiende el lector de gastos.
  let frequency = when?.frequency;
  const joined = rest.map((w) => w.norm).join(' ');
  const two = joined.match(/\b(cada (2|dos) meses|bimestral|bimestralmente)\b/);
  if (two) {
    frequency = 'bimonthly';
    const at = joined.slice(0, two.index).split(' ').filter(Boolean).length;
    rest = rest.filter((_, i) => i < at || i >= at + two[0].split(' ').length);
  }

  // Quita "recuérdame que hay que pagar la…" y anota qué dijo.
  let strong = false;
  let weak = false;
  let income = false;
  while (rest.length) {
    const w = rest[0]!.norm;
    if (STRONG.test(w)) strong = true;
    else if (WEAK.test(w) || IN.test(w)) weak = true;
    else if (!FILLER.test(w)) break;
    if (IN.test(w)) income = true;
    rest = rest.slice(1);
  }
  if (!force && !strong && !(weak && when)) return null;

  const body = rest.map((w) => w.raw).join(' ');
  if (!/\p{L}/u.test(body) && !income) return null;
  const lead = income ? 'me pagaron' : /\b(tarjeta|tdc)\b/i.test(body) ? 'pago' : '';
  let r = parse(`${lead} ${body}`.trim(), ctx);
  let amountCents = r.ok ? r.entry.amountCents : 0;
  if (!r.ok) {
    r = parse(`${lead} ${body} $1`.trim(), ctx);
    amountCents = 0;
  }
  if (!r.ok) return null;
  const e = r.entry;
  // Un pendiente solo es gasto, ingreso o abono a tu tarjeta.
  const kind: TxKind = income || e.kind === 'income' ? 'income' : e.kind === 'debt_payment' && e.toAccountId ? 'debt_payment' : 'expense';
  const name = (kind === 'debt_payment' ? body.replace(/\$?\d[\d.,]*/g, '').trim() : (e.merchant ?? e.description)) || body;
  return {
    name: (name.charAt(0).toUpperCase() + name.slice(1)).slice(0, 60),
    amountCents,
    currency: e.currency,
    direction: kind === 'income' ? 'in' : 'out',
    kind,
    date: when?.date ?? opts.defaultDate ?? addDays(today, 1),
    dated: !!when,
    frequency: frequency ?? e.recurrence ?? 'once',
    categoryId:
      kind === 'debt_payment'
        ? undefined
        : e.kind === kind
          ? e.categoryId
          : guessCategory(body, kind === 'income' ? 'income' : 'expense')?.categoryId,
    accountId: e.accountId,
    toAccountId: kind === 'debt_payment' ? e.toAccountId : undefined,
    merchant: kind === 'expense' ? e.merchant : undefined,
    rawText: text.trim(),
  };
}

/**
 * Lee pendientes: "pagar luz 500 el 15", "recuérdame el predial en 5 días",
 * "renta 7500 cada día 1, internet 499 el 10". Vacío = no es un pendiente.
 */
export function parseReminders(input: string, ctx: ParseContext = {}, opts: ReminderOptions = {}): ParsedReminder[] {
  const text = joinSums(input);
  if (!text.trim()) return [];
  const pieces = text
    .split(/\n|;|,(?=\s)/)
    .flatMap((p) => {
      const parts = p.split(/\s+y\s+/i);
      return parts.length > 1 && parts.every((x) => /\d/.test(x) && /\p{L}{3}/u.test(x)) ? parts : [p];
    })
    .map((p) => p.trim())
    .filter(Boolean);
  const whole = () => {
    const one = parseOne(text, ctx, opts, !!opts.always);
    return one ? [one] : [];
  };
  if (pieces.length < 2) return whole();
  // Manda cómo empieza la frase: "tacos 120, …" sigue siendo un gasto.
  if (!opts.always && !parseOne(text, ctx, opts, false)) return [];
  const all = pieces.map((p) => parseOne(p, ctx, opts, true));
  if (all.some((r) => !r)) return whole();
  const found = all as ParsedReminder[];
  // "luz 500, agua 200 el 15": el día vale para los que no lo dijeron.
  const dated = found.find((r) => r.dated);
  return found.map((r) => (r.dated || !dated ? r : { ...r, date: dated.date, dated: true }));
}
