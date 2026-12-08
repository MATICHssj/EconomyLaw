import { addDays, daysBetween, type ISODate } from './dates';
import { formatMoney } from './money';
import { monthsToSave } from './financing';
import type { SavingSettings, Transaction, Wish } from './schemas';

// ——————————————————— Horas de trabajo ———————————————————

/** Lo que ganas por hora, según tu ingreso del mes y las horas que trabajas a la semana. */
export function hourlyIncome(monthlyIncomeCents: number, hoursPerWeek = 48): number {
  if (monthlyIncomeCents <= 0 || hoursPerWeek <= 0) return 0;
  return Math.round(monthlyIncomeCents / ((hoursPerWeek * 52) / 12));
}

/** Cuánto trabajo cuesta algo: minutos, horas o días (jornadas). */
export function workTime(
  priceCents: number,
  hourlyCents: number,
  hoursPerWeek = 48,
): { hours: number; label: string } | null {
  if (hourlyCents <= 0 || priceCents <= 0) return null;
  const hours = priceCents / hourlyCents;
  // Una jornada: lo que trabajas a la semana entre 6 días (o 5 si son 40 h o menos).
  const dayHours = hoursPerWeek <= 40 ? hoursPerWeek / 5 : hoursPerWeek / 6;
  let label: string;
  if (hours < 1) {
    const min = Math.max(1, Math.round(hours * 60));
    label = `${min} min de trabajo`;
  } else if (hours < dayHours * 2) {
    const h = Math.round(hours * 2) / 2;
    label = `${h.toLocaleString('es-MX')} ${h === 1 ? 'hora' : 'horas'} de trabajo`;
  } else {
    const d = Math.round((hours / dayHours) * 2) / 2;
    label = `${d.toLocaleString('es-MX')} días de trabajo`;
  }
  return { hours, label };
}

// ——————————————————— Lista de deseos ———————————————————

export function newWish(p: {
  id: string;
  name: string;
  priceCents: number;
  today: ISODate;
  waitDays: number;
  link?: string;
  impulse?: boolean;
}): Wish {
  const skipped = !!p.impulse;
  return {
    id: p.id,
    name: p.name.trim().slice(0, 60) || 'Algo que quiero',
    priceCents: Math.max(0, Math.round(p.priceCents)),
    link: p.link?.trim() || undefined,
    addedOn: p.today,
    readyOn: addDays(p.today, Math.max(0, p.waitDays)),
    status: skipped ? 'skipped' : 'waiting',
    decidedOn: skipped ? p.today : undefined,
    impulse: skipped,
    createdAt: new Date().toISOString(),
  };
}

/** Días que faltan para poder decidir (0 = ya puedes). */
export function wishDaysLeft(w: Wish, today: ISODate): number {
  return Math.max(0, daysBetween(today, w.readyOn));
}

export interface WishSummary {
  waiting: Wish[];
  ready: Wish[];
  skipped: Wish[];
  bought: Wish[];
  /** Total de lo que decidiste no comprar. */
  notSpentCents: number;
  /** De eso, lo de este mes. */
  notSpentMonthCents: number;
}

export function wishSummary(wishes: Wish[], today: ISODate): WishSummary {
  const month = today.slice(0, 7);
  const waiting = wishes
    .filter((w) => w.status === 'waiting')
    .sort((a, b) => a.readyOn.localeCompare(b.readyOn));
  const skipped = wishes
    .filter((w) => w.status === 'skipped')
    .sort((a, b) => (b.decidedOn ?? '').localeCompare(a.decidedOn ?? ''));
  const bought = wishes
    .filter((w) => w.status === 'bought')
    .sort((a, b) => (b.decidedOn ?? '').localeCompare(a.decidedOn ?? ''));
  const notSpentCents = skipped.reduce((s, w) => s + w.priceCents, 0);
  const notSpentMonthCents = skipped
    .filter((w) => (w.decidedOn ?? w.addedOn).startsWith(month))
    .reduce((s, w) => s + w.priceCents, 0);
  return {
    waiting,
    ready: waiting.filter((w) => w.readyOn <= today),
    skipped,
    bought,
    notSpentCents,
    notSpentMonthCents,
  };
}

