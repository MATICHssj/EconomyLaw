import { isIncome, isSpending, spendingAmount } from './balances';
import { addDays, addMonths, daysBetween, monthKey, nextPayday, paydaysPerMonth, previousPayday, WEEKDAYS_ES, weekday, type ISODate } from './dates';
import { newId, normalizeText } from './ids';

import type { Persona } from './personas';
import { IncomeSourceSchema, type IncomeKind, type IncomeSource, type Transaction } from './schemas';

/**
 * Tus ingresos pueden venir de varios lados a la vez: dos sueldos, un sueldo y un
 * negocio, el domingo y unas ventas… y algunos cambian de monto y de fecha
 * (comisiones, ventas, propinas). Aquí se calcula cuánto te cae en un mes normal,
 * cuánto en uno flojo (tu "base" para planear) y cuál es tu próximo ingreso.
 */

export interface IncomeKindInfo {
  label: string;
  icon: string;
  categoryId: string;
  schedule: IncomeSource['schedule'];
  variable: boolean;
  /** "hasta tu pago", "hasta que te vuelvan a dar"… */
  nextMoney: string;
  /** Texto de ayuda en el editor. */
  hint: string;
}

export const INCOME_KIND_INFO: Record<IncomeKind, IncomeKindInfo> = {
  salary: {
    label: 'Sueldo',
    icon: 'i:salary',
    categoryId: 'salary',
    schedule: { type: 'biweekly', days: [15, 30] },
    variable: false,
    nextMoney: 'hasta tu pago',
    hint: 'Lo que te depositan cada quincena, semana o mes.',
  },
  commission: {
    label: 'Comisiones',
    icon: 'i:chartLine',
    categoryId: 'commissions',
    schedule: { type: 'irregular', days: [] },
    variable: true,
    nextMoney: 'hasta tu próximo pago',
    hint: 'Te pagan según lo que vendes: cambia de monto y a veces de fecha.',
  },
  business: {
    label: 'Negocio',
    icon: 'i:store',
    categoryId: 'sales',
    schedule: { type: 'irregular', days: [] },
    variable: true,
    nextMoney: 'hasta tu próximo ingreso',
    hint: 'Ventas de tu negocio. Con una etiqueta (#tortas) separo sus gastos y te digo cuánto ganas.',
  },
  freelance: {
    label: 'Trabajos por mi cuenta',
    icon: 'i:laptop',
    categoryId: 'freelance',
    schedule: { type: 'irregular', days: [] },
    variable: true,
    nextMoney: 'hasta tu próximo cobro',
    hint: 'Proyectos, oficios, clientes: cobras cuando terminas.',
  },
  allowance: {
    label: 'Lo que me dan',
    icon: 'i:allowance',
    categoryId: 'allowance',
    schedule: { type: 'weekly', days: [1] },
    variable: false,
    nextMoney: 'hasta que te vuelvan a dar',
    hint: 'Domingo, mesada o el gasto de la casa.',
  },
  scholarship: {
    label: 'Beca',
    icon: 'i:grad',
    categoryId: 'scholarship',
    schedule: { type: 'monthly', days: [1] },
    variable: false,
    nextMoney: 'hasta tu beca',
    hint: 'Beca de la escuela o del gobierno.',
  },
  pension: {
    label: 'Pensión',
    icon: 'i:calendarClock',
    categoryId: 'pension',
    schedule: { type: 'monthly', days: [1] },
    variable: false,
    nextMoney: 'hasta tu próxima pensión',
    hint: 'IMSS, ISSSTE o pensión del bienestar.',
  },
  rent: {
    label: 'Rentas',
    icon: 'i:house',
    categoryId: 'rent_income',
    schedule: { type: 'monthly', days: [1] },
    variable: false,
    nextMoney: 'hasta que te paguen la renta',
    hint: 'Lo que te pagan por rentar un cuarto, casa o local.',
  },
  other: {
    label: 'Otro ingreso',
    icon: 'i:coins',
    categoryId: 'other_income',
    schedule: { type: 'irregular', days: [] },
    variable: true,
    nextMoney: 'hasta tu próximo ingreso',
    hint: 'Cualquier otra entrada de dinero.',
  },
};

/** Las fuentes que sugerimos según tus tipos de persona. */
const PERSONA_SOURCES: Record<Persona, IncomeKind[]> = {
  student: ['allowance'],
  employee: ['salary'],
  freelance: ['freelance'],
  business: ['business'],
  home: ['allowance'],
  retired: ['pension'],
};

