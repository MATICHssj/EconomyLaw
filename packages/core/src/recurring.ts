import { addDays, addMonths, daysBetween, splitISO, type ISODate } from './dates';
import type { Frequency, Recurring } from './schemas';

/** Fecha "nunca" para recordatorios de una sola vez ya pagados. */
export const NEVER: ISODate = '9999-12-31';

export const FREQUENCY_LABELS: Record<Frequency, string> = {
  once: 'Una sola vez',
  weekly: 'Cada semana',
  fortnightly: 'Cada 14 días',
  biweekly: 'Cada quincena',
  monthly: 'Cada mes',
  bimonthly: 'Cada 2 meses',
  yearly: 'Cada año',
};

/** Siguiente fecha según la frecuencia. Quincenal = dos veces al mes: 15 y fin de mes, 10 y 25… */
export function nextOccurrence(date: ISODate, freq: Frequency): ISODate {
  switch (freq) {
    case 'once':
      return NEVER;
    case 'weekly':
      return addDays(date, 7);
    case 'biweekly': {
      const { day } = splitISO(date);
      if (day === 15) return addMonths(date, 0, 31); // fin de mes
      if (addDays(date, 1).slice(8) === '01') return addMonths(date, 1, 15);
      // El mismo par de días cada mes (10 y 25), sin que se vaya recorriendo.
      return day > 15 ? addMonths(date, 1, day - 15) : addMonths(date, 0, day + 15);
    }
    case 'fortnightly':
      return addDays(date, 14);
    case 'monthly':
      return addMonths(date, 1);
    case 'bimonthly':
      return addMonths(date, 2);
    case 'yearly':
      return addMonths(date, 12);
  }
}

/** Todas las ocurrencias de un recurrente entre dos fechas. */
export function occurrencesBetween(r: Recurring, from: ISODate, to: ISODate, max = 400): ISODate[] {
  const out: ISODate[] = [];
  let d = r.nextDate;
  let guard = 0;
  while (d < from && guard++ < max) d = nextOccurrence(d, r.frequency);
  while (d <= to && guard++ < max) {
    out.push(d);
    d = nextOccurrence(d, r.frequency);
  }
  return out;
}

export interface UpcomingItem {
  id: string;
  type: 'recurring' | 'card' | 'installment' | 'tanda' | 'loan' | 'goal' | 'payday' | 'trip' | 'financing';
  title: string;
  emoji: string;
  date: ISODate;
  daysUntil: number;
  amountCents: number;
  direction: 'in' | 'out';
  refId?: string;
  /** Días antes para avisar (si el usuario lo eligió). */
  remindDaysBefore?: number;
  /** Monto aproximado (luz, agua, gas: cambia cada vez). */
  estimated?: boolean;
  /** Cómo se paga: se cobra solo, lo pagas tú o informal (efectivo / a una persona). */
  payMethod?: 'auto' | 'manual' | 'informal';
  payee?: string;
  /** Cuenta de donde sale (para avisar si no hay saldo en un cargo automático). */
  accountId?: string | null;
}

/**
 * Estado del recurrente después de registrar `count` ocurrencias: la siguiente
 * fecha y si sigue activo (los de "una sola vez" se apagan al pagarse).
 */
export function advanceRecurring(r: Recurring, count = 1): { nextDate: ISODate; active: boolean } {
  let next = r.nextDate;
  for (let i = 0; i < count; i++) next = nextOccurrence(next, r.frequency);
  return { nextDate: next, active: r.frequency === 'once' ? false : r.active };
}

