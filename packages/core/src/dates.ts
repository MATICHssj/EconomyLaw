/**
 * Fechas como texto 'YYYY-MM-DD' (fecha local del usuario, sin horas) para evitar
 * errores de zona horaria. Toda la aritmética se hace en UTC.
 */

export type ISODate = string; // 'YYYY-MM-DD'
export type MonthKey = string; // 'YYYY-MM'

const pad = (n: number) => String(n).padStart(2, '0');

/** Fecha local (del dispositivo o de la zona indicada) en formato ISO corto. */
export function toISODate(d: Date, timeZone?: string): ISODate {
  if (timeZone) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
    return parts; // en-CA => YYYY-MM-DD
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO(now: Date = new Date(), timeZone?: string): ISODate {
  return toISODate(now, timeZone);
}

export function parseISODate(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

export function formatISO(d: Date): ISODate {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function makeISODate(year: number, month1: number, day: number): ISODate {
  const dim = daysInMonth(year, month1);
  return `${year}-${pad(month1)}-${pad(Math.min(Math.max(day, 1), dim))}`;
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

export function addDays(iso: ISODate, days: number): ISODate {
  const d = parseISODate(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return formatISO(d);
}

/** Suma meses respetando el fin de mes (31 ene + 1 mes = 28/29 feb). */
export function addMonths(iso: ISODate, months: number, preferredDay?: number): ISODate {
  const { year, month, day } = splitISO(iso);
  const total = year * 12 + (month - 1) + months;
  const y = Math.floor(total / 12);
  const m = (total % 12) + 1;
  return makeISODate(y, m, preferredDay ?? day);
}

export function splitISO(iso: ISODate): { year: number; month: number; day: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { year: y ?? 1970, month: m ?? 1, day: d ?? 1 };
}

export function daysBetween(from: ISODate, to: ISODate): number {
  return Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / 86_400_000);
}

export function monthKey(iso: ISODate): MonthKey {
  return iso.slice(0, 7);
}

export function monthStart(key: MonthKey): ISODate {
  return `${key}-01`;
}

export function monthEnd(key: MonthKey): ISODate {
  const [y, m] = key.split('-').map(Number);
  return makeISODate(y ?? 1970, m ?? 1, 31);
}

export function addMonthsKey(key: MonthKey, n: number): MonthKey {
  return monthKey(addMonths(monthStart(key), n));
}

export function monthsBetweenKeys(a: MonthKey, b: MonthKey): number {
  const [ya, ma] = a.split('-').map(Number);
  const [yb, mb] = b.split('-').map(Number);
  return ((yb ?? 0) - (ya ?? 0)) * 12 + ((mb ?? 0) - (ma ?? 0));
}

/** 0 = domingo … 6 = sábado */
export function weekday(iso: ISODate): number {
  return parseISODate(iso).getUTCDay();
}

export function startOfWeek(iso: ISODate, weekStartsOn = 1): ISODate {
  const wd = weekday(iso);
  const diff = (wd - weekStartsOn + 7) % 7;
  return addDays(iso, -diff);
}

export function isBetween(iso: ISODate, from: ISODate, to: ISODate): boolean {
  return iso >= from && iso <= to;
}

export const MONTHS_ES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

export const MONTHS_ES_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'] as const;

export const WEEKDAYS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;

/** "15 de noviembre" */
export function formatLongDate(iso: ISODate, withYear = false): string {
  const { year, month, day } = splitISO(iso);
  return `${day} de ${MONTHS_ES[month - 1]}${withYear ? ` de ${year}` : ''}`;
}

/** "15 nov" */
export function formatShortDate(iso: ISODate): string {
  const { month, day } = splitISO(iso);
  return `${day} ${MONTHS_ES_SHORT[month - 1]}`;
}

export function formatMonthKey(key: MonthKey, withYear = true): string {
  const [y, m] = key.split('-').map(Number);
  const name = MONTHS_ES[(m ?? 1) - 1] ?? '';
  const cap = name.charAt(0).toUpperCase() + name.slice(1);
  return withYear ? `${cap} ${y}` : cap;
}

/** "Hoy", "Ayer", "Lunes 3 nov" … */
export function formatRelativeDay(iso: ISODate, today: ISODate): string {
  const diff = daysBetween(iso, today);
  if (diff === 0) return 'Hoy';
  if (diff === 1) return 'Ayer';
  if (diff === -1) return 'Mañana';
  const wd = WEEKDAYS_ES[weekday(iso)] ?? '';
  const label = `${wd.charAt(0).toUpperCase()}${wd.slice(1)} ${formatShortDate(iso)}`;
  const { year } = splitISO(iso);
  return year !== splitISO(today).year ? `${label} ${year}` : label;
}

export type PayFrequency = 'weekly' | 'biweekly' | 'monthly' | 'every' | 'irregular';

export interface PaydaySchedule {
  type: PayFrequency;
  /**
   * weekly: días de la semana (0 = domingo), uno o varios; biweekly y monthly: días del mes
   * (30 y 31 = último día); every e irregular: vacío.
   */
  days: number[];
  /** Solo "every": cada cuántos días o meses, contando desde `anchor` (un día que te pagaron). */
  every?: number;
  unit?: 'days' | 'months';
  anchor?: ISODate;
  /** Si el día cae en sábado o domingo: el viernes antes o el lunes después. */
  weekend?: 'before' | 'after';
}

export const DEFAULT_PAYDAY: PaydaySchedule = { type: 'biweekly', days: [15, 30] };

function moveOffWeekend(date: ISODate, rule: PaydaySchedule['weekend']): ISODate {
  const wd = weekday(date);
  if (!rule || (wd !== 0 && wd !== 6)) return date;
  if (rule === 'before') return addDays(date, wd === 6 ? -1 : -2);
  return addDays(date, wd === 6 ? 2 : 1);
}

/** Días de pago alrededor de una fecha (al menos uno antes y uno después), en orden. */
function paydaysAround(date: ISODate, s: PaydaySchedule): ISODate[] {
  let raw: ISODate[] = [];
  if (s.type === 'weekly') {
    for (let i = -7; i <= 7; i++) {
      const d = addDays(date, i);
      if (s.days.includes(weekday(d))) raw.push(d);
    }
    return raw;
  }
  if (s.type === 'every') {
    const n = Math.max(1, Math.round(s.every ?? 14));
    if (!s.anchor) return [];
    if (s.unit === 'months') {
      const a = splitISO(s.anchor);
      const now = splitISO(date);
      const k = Math.floor((now.year * 12 + now.month - (a.year * 12 + a.month)) / n);
      for (let i = k - 2; i <= k + 2; i++) raw.push(addMonths(s.anchor, i * n));
    } else {
      const k = Math.floor(daysBetween(s.anchor, date) / n);
      // De sobra, por si el fin de semana mueve alguno.
      const extra = Math.ceil(4 / n) + 1;
      for (let i = k - extra; i <= k + extra; i++) raw.push(addDays(s.anchor, i * n));
    }
  } else if (s.type === 'biweekly' || s.type === 'monthly') {
    const { year, month } = splitISO(date);
    for (let i = -2; i <= 2; i++) {
      const total = year * 12 + (month - 1) + i;
      const y = Math.floor(total / 12);
      const m = (total % 12) + 1;
      const dim = daysInMonth(y, m);
      for (const d of s.days) raw.push(makeISODate(y, m, d >= 30 ? dim : Math.min(d, dim)));
    }
  }
  raw = raw.map((d) => moveOffWeekend(d, s.weekend));
  return [...new Set(raw)].sort();
}

/** Próximo día de pago (>= hoy). Para quincenas, el "30" significa fin de mes. */
export function nextPayday(today: ISODate, schedule: PaydaySchedule): ISODate | null {
  return paydaysAround(today, schedule).find((c) => c >= today) ?? null;
}

/** Día de pago anterior (< hoy) — inicio del "periodo" actual. */
export function previousPayday(today: ISODate, schedule: PaydaySchedule): ISODate | null {
  return paydaysAround(today, schedule).findLast((c) => c < today) ?? null;
}

/** Cuántas veces te cae al mes, en promedio. */
export function paydaysPerMonth(s: PaydaySchedule): number {
  switch (s.type) {
    case 'weekly':
      return (52 / 12) * Math.max(1, s.days.length);
    case 'biweekly':
    case 'monthly':
      return Math.max(1, new Set(s.days).size);
    case 'every': {
      const n = Math.max(1, s.every ?? 14);
      return s.unit === 'months' ? 1 / n : 365 / 12 / n;
    }
    default:
      return 1;
  }
}

/** "Cada viernes", "Los días 10 y 25 (si es fin de semana, el viernes antes)", "Cada 14 días". */
export function describePayday(s: PaydaySchedule): string {
  const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} y ${xs.at(-1)}` : (xs[0] ?? ''));
  const days = [...new Set(s.days)].sort((a, b) => a - b);
  let text = 'Cuando cae';
  if (s.type === 'weekly') {
    if (days.length === 7) return 'Todos los días';
    // De lunes a domingo.
    return `Cada ${list([...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => WEEKDAYS_ES[d] ?? ''))}`;
  }
  if (s.type === 'biweekly' || s.type === 'monthly') {
    const names = days.map((d) => (d >= 30 ? 'último' : String(d)));
    text = days.length > 1 ? `Los días ${list(names)} de cada mes` : `Cada mes, el ${days[0]! >= 30 ? 'último día' : `día ${days[0]}`}`;
  } else if (s.type === 'every') {
    const n = s.every ?? 14;
    text = s.unit === 'months' ? (n === 1 ? 'Cada mes' : `Cada ${n} meses`) : `Cada ${n} días`;
  } else return text;
  if (s.weekend === 'before') text += ' (si es fin de semana, antes)';
  if (s.weekend === 'after') text += ' (si es fin de semana, el lunes)';
  return text;
}