export function newIncomeSource(kind: IncomeKind, p: Partial<IncomeSource> = {}): IncomeSource {
  const info = INCOME_KIND_INFO[kind];
  return IncomeSourceSchema.parse({
    id: newId(),
    name: kind === 'allowance' ? 'Lo que me dan' : info.label,
    kind,
    schedule: info.schedule,
    variable: info.variable,
    tag: kind === 'business' ? 'negocio' : undefined,
    ...p,
  });
}

/** Fuentes iniciales para tus tipos de persona (sin repetir). */
export function sourcesForPersonas(personas: Persona[]): IncomeSource[] {
  const kinds = [...new Set(personas.flatMap((p) => PERSONA_SOURCES[p]))];
  return kinds.map((k) =>
    k === 'allowance' && personas.includes('home') && !personas.includes('student')
      ? newIncomeSource(k, { name: 'Para el gasto', schedule: { type: 'weekly', days: [5] } })
      : newIncomeSource(k),
  );
}

/** Cuánto te cae al mes de esa fuente: normal, o "base" (lo seguro en un mes flojo). */
export function monthlyEstimate(s: IncomeSource, base = false): number {
  if (!s.active) return 0;
  const normal = Math.round(s.amountCents * paydaysPerMonth(s.schedule));
  if (!base || !s.variable) return normal;
  return Math.min(normal, s.minMonthlyCents ?? Math.round(normal * 0.6));
}

type IncomeTx = Pick<Transaction, 'kind' | 'categoryId' | 'description' | 'merchant' | 'accountId' | 'incomeSourceId' | 'date' | 'amountMxnCents'>;

/** Los depósitos de esa fuente (sin contar los que son mucho menores a tu pago). */
function depositsOf(s: IncomeSource, sources: IncomeSource[], txs: IncomeTx[], from: ISODate): ISODate[] {
  return txs
    .filter((t) => t.kind === 'income' && t.date >= from)
    .filter((t) => (s.schedule.type === 'irregular' || t.amountMxnCents * 2 >= s.amountCents) && matchIncomeSource(sources, t) === s.id)
    .map((t) => t.date);
}

/**
 * Cuándo te cae esa fuente entre dos fechas. Si te pagaron unos días antes (puente, fin de
 * semana, adelanto), ese pago ya cayó y no se cuenta otra vez en su día normal.
 */
export function incomeDates(s: IncomeSource, from: ISODate, to: ISODate, deposits: ISODate[] = []): ISODate[] {
  const out: ISODate[] = [];
  const moved = s.nextDate;
  if (moved && moved >= from && moved <= to) out.push(moved);
  if (s.schedule.type === 'irregular') return out;
  let d = nextPayday(from, s.schedule);
  let guard = 0;
  while (d && d <= to && guard++ < 400) {
    const day: ISODate = d;
    const prev = previousPayday(day, s.schedule);
    const gap = prev ? daysBetween(prev, day) : 15;
    const near = (x: ISODate, days: number) => x < day && daysBetween(x, day) <= days;
    // "Esta vez cae otro día" reemplaza al pago más cercano: antes o después de su fecha.
    const replaced = !!moved && (moved >= from ? day <= moved || near(moved, Math.ceil(gap / 2)) : near(moved, Math.ceil(gap / 2)));
    const paid = deposits.some((x) => near(x, Math.min(4, Math.floor(gap / 3))));
    if (!replaced && !paid) out.push(day);
    d = nextPayday(addDays(day, 1), s.schedule);
  }
  return out;
}

export interface UpcomingIncome {
  source: IncomeSource;
  date: ISODate;
  /** Lo que se espera ese día (0 si no lo sabemos). */
  amountCents: number;
}