/** Recordatorios que ya pasaron su fecha y no se han registrado (no automáticos). */
export function overdueRecurring(recurrings: Recurring[], today: ISODate, maxDays = 60): UpcomingItem[] {
  const from = addDays(today, -maxDays);
  return recurrings
    .filter((r) => r.active && !r.autoCreate && r.nextDate < today && r.nextDate >= from)
    .map<UpcomingItem>((r) => ({
      id: `rec_${r.id}_${r.nextDate}`,
      type: 'recurring',
      title: r.name,
      emoji: r.isSubscription ? '📺' : r.template.kind === 'income' ? '💰' : '🔁',
      date: r.nextDate,
      daysUntil: daysBetween(today, r.nextDate),
      amountCents: r.template.amountCents,
      direction: r.template.kind === 'income' ? 'in' : 'out',
      refId: r.id,
      remindDaysBefore: r.remindDaysBefore,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function upcomingRecurring(recurrings: Recurring[], today: ISODate, days = 30): UpcomingItem[] {
  const to = addDays(today, days);
  return recurrings
    .filter((r) => r.active)
    .flatMap((r) =>
      occurrencesBetween(r, today, to).map<UpcomingItem>((date) => ({
        id: `rec_${r.id}_${date}`,
        type: 'recurring',
        title: r.name,
        emoji: r.isSubscription ? '📺' : r.template.kind === 'income' ? '💰' : '🔁',
        date,
        daysUntil: daysBetween(today, date),
        amountCents: r.template.amountCents,
        direction: r.template.kind === 'income' ? 'in' : 'out',
        refId: r.id,
        remindDaysBefore: r.remindDaysBefore,
        estimated: r.variable || undefined,
        payMethod: r.autoCreate ? 'auto' : r.payMethod,
        payee: r.payee,
        accountId: r.template.accountId,
      })),
    )
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Recurrentes que ya vencieron y deben registrarse (para el cron o al abrir la app). */
export function dueRecurring(recurrings: Recurring[], today: ISODate): Array<{ recurring: Recurring; dates: ISODate[] }> {
  return recurrings
    .filter((r) => r.active && r.autoCreate && r.nextDate <= today)
    .map((r) => {
      const dates: ISODate[] = [];
      let d = r.nextDate;
      let guard = 0;
      while (d <= today && guard++ < 60) {
        dates.push(d);
        d = nextOccurrence(d, r.frequency);
      }
      return { recurring: r, dates };
    });
}

/** Costo mensual equivalente (para sumar suscripciones). */
export function monthlyEquivalent(amountCents: number, freq: Frequency): number {
  switch (freq) {
    case 'once':
      return 0;
    case 'weekly':
      return Math.round((amountCents * 52) / 12);
    case 'fortnightly':
      return Math.round((amountCents * 365) / 12 / 14);
    case 'biweekly':
      return amountCents * 2;
    case 'monthly':
      return amountCents;
    case 'bimonthly':
      return Math.round(amountCents / 2);
    case 'yearly':
      return Math.round(amountCents / 12);
  }
}

/**
 * Servicios que cambian de monto (luz, agua, gas): guarda lo que pagaste y
 * estima el siguiente con el promedio de las últimas 3 veces.
 */
export function recordVariablePayment(r: Pick<Recurring, 'history' | 'template'>, paidCents: number): { history: number[]; estimateCents: number } {
  const history = [...(r.history ?? []), Math.max(0, paidCents)].slice(-6);
  const last = history.slice(-3);
  return { history, estimateCents: Math.round(last.reduce((a, b) => a + b, 0) / last.length) };
}

/** ¿Suena a servicio que cambia de monto? (para sugerirlo al crear el recordatorio) */
export function looksVariableBill(name: string, categoryId?: string | null): boolean {
  return categoryId === 'utilities' || /\b(luz|cfe|agua|gas|predial|tel[eé]fono|telmex|electricidad|sacmex|siapa|comapa)\b/i.test(name);
}

export const PAY_METHOD_LABELS: Record<'auto' | 'manual' | 'informal', string> = {
  auto: 'Se cobra solo',
  manual: 'Lo pago yo',
  informal: 'Informal',
};

/** Ejemplos para crear recordatorios con un toque (el monto lo pones tú). */
export interface RecurringExample {
  name: string;
  categoryId: string;
  frequency: Recurring['frequency'];
  payMethod: 'auto' | 'manual' | 'informal';
  isSubscription?: boolean;
  variable?: boolean;
  group: 'Suscripciones' | 'Servicios' | 'Casa y escuela' | 'Créditos y seguros';
}

export const RECURRING_EXAMPLES: RecurringExample[] = [
  { name: 'Netflix', categoryId: 'subscriptions', frequency: 'monthly', payMethod: 'auto', isSubscription: true, group: 'Suscripciones' },
  { name: 'Spotify', categoryId: 'subscriptions', frequency: 'monthly', payMethod: 'auto', isSubscription: true, group: 'Suscripciones' },
  { name: 'Disney+', categoryId: 'subscriptions', frequency: 'monthly', payMethod: 'auto', isSubscription: true, group: 'Suscripciones' },
  { name: 'Max', categoryId: 'subscriptions', frequency: 'monthly', payMethod: 'auto', isSubscription: true, group: 'Suscripciones' },
  { name: 'Prime Video', categoryId: 'subscriptions', frequency: 'monthly', payMethod: 'auto', isSubscription: true, group: 'Suscripciones' },
  { name: 'YouTube Premium', categoryId: 'subscriptions', frequency: 'monthly', payMethod: 'auto', isSubscription: true, group: 'Suscripciones' },
  { name: 'iCloud / Google One', categoryId: 'subscriptions', frequency: 'monthly', payMethod: 'auto', isSubscription: true, group: 'Suscripciones' },
  { name: 'Xbox / PlayStation', categoryId: 'subscriptions', frequency: 'monthly', payMethod: 'auto', isSubscription: true, group: 'Suscripciones' },
  { name: 'Gimnasio', categoryId: 'sports', frequency: 'monthly', payMethod: 'auto', isSubscription: true, group: 'Suscripciones' },
  { name: 'Internet', categoryId: 'utilities', frequency: 'monthly', payMethod: 'manual', group: 'Servicios' },
  { name: 'Plan de celular', categoryId: 'utilities', frequency: 'monthly', payMethod: 'auto', group: 'Servicios' },
  { name: 'Luz (CFE)', categoryId: 'utilities', frequency: 'bimonthly', payMethod: 'manual', variable: true, group: 'Servicios' },
  { name: 'Agua', categoryId: 'utilities', frequency: 'monthly', payMethod: 'manual', variable: true, group: 'Servicios' },
  { name: 'Gas', categoryId: 'utilities', frequency: 'monthly', payMethod: 'informal', variable: true, group: 'Servicios' },
  { name: 'Renta', categoryId: 'housing', frequency: 'monthly', payMethod: 'informal', group: 'Casa y escuela' },
  { name: 'Colegiatura', categoryId: 'education', frequency: 'monthly', payMethod: 'manual', group: 'Casa y escuela' },
  { name: 'Limpieza de la casa', categoryId: 'home', frequency: 'weekly', payMethod: 'informal', group: 'Casa y escuela' },
  { name: 'Mantenimiento (condominio)', categoryId: 'housing', frequency: 'monthly', payMethod: 'manual', group: 'Casa y escuela' },
  { name: 'Pago del auto', categoryId: 'car', frequency: 'monthly', payMethod: 'auto', group: 'Créditos y seguros' },
  { name: 'Seguro del auto', categoryId: 'car', frequency: 'yearly', payMethod: 'manual', group: 'Créditos y seguros' },
  { name: 'Seguro de gastos médicos', categoryId: 'health', frequency: 'yearly', payMethod: 'manual', group: 'Créditos y seguros' },
  { name: 'Predial', categoryId: 'taxes', frequency: 'yearly', payMethod: 'manual', group: 'Créditos y seguros' },
  { name: 'Tenencia / refrendo', categoryId: 'taxes', frequency: 'yearly', payMethod: 'manual', group: 'Créditos y seguros' },
];

/**
 * Cargos automáticos de los próximos días que tu cuenta no alcanza a cubrir
 * (para avisarte antes de que te rebote el cobro).
 */
export function autoChargeShortfalls(
  upcoming: UpcomingItem[],
  balances: Record<string, number>,
  days = 3,
): Array<{ item: UpcomingItem; balanceCents: number }> {
  const out: Array<{ item: UpcomingItem; balanceCents: number }> = [];
  const used = new Map<string, number>();
  for (const u of [...upcoming].sort((a, b) => a.date.localeCompare(b.date))) {
    if (u.payMethod !== 'auto' || u.direction !== 'out' || !u.accountId || u.daysUntil > days || u.daysUntil < 0) continue;
    const need = (used.get(u.accountId) ?? 0) + u.amountCents;
    used.set(u.accountId, need);
    const bal = balances[u.accountId] ?? 0;
    if (bal < need) out.push({ item: u, balanceCents: bal });
  }
  return out;
}