/** Lo que ya mandaste a tu ahorro con cada tipo de apartado automático. */
export function autoSavedCents(
  transactions: Transaction[],
  kind: NonNullable<Transaction['autoSave']>,
  since?: ISODate,
): number {
  return transactions
    .filter((t) => t.autoSave === kind && (!since || t.date >= since))
    .reduce((s, t) => s + t.amountMxnCents, 0);
}

// ——————————————————— Alcancía de redondeo ———————————————————

/** Lo que falta para llegar al siguiente múltiplo: $43 con paso de $10 → $7. */
export function roundUpOf(amountCents: number, stepPesos: number): number {
  const step = Math.max(1, Math.round(stepPesos)) * 100;
  const rest = amountCents % step;
  return rest === 0 ? 0 : step - rest;
}

const isSpend = (t: Transaction) => t.kind === 'expense' && t.source !== 'demo';

export interface RoundUpStatus {
  /** Gastos que se redondearon. */
  count: number;
  /** Todo lo que se ha juntado por redondeo desde que lo prendiste. */
  totalCents: number;
  /** Lo que ya mandaste a tu ahorro. */
  movedCents: number;
  /** Lo que falta mandar. */
  pendingCents: number;
}

export function roundUpStatus(
  transactions: Transaction[],
  cfg: Pick<SavingSettings['roundUp'], 'step' | 'since'>,
): RoundUpStatus {
  let count = 0;
  let total = 0;
  for (const t of transactions) {
    if (!isSpend(t) || (cfg.since && t.date < cfg.since)) continue;
    const r = roundUpOf(t.amountMxnCents, cfg.step);
    if (r > 0) {
      count++;
      total += r;
    }
  }
  const moved = autoSavedCents(transactions, 'roundup', cfg.since);
  return { count, totalCents: total, movedCents: moved, pendingCents: Math.max(0, total - moved) };
}

// ——————————————————— Págate primero ———————————————————

/** Ingresos de los que todavía no se apartó (págate primero automático). */
export function payFirstPending(
  transactions: Transaction[],
  cfg: Pick<SavingSettings['payFirst'], 'enabled' | 'pct' | 'minIncomeCents' | 'since'>,
  today: ISODate,
): Array<{ income: Transaction; amountCents: number }> {
  if (!cfg.enabled || !cfg.since) return [];
  const done = new Set(transactions.filter((t) => t.id.startsWith('pf_')).map((t) => t.id.slice(3)));
  return transactions
    .filter(
      (t) =>
        t.kind === 'income' &&
        t.source !== 'demo' &&
        !t.paidFirst &&
        !done.has(t.id) &&
        t.date >= cfg.since! &&
        t.date <= today &&
        t.amountMxnCents >= cfg.minIncomeCents,
    )
    .map((income) => ({
      income,
      amountCents: Math.round((income.amountMxnCents * cfg.pct) / 100 / 100) * 100,
    }))
    .filter((p) => p.amountCents > 0);
}

// ——————————————————— ¿Me lo compro? ———————————————————

export type PurchaseVerdict = 'yes' | 'wait' | 'no';

export interface PurchaseCheck {
  verdict: PurchaseVerdict;
  title: string;
  reasons: string[];
  /** Lo que te quedaría al día hasta tu próximo ingreso si lo compras hoy. */
  leftPerDayCents: number;
  /** Lo que hoy tienes al día. */
  perDayCents: number;
  work: ReturnType<typeof workTime>;
  /** % de tu ingreso del mes. */
  incomePct: number | null;
  /** Si no te alcanza: en cuántos meses lo juntas apartando lo sugerido. */
  monthsToSave: number | null;
  /** Mensualidad si lo pagas a meses. */
  monthlyCents: number | null;
}

/**
 * ¿Me lo compro? Revisa si te alcanza sin tocar lo de tus pagos, cuánto te
 * quedaría al día, cuántas horas de trabajo cuesta y, si no alcanza, cuándo sí.
 */
