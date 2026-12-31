import { addDays, addMonthsKey, monthKey } from './dates';
import type { Investment } from './schemas';

// ——————————————————— Tus inversiones, mes a mes ———————————————————

export interface InvestmentMonth {
  /** Con cuánto cerró el mes (null si no lo has anotado). */
  valueCents: number | null;
  /** Con cuánto cerró la última vez antes de este mes. */
  previousCents: number | null;
  previousMonth: string | null;
  /** Lo que metiste este mes (no es ganancia). */
  addedCents: number;
  yieldCents: number | null;
  /** Rendimiento por mes y su equivalente al año, en %. */
  monthlyPct: number | null;
  annualPct: number | null;
}

const gap = (from: string, to: string) =>
  (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5)) - Number(from.slice(5));
const round2 = (n: number) => Math.round(n * 100) / 100;

export function investmentMonth(inv: Investment, month: string): InvestmentMonth {
  const history = [...(inv.history ?? [])].sort((a, b) => a.month.localeCompare(b.month));
  const valueCents = history.find((h) => h.month === month)?.valueCents ?? null;
  const prev = history.filter((h) => h.month < month).at(-1) ?? null;
  const addedCents = inv.contributions
    .filter((x) => monthKey(x.date) <= month && (prev ? monthKey(x.date) > prev.month : monthKey(x.date) === month))
    .reduce((s, x) => s + x.amountCents, 0);
  const base = (prev?.valueCents ?? 0) + addedCents;
  if (valueCents === null || !prev || base <= 0)
    return { valueCents, previousCents: prev?.valueCents ?? null, previousMonth: prev?.month ?? null, addedCents, yieldCents: null, monthlyPct: null, annualPct: null };
  const yieldCents = valueCents - base;
  const monthly = (yieldCents / base / gap(prev.month, month)) * 100;
  return {
    valueCents,
    previousCents: prev.valueCents,
    previousMonth: prev.month,
    addedCents,
    yieldCents,
    monthlyPct: round2(monthly),
    annualPct: round2(monthly * 12),
  };
}

/** Anota (o corrige) con cuánto cerró el mes. */
export function withMonthValue(inv: Investment, month: string, valueCents: number, today: string): Investment {
  const history = [...(inv.history ?? []).filter((h) => h.month !== month), { month, valueCents }]
    .sort((a, b) => a.month.localeCompare(b.month))
    .slice(-240);
  // El valor actual solo cambia si es el dato más nuevo.
  const latest = history.at(-1)!.month === month && month <= monthKey(today);
  return { ...inv, history, ...(latest ? { currentValueCents: valueCents } : {}) };
}

/** Todo junto, mes por mes; si un mes no anotaste algo, cuenta lo último que sabías. */
export function investmentTotals(list: Investment[], until: string, months = 12): Array<{ month: string; valueCents: number }> {
  const first = list.flatMap((i) => (i.history ?? []).map((h) => h.month)).sort()[0];
  if (!first) return [];
  const out: Array<{ month: string; valueCents: number }> = [];
  for (let k = months - 1; k >= 0; k--) {
    const month = addMonthsKey(until, -k);
    if (month < first) continue;
    const valueCents = list.reduce((s, i) => {
      const last = [...(i.history ?? [])].filter((h) => h.month <= month).sort((a, b) => a.month.localeCompare(b.month)).at(-1);
      return s + (last?.valueCents ?? 0);
    }, 0);
    out.push({ month, valueCents });
  }
  return out;
}

// ——————————————————— ¿Cuánto junto si invierto? ———————————————————

export interface GrowthInput {
  initialCents: number;
  monthlyCents: number;
  /** 0.08 = 8 % al año */
  annualRate: number;
  /** Cuánto subes tu aportación cada año: 0.05 = 5 % */
  yearlyRaise: number;
  years: number;
  /** Interés compuesto (se reinvierte) o simple. */
  compound: boolean;
}
export interface GrowthResult {
  contributedCents: number;
  valueCents: number;
  gainCents: number;
  /** Lo que daría al mes sin tocar lo juntado. */
  monthlyIncomeCents: number;
}

export function growth(p: GrowthInput): GrowthResult {
  const months = Math.max(0, Math.min(60, Math.round(p.years))) * 12;
  const rate = p.annualRate / 12;
  let monthly = p.monthlyCents;
  let contributed = p.initialCents;
  let gains = 0;
  for (let m = 1; m <= months; m++) {
    if (m > 1 && (m - 1) % 12 === 0) monthly *= 1 + p.yearlyRaise;
    gains += (p.compound ? contributed + gains : contributed) * rate;
    contributed += monthly;
  }
  const value = contributed + gains;
  return {
    contributedCents: Math.round(contributed),
    valueCents: Math.round(value),
    gainCents: Math.round(gains),
    monthlyIncomeCents: Math.round(value * rate),
  };
}

/** Los cuatro caminos: siempre lo mismo o subiendo cada año, con o sin dinero para empezar. */
export function growthScenarios(p: GrowthInput): Array<{ id: string; label: string; result: GrowthResult }> {
  return [
    { id: 'fixed', label: 'Siempre lo mismo', result: growth({ ...p, initialCents: 0, yearlyRaise: 0 }) },
    { id: 'raise', label: 'Subiendo cada año', result: growth({ ...p, initialCents: 0 }) },
    { id: 'start', label: 'Con dinero para empezar', result: growth({ ...p, yearlyRaise: 0 }) },
    { id: 'both', label: 'Empezar con dinero y subir', result: growth(p) },
  ];
}

/** Si metes dinero después de anotar el cierre de ese mes, el cierre también sube. */
export function addToMonth(inv: Investment, month: string, amountCents: number): Investment {
  if (!inv.history?.some((h) => h.month === month)) return inv;
  return {
    ...inv,
    history: inv.history.map((h) => (h.month === month ? { ...h, valueCents: Math.max(0, h.valueCents + amountCents) } : h)),
  };
}

/** ISR que retiene el banco cada año sobre el dinero invertido (Ley de Ingresos 2027: 0.68 %). */
export const INTEREST_WITHHOLDING_RATE = 0.0068;

export interface FixedTermResult {
  interestCents: number;
  taxCents: number;
  netCents: number;
  endDate: string;
  /** Lo que de verdad te queda al año (0.0932 = 9.32 %). */
  netAnnualRate: number;
}

/** Inversión a plazo: cuánto te dan, cuánto te retienen y cuánto te queda. */
export function fixedTerm(p: {
  amountCents: number;
  annualRate: number;
  days: number;
  startDate: string;
  daily?: boolean;
  withholdingRate?: number;
}): FixedTermResult {
  const days = Math.max(0, Math.round(p.days));
  const factor = p.daily ? (1 + p.annualRate / 365) ** days - 1 : (p.annualRate / 365) * days;
  const interestCents = Math.round(p.amountCents * factor);
  const taxCents = Math.round((p.amountCents * (p.withholdingRate ?? INTEREST_WITHHOLDING_RATE) * days) / 365);
  const netCents = interestCents - taxCents;
  return {
    interestCents,
    taxCents,
    netCents,
    endDate: addDays(p.startDate, days),
    netAnnualRate: p.amountCents && days ? (netCents / p.amountCents) * (365 / days) : 0,
  };
}
