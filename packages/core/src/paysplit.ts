import { isSpending, spendingAmount } from './balances';
import { addDays, daysBetween, nextPayday, type ISODate, type PaydaySchedule } from './dates';
import type { PaySplit, PaySplitItem, PaySplitKind, PaySplitLine, Transaction } from './schemas';

/** Qué significa cada tipo de concepto, en palabras sencillas. */
export const PAY_SPLIT_KIND_INFO: Record<PaySplitKind, { label: string; hint: string }> = {
  spend: {
    label: 'Disponible',
    hint: 'Se queda en tu cuenta. Si eliges una categoría (gasolina, súper…), te digo cuánto te queda.',
  },
  save: {
    label: 'Apartar o invertir',
    hint: 'Va a tu ahorro, a tu inversión o a una meta (viajes, el carro…).',
  },
  card: { label: 'Abono a tarjeta', hint: 'Se abona a tu tarjeta de crédito.' },
  give: {
    label: 'Para alguien más',
    hint: 'Lo que das o pagas: lo de tu mamá, la renta, la colegiatura…',
  },
};

export type PaySplitIdea = Pick<PaySplitItem, 'name' | 'kind' | 'mode' | 'pct' | 'categoryId'>;

/** Ideas para armar tu reparto (lo que más se reparte en una quincena). */
export const PAY_SPLIT_IDEAS: PaySplitIdea[] = [
  { name: 'Ahorro', kind: 'save', mode: 'pct', pct: 10, categoryId: null },
  { name: 'Para mi mamá', kind: 'give', mode: 'fixed', pct: 0, categoryId: 'family_support' },
  { name: 'Gastos de la quincena', kind: 'spend', mode: 'rest', pct: 0, categoryId: null },
  { name: 'Inversión', kind: 'save', mode: 'pct', pct: 5, categoryId: null },
  { name: 'Viajes', kind: 'save', mode: 'fixed', pct: 0, categoryId: null },
  { name: 'Abono a la tarjeta', kind: 'card', mode: 'fixed', pct: 0, categoryId: null },
  { name: 'Gasolina', kind: 'spend', mode: 'fixed', pct: 0, categoryId: 'gas' },
  { name: 'Servicio del carro', kind: 'save', mode: 'fixed', pct: 0, categoryId: null },
  { name: 'Renta', kind: 'give', mode: 'fixed', pct: 0, categoryId: 'housing' },
];

/** "Otros" de una sola vez que más se usan, para agregarlos con un toque. */
export const PAY_SPLIT_EXTRA_IDEAS: PaySplitIdea[] = [
  { name: 'Abono a la tarjeta', kind: 'card', mode: 'fixed', pct: 0, categoryId: null },
  { name: 'Gasolina', kind: 'spend', mode: 'fixed', pct: 0, categoryId: 'gas' },
  { name: 'Servicio del carro', kind: 'save', mode: 'fixed', pct: 0, categoryId: null },
  { name: 'Imprevistos', kind: 'save', mode: 'fixed', pct: 0, categoryId: null },
];

/** Monto de un concepto para un pago (el de "lo que sobra" se calcula aparte). */
export function itemAmount(item: PaySplitItem, incomeCents: number): number {
  if (item.mode === 'fixed') return item.amountCents;
  if (item.mode === 'pct') return Math.round((incomeCents * item.pct) / 100);
  return 0;
}

export interface SplitPreview {
  lines: Array<{ item: PaySplitItem; amountCents: number }>;
  /** Lo que va a "lo que sobra" (o queda sin repartir si no tienes ese concepto). */
  restCents: number;
  /** Cuánto te pasas si lo fijo y los porcentajes suman más que el pago. */
  overCents: number;
  hasRest: boolean;
}

/** Cómo quedaría un pago con tu reparto. */
export function previewSplit(items: PaySplitItem[], incomeCents: number): SplitPreview {
  const fixed = items.filter((i) => i.mode !== 'rest');
  const used = fixed.reduce((sum, i) => sum + itemAmount(i, incomeCents), 0);
  const restCents = Math.max(0, incomeCents - used);
  const overCents = Math.max(0, used - incomeCents);
  let restGiven = false;
  const lines = items.map((item) => {
    if (item.mode !== 'rest') return { item, amountCents: itemAmount(item, incomeCents) };
    // Si alguien puso dos "lo que sobra", solo el primero se lo lleva.
    const amountCents = restGiven ? 0 : restCents;
    restGiven = true;
    return { item, amountCents };
  });
  return { lines, restCents, overCents, hasRest: restGiven };
}

/** "Lo de mi mamá" → "mamá" (para verlo en "Gastos por persona o cosa"). */
export function conceptTag(name: string): string {
  let t = name.trim().toLowerCase();
  let prev = '';
  while (prev !== t) {
    prev = t;
    t = t.replace(/^(lo de|lo para|para|mi|mis|la|el|los|las|de)\s+/, '');
  }
  return t.slice(0, 40);
}