export function purchaseCheck(p: {
  priceCents: number;
  /** Dinero libre: lo que tienes menos lo comprometido hasta tu próximo ingreso. */
  freeCents: number;
  /** Días hasta tu próximo ingreso. */
  days: number;
  monthlyIncomeCents: number;
  hoursPerWeek?: number;
  /** Lo que podrías apartar al mes para juntarlo (si no alcanza). */
  monthlySaveCents?: number;
  /** Meses sin intereses (0 = de contado). */
  msiMonths?: number;
  /** Lo que ya pagas al mes de otros meses sin intereses. */
  msiMonthlyCents?: number;
}): PurchaseCheck {
  const price = Math.max(0, p.priceCents);
  const days = Math.max(1, p.days);
  const free = Math.max(0, p.freeCents);
  const perDay = Math.floor(free / days);
  const msi = Math.max(0, p.msiMonths ?? 0);
  const monthly = msi > 0 ? Math.ceil(price / msi) : null;
  // A meses: este mes solo sale la primera mensualidad.
  const outNow = monthly ?? price;
  const left = free - outNow;
  const leftPerDay = Math.max(0, Math.floor(left / days));
  const hourly = hourlyIncome(p.monthlyIncomeCents, p.hoursPerWeek);
  const work = workTime(price, hourly, p.hoursPerWeek);
  const incomePct = p.monthlyIncomeCents > 0 ? Math.round((price / p.monthlyIncomeCents) * 100) : null;
  const reasons: string[] = [];
  let verdict: PurchaseVerdict;
  let title: string;

  if (left < 0) {
    verdict = 'no';
    title = 'Hoy no te alcanza';
    reasons.push(
      `Te faltan ${formatMoney(-left)} sin tocar lo que ya tienes apartado para tus pagos.`,
    );
  } else if (leftPerDay < perDay * 0.5) {
    verdict = 'wait';
    title = 'Te alcanza, pero te dejaría apretado';
    reasons.push(
      `Te quedarían ${formatMoney(leftPerDay)} al día por ${days} días (hoy tienes ${formatMoney(perDay)} al día).`,
    );
  } else {
    verdict = 'yes';
    title = 'Sí te alcanza';
    reasons.push(
      `Después de comprarlo te quedan ${formatMoney(leftPerDay)} al día por ${days} días, ya con tus pagos cubiertos.`,
    );
  }

  if (work) reasons.push(`Te cuesta ${work.label}.`);
  if (incomePct !== null && incomePct >= 1) reasons.push(`Es el ${incomePct} % de lo que te entra al mes.`);
  if (verdict === 'yes' && incomePct !== null && incomePct >= 20) {
    verdict = 'wait';
    title = 'Te alcanza, pero es una compra grande';
    reasons.push('Para compras grandes, espera unos días: si todavía lo quieres, cómpralo sin culpa.');
  }

  if (monthly !== null) {
    const total = monthly + (p.msiMonthlyCents ?? 0);
    reasons.push(
      `A ${msi} meses pagarías ${formatMoney(monthly)} al mes` +
        (p.msiMonthlyCents ? `; con tus otros meses sin intereses serían ${formatMoney(total)} al mes.` : '.'),
    );
    if (p.monthlyIncomeCents > 0 && total > p.monthlyIncomeCents * 0.3 && verdict === 'yes') {
      verdict = 'wait';
      title = 'Ojo con los meses';
      reasons.push('Tus mensualidades pasarían del 30 % de tu ingreso: es mucho dinero ya comprometido.');
    }
  }

  let months: number | null = null;
  if (verdict === 'no' && p.monthlySaveCents && p.monthlySaveCents > 0) {
    months = monthsToSave(price, p.monthlySaveCents, 0, free);
    if (months)
      reasons.push(
        `Si apartas ${formatMoney(p.monthlySaveCents)} al mes, lo juntas en ${months === 1 ? 'un mes' : `${months} meses`}.`,
      );
  }

  return {
    verdict,
    title,
    reasons,
    leftPerDayCents: leftPerDay,
    perDayCents: perDay,
    work,
    incomePct,
    monthsToSave: months,
    monthlyCents: monthly,
  };
}

// ——————————————————— Calculadora de retiro (Afore) ———————————————————

/**
 * Aportación obligatoria total a tu cuenta de retiro (como % del salario), por año.
 * La reforma de 2020 sube la parte del patrón poco a poco hasta 2030 (~15 %).
 * Es un promedio aproximado: el porcentaje exacto depende de tu salario.
 */