/** Todo el dinero que esperas entre dos fechas, de todas tus fuentes, en orden. */
export function upcomingIncome(sources: IncomeSource[], from: ISODate, to: ISODate, txs: IncomeTx[] = []): UpcomingIncome[] {
  const active = sources.filter((s) => s.active);
  const recent = addDays(from, -5);
  return active
    .flatMap((s) =>
      incomeDates(s, from, to, depositsOf(s, active, txs, recent)).map((date) => ({ source: s, date, amountCents: s.amountCents })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Tu próximo dinero: la fuente con fecha que cae primero (después de hoy). */
export function nextIncome(sources: IncomeSource[], today: ISODate, txs: IncomeTx[] = []): UpcomingIncome | null {
  // Desde mañana: el día que te pagan, tu "próximo dinero" es el siguiente pago.
  const from = addDays(today, 1);
  return upcomingIncome(sources, from, addDays(today, 60), txs)[0] ?? upcomingIncome(sources, from, addDays(today, 400), txs)[0] ?? null;
}

/** Un pago que ya tocaba (hace 1 a 10 días) y no está anotado. */
export function lateIncome(s: IncomeSource, sources: IncomeSource[], txs: IncomeTx[], today: ISODate): ISODate | null {
  if (!s.active || (s.nextDate && s.nextDate > today)) return null;
  const scheduled = previousPayday(today, s.schedule);
  const due = s.nextDate && s.nextDate < today && (!scheduled || s.nextDate > scheduled) ? s.nextDate : scheduled;
  if (!due || daysBetween(due, today) > 10) return null;
  const all = depositsOf(s, sources, txs, '0000-00-00');
  // Si nunca has anotado uno de esta fuente, no insistimos.
  if (!all.length || all.some((d) => d >= addDays(due, -4))) return null;
  return due;
}

/** "hasta tu pago (Sueldo Oxxo) del 15", "hasta que te vuelvan a dar el lunes". */
export function untilNextIncome(n: Pick<UpcomingIncome, 'source' | 'date'>, manySources = false): string {
  const info = INCOME_KIND_INFO[n.source.kind];
  const who = manySources && n.source.name !== info.label ? ` (${n.source.name})` : '';
  const when = n.source.schedule.type === 'weekly' && n.source.nextDate !== n.date ? `el ${WEEKDAYS_ES[weekday(n.date)]}` : `del ${Number(n.date.slice(8))}`;
  return `${info.nextMoney}${who} ${when}`;
}

/** Categorías que pueden venir de cada tipo de fuente. */
const KIND_CATEGORIES: Record<IncomeKind, string[]> = {
  salary: ['salary', 'bonus'],
  commission: ['commissions', 'salary', 'bonus'],
  business: ['sales'],
  freelance: ['freelance'],
  allowance: ['allowance', 'gifts_received'],
  scholarship: ['scholarship'],
  pension: ['pension'],
  rent: ['rent_income'],
  other: ['other_income'],
};

/**
 * ¿De qué fuente vino este ingreso? Por su categoría y, si tienes varias del mismo
 * tipo (dos sueldos), por el nombre en la descripción o por la cuenta.
 */
export function matchIncomeSource(sources: IncomeSource[], tx: Pick<Transaction, 'kind' | 'categoryId' | 'description' | 'merchant' | 'accountId' | 'incomeSourceId'>): string | undefined {
  if (tx.kind !== 'income') return undefined;
  const active = sources.filter((s) => s.active);
  if (tx.incomeSourceId && active.some((s) => s.id === tx.incomeSourceId)) return tx.incomeSourceId;
  const text = ` ${normalizeText(`${tx.description} ${tx.merchant ?? ''}`)} `;
  // El nombre de la fuente gana: "pago oxxo 5000" → la fuente "Sueldo Oxxo".
  const byName = active.filter((s) =>
    normalizeText(s.name)
      .split(' ')
      .filter((w) => w.length >= 4 && !['sueldo', 'negocio', 'comisiones', 'pension', 'trabajos', 'cuenta'].includes(w))
      .some((w) => text.includes(` ${w} `)),
  );
  if (byName.length === 1) return byName[0]!.id;
  const candidates = active.filter((s) => KIND_CATEGORIES[s.kind].includes(tx.categoryId ?? ''));
  if (candidates.length === 1) return candidates[0]!.id;
  if (candidates.length > 1) {
    const sameAccount = candidates.filter((s) => s.accountId && s.accountId === tx.accountId);
    if (sameAccount.length === 1) return sameAccount[0]!.id;
    // Si es "comisiones", prefiere la fuente de comisiones; si no, la primera.
    const exact = candidates.find((s) => INCOME_KIND_INFO[s.kind].categoryId === tx.categoryId);
    return (exact ?? candidates[0])!.id;
  }
  return undefined;
}

export interface SourceSummary {
  source: IncomeSource;
  /** Lo que esperas al mes (normal) y lo seguro (base). */
  expectedCents: number;
  baseCents: number;
  receivedThisMonthCents: number;
  /** Últimos meses (del más viejo al actual). */
  history: Array<{ month: string; cents: number }>;
  avgCents: number;
  minCents: number;
  maxCents: number;
  /** Negocios con etiqueta: lo que utilizaste en el negocio este mes y la ganancia. */
  businessExpensesCents?: number;
  profitCents?: number;
}

export interface IncomeSummary {
  sources: SourceSummary[];
  expectedCents: number;
  baseCents: number;
  receivedThisMonthCents: number;
  /** Lo que te cayó este mes de más sobre tu base en ingresos variables: apártalo. */
  extraOverBaseCents: number;
  hasVariable: boolean;
  /** Ingresos de este mes que no sabemos de qué fuente son. */
  unassignedCents: number;
}

export function incomeSummary(sources: IncomeSource[], transactions: Transaction[], today: ISODate, months = 6): IncomeSummary {
  const active = sources.filter((s) => s.active);
  const thisMonth = monthKey(today);
  const keys = Array.from({ length: months }, (_, i) => addMonths(today, i - (months - 1)).slice(0, 7));
  const bySource = new Map<string, Map<string, number>>(active.map((s) => [s.id, new Map(keys.map((k) => [k, 0]))]));
  let unassigned = 0;
  for (const tx of transactions) {
    if (!isIncome(tx)) continue;
    const m = tx.date.slice(0, 7);
    if (!keys.includes(m)) continue;
    const id = matchIncomeSource(active, tx);
    const row = id ? bySource.get(id) : undefined;
    if (row) row.set(m, (row.get(m) ?? 0) + tx.amountMxnCents);
    else if (m === thisMonth) unassigned += tx.amountMxnCents;
  }
  const list: SourceSummary[] = active.map((s) => {
    const row = bySource.get(s.id)!;
    const history = keys.map((k) => ({ month: k, cents: row.get(k) ?? 0 }));
    // Para promedios solo contamos meses completos con algo de ingreso.
    const past = history.slice(0, -1).map((h) => h.cents).filter((c) => c > 0);
    const out: SourceSummary = {
      source: s,
      expectedCents: monthlyEstimate(s),
      baseCents: monthlyEstimate(s, true),
      receivedThisMonthCents: row.get(thisMonth) ?? 0,
      history,
      avgCents: past.length ? Math.round(past.reduce((a, b) => a + b, 0) / past.length) : 0,
      minCents: past.length ? Math.min(...past) : 0,
      maxCents: past.length ? Math.max(...past) : 0,
    };
    if (s.kind === 'business' && s.tag) {
      const tag = s.tag.toLowerCase();
      const spent = transactions
        .filter((t) => t.date.slice(0, 7) === thisMonth && isSpending(t) && t.tags.some((x) => x.toLowerCase() === tag))
        .reduce((sum, t) => sum + spendingAmount(t), 0);
      out.businessExpensesCents = spent;
      out.profitCents = out.receivedThisMonthCents - spent;
    }
    return out;
  });
  const extra = list
    .filter((x) => x.source.variable)
    .reduce((s, x) => s + Math.max(0, x.receivedThisMonthCents - x.baseCents), 0);
  return {
    sources: list,
    expectedCents: list.reduce((s, x) => s + x.expectedCents, 0),
    baseCents: list.reduce((s, x) => s + x.baseCents, 0),
    receivedThisMonthCents: list.reduce((s, x) => s + x.receivedThisMonthCents, 0),
    extraOverBaseCents: extra,
    hasVariable: list.some((x) => x.source.variable),
    unassignedCents: unassigned,
  };
}

/** La forma de pago "principal" (para lo que aún usa un solo calendario de pago). */
export function mainSchedule(sources: IncomeSource[]): IncomeSource['schedule'] | null {
  const scheduled = sources.filter((s) => s.active && s.schedule.type !== 'irregular');
  if (!scheduled.length) return sources.some((s) => s.active) ? { type: 'irregular', days: [] } : null;
  return [...scheduled].sort((a, b) => monthlyEstimate(b) - monthlyEstimate(a))[0]!.schedule;
}

/** Categorías de ingreso que necesitas para tus fuentes. */
export const incomeCategoryIds = (sources: IncomeSource[]) => sources.map((s) => INCOME_KIND_INFO[s.kind].categoryId);