/** El reparto más reciente (por fecha y luego por cuándo lo hiciste). */
export function latestPaySplit(splits: PaySplit[]): PaySplit | undefined {
  return [...splits].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  )[0];
}

export interface Envelope {
  name: string;
  categoryId: string | null;
  budgetCents: number;
  spentCents: number;
  leftCents: number;
  /** De lo utilizado, cuánto fue tu parte de gastos de los dos (modo pareja). */
  sharedCents: number;
}

/**
 * Tus "sobres" disponible de un reparto: cuánto llevas utilizado de cada uno
 * desde ese pago (hasta el siguiente reparto o hoy).
 * Los que tienen categoría cuentan solo esa (y sus subcategorías); el primero sin
 * categoría ("Gastos de la quincena") se lleva todo lo demás.
 */
export function envelopeStatus<T extends Transaction>(p: {
  split: PaySplit;
  transactions: T[];
  today: ISODate;
  /** Siguiente reparto (si ya hubo): el periodo termina el día anterior. */
  nextSplitDate?: ISODate;
  /** Categoría padre de cada categoría (para contar subcategorías). */
  parentOf?: Record<string, string | null | undefined>;
  /**
   * Modo pareja: lo que te toca de un gasto de los dos (null = es solo tuyo y cuenta
   * completo). Así "ayer compartimos todo" cuenta tu mitad y "hoy cada quien" lo tuyo.
   */
  shareOf?: (t: T) => number | null;
}): Envelope[] {
  const spend = p.split.lines.filter((l) => l.kind === 'spend' && l.amountCents > 0);
  if (!spend.length) return [];
  const end = p.nextSplitDate ? addDays(p.nextSplitDate, -1) : p.today;
  const watched = new Set(spend.map((l) => l.categoryId).filter((c): c is string => !!c));
  const matches = (cat: string | null, target: string) => {
    let c: string | null | undefined = cat;
    for (let i = 0; c && i < 4; i++) {
      if (c === target) return true;
      c = p.parentOf?.[c];
    }
    return false;
  };
  const general = spend.find((l) => l.rest && !l.categoryId) ?? spend.find((l) => !l.categoryId);
  const spent = new Map<PaySplitLine, number>(spend.map((l) => [l, 0]));
  const shared = new Map<PaySplitLine, number>(spend.map((l) => [l, 0]));
  for (const t of p.transactions) {
    // Lo que salió del reparto mismo o de un apartado (meta) no cuenta como gasto de la quincena.
    if (t.date < p.split.date || t.date > end || !isSpending(t) || t.paySplitId || t.goalId)
      continue;
    const share = p.shareOf?.(t) ?? null;
    const amount = share ?? spendingAmount(t);
    if (amount <= 0) continue;
    let line = spend.find((l) => l.categoryId && matches(t.categoryId, l.categoryId));
    // Lo de un viaje se lleva en el presupuesto de ese viaje (sale de "lo de los viajes").
    if (!line && general && !t.tripId && ![...watched].some((w) => matches(t.categoryId, w)))
      line = general;
    if (!line) continue;
    spent.set(line, spent.get(line)! + amount);
    if (share !== null) shared.set(line, shared.get(line)! + amount);
  }
  return spend.map((l) => {
    const s = spent.get(l) ?? 0;
    return {
      name: l.name,
      categoryId: l.categoryId,
      budgetCents: l.amountCents,
      spentCents: s,
      leftCents: l.amountCents - s,
      sharedCents: shared.get(l) ?? 0,
    };
  });
}

export type ExtraSuggestion = Pick<
  PaySplitLine,
  'name' | 'kind' | 'amountCents' | 'categoryId' | 'accountId' | 'goalId'
>;

/**
 * Los "otros" que has usado antes (abono a la tarjeta, gasolina, el carro…),
 * del más reciente al más viejo, con el monto de la última vez.
 */
export function extraSuggestions(
  splits: PaySplit[],
  planItems: PaySplitItem[],
  max = 6,
): ExtraSuggestion[] {
  const inPlan = new Set(planItems.map((i) => i.name.trim().toLowerCase()));
  const seen = new Set<string>();
  const out: ExtraSuggestion[] = [];
  const sorted = [...splits].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt),
  );
  for (const s of sorted) {
    for (const l of s.lines) {
      const key = l.name.trim().toLowerCase();
      if (l.itemId || inPlan.has(key) || seen.has(key)) continue;
      seen.add(key);
      out.push({
        name: l.name,
        kind: l.kind,
        amountCents: l.amountCents,
        categoryId: l.categoryId,
        accountId: l.accountId,
        goalId: l.goalId,
      });
      if (out.length >= max) return out;
    }
  }
  return out;
}

/** ¿Ese reparto sigue vigente? Hasta tu siguiente pago (y un día más, por si tarda). */
export function splitIsCurrent(date: ISODate, today: ISODate, payday?: PaydaySchedule): boolean {
  const next = payday ? nextPayday(addDays(date, 5), payday) : null;
  return daysBetween(date, today) <= Math.max(16, next ? daysBetween(date, next) + 1 : 0);
}