export function aforeContributionPct(year: number): number {
  if (year <= 2022) return 6.5;
  if (year >= 2030) return 15;
  // 2023 ≈ 7.4 % … 2030 ≈ 15 %
  return Math.round((7.4 + ((15 - 7.4) * (year - 2023)) / 7) * 100) / 100;
}

export interface AforeInput {
  age: number;
  retireAge: number;
  /** Salario mensual bruto (el que reportan al IMSS). */
  monthlySalaryCents: number;
  /** Lo que ya tienes en tu Afore. */
  balanceCents: number;
  /** Ahorro voluntario al mes. */
  voluntaryMonthlyCents: number;
  /** Rendimiento real (ya sin inflación) al año: 0.04 = 4 %. */
  realReturn: number;
  /** Año actual (para las aportaciones que suben hasta 2030). */
  year: number;
  /** Qué parte del tiempo vas a cotizar (1 = siempre con trabajo formal). */
  density?: number;
  /** Años que esperas cobrar la pensión (a los 65 se viven ~20 años más). */
  payoutYears?: number;
}

export interface AforeResult {
  years: number;
  /** Lo que tendrías al retirarte, en pesos de hoy. */
  balanceCents: number;
  /** Pensión aproximada al mes, en pesos de hoy. */
  monthlyPensionCents: number;
  /** Pensión entre tu salario de hoy. */
  replacementPct: number;
  /** De lo juntado: cuánto pusiste tú (voluntario), cuánto la ley y cuánto los rendimientos. */
  fromMandatoryCents: number;
  fromVoluntaryCents: number;
  fromReturnsCents: number;
  /** Cuánto subiría tu pensión con $500 más al mes de ahorro voluntario. */
  extraPer500Cents: number;
}

function project(i: AforeInput): Omit<AforeResult, 'extraPer500Cents'> {
  const years = Math.max(0, Math.round(i.retireAge - i.age));
  const months = years * 12;
  const r = Math.pow(1 + Math.max(-0.05, i.realReturn), 1 / 12) - 1;
  let bal = Math.max(0, i.balanceCents);
  let mandatory = 0;
  let voluntary = 0;
  for (let m = 0; m < months; m++) {
    const pct = aforeContributionPct(i.year + Math.floor(m / 12));
    const c = ((i.monthlySalaryCents * pct) / 100) * Math.min(1, Math.max(0, i.density ?? 1));
    bal = bal * (1 + r) + c + i.voluntaryMonthlyCents;
    mandatory += c;
    voluntary += i.voluntaryMonthlyCents;
  }
  const n = Math.max(1, (i.payoutYears ?? 22) * 12);
  const pension = r > 0 ? (bal * r) / (1 - Math.pow(1 + r, -n)) : bal / n;
  return {
    years,
    balanceCents: Math.round(bal),
    monthlyPensionCents: Math.round(pension),
    replacementPct: i.monthlySalaryCents > 0 ? Math.round((pension / i.monthlySalaryCents) * 100) : 0,
    fromMandatoryCents: Math.round(mandatory),
    fromVoluntaryCents: Math.round(voluntary),
    fromReturnsCents: Math.max(0, Math.round(bal - mandatory - voluntary - Math.max(0, i.balanceCents))),
  };
}

/** Estimación de tu pensión por tu cuenta de Afore (Ley 97). Todo en pesos de hoy. */
export function aforeProjection(i: AforeInput): AforeResult {
  const base = project(i);
  const plus = project({ ...i, voluntaryMonthlyCents: i.voluntaryMonthlyCents + 50_000 });
  return { ...base, extraPer500Cents: plus.monthlyPensionCents - base.monthlyPensionCents };
}

/** Cuánto ahorro voluntario al mes necesitas para llegar a una pensión (por búsqueda). */
export function aforeVoluntaryFor(i: AforeInput, targetPensionCents: number): number | null {
  if (project(i).monthlyPensionCents >= targetPensionCents) return 0;
  let lo = 0;
  let hi = 10_000_000; // $100,000 al mes
  if (project({ ...i, voluntaryMonthlyCents: hi }).monthlyPensionCents < targetPensionCents) return null;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    if (project({ ...i, voluntaryMonthlyCents: mid }).monthlyPensionCents >= targetPensionCents) hi = mid;
    else lo = mid;
  }
  return Math.ceil(hi / 1000) * 1000;
}
