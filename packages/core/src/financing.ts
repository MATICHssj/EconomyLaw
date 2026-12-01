import { availableMoney } from './balances';
import type { CardStatement } from './credit';
import { addDays, addMonths, daysBetween, type ISODate } from './dates';
import type { UpcomingItem } from './recurring';
import { LIABILITY_TYPES } from './institutions';
import { splitCents } from './money';
import type { Account, Debt, FinancingItem, FinancingPlan, LoanFrequency } from './schemas';

/**
 * Compras a plazos: carro, casa, compu, celular, muebles o crédito de tienda.
 * Enganche, plazo, tasa (con IVA sobre intereses cuando aplica), seguro,
 * comisión por apertura, abonos a capital y cuánto pagas de más.
 */

export const LOAN_FREQUENCY_LABELS: Record<LoanFrequency, string> = {
  monthly: 'Mensual',
  biweekly: 'Quincenal',
  weekly: 'Semanal',
};

const PERIODS_PER_YEAR: Record<LoanFrequency, number> = { monthly: 12, biweekly: 24, weekly: 52 };

/** IVA que se cobra sobre los intereses de créditos de consumo en México (no en hipotecas). */
export const IVA_ON_INTEREST = 0.16;

export interface FinancingItemInfo {
  label: string;
  icon: string;
  /** Categoría para el enganche y las mensualidades. */
  categoryId: string;
  debtKind: Debt['kind'];
  defaultRate: number;
  defaultMonths: number;
  defaultDownPct: number;
  terms: number[];
  ivaOnInterest: boolean;
  frequency: LoanFrequency;
  hint: string;
}

export const FINANCING_INFO: Record<FinancingItem, FinancingItemInfo> = {
  car: {
    label: 'Auto',
    icon: 'i:car',
    categoryId: 'car',
    debtKind: 'car',
    defaultRate: 0.135,
    defaultMonths: 48,
    defaultDownPct: 20,
    terms: [12, 24, 36, 48, 60],
    ivaOnInterest: true,
    frequency: 'monthly',
    hint: 'Los créditos de auto suelen ir de 11 % a 17 % anual, más IVA sobre los intereses y seguro.',
  },
  moto: {
    label: 'Moto',
    icon: 'i:bike',
    categoryId: 'car',
    debtKind: 'car',
    defaultRate: 0.25,
    defaultMonths: 24,
    defaultDownPct: 10,
    terms: [12, 18, 24, 36],
    ivaOnInterest: true,
    frequency: 'monthly',
    hint: 'Revisa la tasa en tu contrato: en motos y tiendas suele ser alta.',
  },
  house: {
    label: 'Casa o depa',
    icon: 'i:house',
    categoryId: 'housing',
    debtKind: 'mortgage',
    defaultRate: 0.105,
    defaultMonths: 240,
    defaultDownPct: 10,
    terms: [60, 120, 180, 240],
    ivaOnInterest: false,
    frequency: 'monthly',
    hint: 'Las hipotecas bancarias suelen ir de 9.5 % a 12 % anual a tasa fija; los intereses no llevan IVA.',
  },
  computer: {
    label: 'Compu',
    icon: 'i:laptop',
    categoryId: 'shopping',
    debtKind: 'other',
    defaultRate: 0,
    defaultMonths: 12,
    defaultDownPct: 0,
    terms: [3, 6, 9, 12, 18, 24],
    ivaOnInterest: true,
    frequency: 'monthly',
    hint: 'A meses sin intereses la tasa es 0 %. Si es “a meses” con intereses, pon la tasa del contrato.',
  },
  phone: {
    label: 'Celular',
    icon: 'i:phone',
    categoryId: 'shopping',
    debtKind: 'other',
    defaultRate: 0,
    defaultMonths: 12,
    defaultDownPct: 0,
    terms: [6, 12, 18, 24, 36],
    ivaOnInterest: true,
    frequency: 'monthly',
    hint: 'Si viene con tu plan, pon solo lo que pagas por el equipo.',
  },
  furniture: {
    label: 'Muebles o línea blanca',
    icon: 'i:bed',
    categoryId: 'home',
    debtKind: 'other',
    defaultRate: 0,
    defaultMonths: 12,
    defaultDownPct: 0,
    terms: [6, 9, 12, 18, 24],
    ivaOnInterest: true,
    frequency: 'monthly',
    hint: 'A meses sin intereses la tasa es 0 %.',
  },
  store: {
    label: 'Crédito de tienda',
    icon: 'i:store',
    categoryId: 'shopping',
    debtKind: 'other',
    defaultRate: 0.7,
    defaultMonths: 12,
    defaultDownPct: 0,
    terms: [6, 12, 18, 24],
    ivaOnInterest: true,
    frequency: 'weekly',
    hint: 'Los abonos semanales de tienda suelen tener tasas muy altas (más de 60 % al año). Revisa el CAT en tu contrato.',
  },
  other: {
    label: 'Otro',
    icon: 'i:tag',
    categoryId: 'other',
    debtKind: 'other',
    defaultRate: 0.3,
    defaultMonths: 12,
    defaultDownPct: 0,
    terms: [6, 12, 24, 36],
    ivaOnInterest: true,
    frequency: 'monthly',
    hint: 'Pon la tasa anual de tu contrato (0 % si es sin intereses).',
  },
};

export interface FinancingTerms {
  /** Lo que te prestan (precio − enganche). */
  financedCents: number;
  /** Tasa anual (0.135 = 13.5 %). 0 = sin intereses. */
  annualRate: number;
  ivaOnInterest?: boolean;
  months: number;
  frequency?: LoanFrequency;
  firstPaymentDate: ISODate;
  /** Seguro u otros cargos fijos en cada pago. */
  insuranceCents?: number;
  /** Abonos a capital (se descuentan antes del pago en esa fecha). */
  extraPayments?: Array<{ date: ISODate; amountCents: number }>;
}

export interface AmortRow {
  n: number;
  date: ISODate;
  /** Pago total de ese periodo (capital + intereses + seguro). */
  paymentCents: number;
  principalCents: number;
  interestCents: number;
  insuranceCents: number;
  /** Lo que aún debes después de este pago. */
  balanceCents: number;
}

export function paymentCount(months: number, frequency: LoanFrequency = 'monthly'): number {
  return Math.max(1, Math.round((months * PERIODS_PER_YEAR[frequency]) / 12));
}

function periodRate(t: Pick<FinancingTerms, 'annualRate' | 'ivaOnInterest' | 'frequency'>): number {
  const iva = t.ivaOnInterest ? 1 + IVA_ON_INTEREST : 1;
  return (Math.max(0, t.annualRate) * iva) / PERIODS_PER_YEAR[t.frequency ?? 'monthly'];
}

export function paymentDate(first: ISODate, i: number, frequency: LoanFrequency = 'monthly'): ISODate {
  if (frequency === 'weekly') return addDays(first, 7 * i);
  if (frequency === 'biweekly') {
    const base = addMonths(first, Math.floor(i / 2));
    return i % 2 === 0 ? base : addDays(base, 15);
  }
  return addMonths(first, i);
}

/** Pago fijo por periodo (sin seguro): sistema francés. */
export function periodicPayment(t: FinancingTerms): number {
  const n = paymentCount(t.months, t.frequency);
  const r = periodRate(t);
  if (t.financedCents <= 0) return 0;
  if (r === 0) return Math.ceil(t.financedCents / n);
  return Math.round((t.financedCents * r) / (1 - Math.pow(1 + r, -n)));
}

/** Tabla de pagos. Con abonos a capital el pago se queda igual y terminas antes. */
export function amortization(t: FinancingTerms): AmortRow[] {
  const n = paymentCount(t.months, t.frequency);
  const r = periodRate(t);
  const insurance = Math.max(0, t.insuranceCents ?? 0);
  const extras = [...(t.extraPayments ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const rows: AmortRow[] = [];
  if (t.financedCents <= 0) return rows;
  const exact = r === 0 && !extras.length ? splitCents(t.financedCents, n) : null;
  const payment = periodicPayment(t);
  let balance = t.financedCents;
  let e = 0;
  for (let i = 0; i < n * 2 && balance > 0; i++) {
    const date = paymentDate(t.firstPaymentDate, i, t.frequency);
    while (e < extras.length && extras[e]!.date <= date) {
      balance = Math.max(0, balance - Math.max(0, extras[e]!.amountCents));
      e++;
    }
    if (balance <= 0) break;
    const interest = Math.round(balance * r);
    let principal = exact ? exact[i]! : payment - interest;
    if (principal <= 0) principal = 1;
    if (principal > balance || i === n - 1) principal = balance;
    balance -= principal;
    rows.push({
      n: i + 1,
      date,
      paymentCents: principal + interest + insurance,
      principalCents: principal,
      interestCents: interest,
      insuranceCents: insurance,
      balanceCents: balance,
    });
  }
  return rows;
}

export interface FinancingQuote {
  financedCents: number;
  downPaymentCents: number;
  /** Pago de cada periodo (con seguro). */
  paymentCents: number;
  /** Equivalente al mes (para comparar con tu ingreso). */
  monthlyCents: number;
  count: number;
  interestCents: number;
  insuranceTotalCents: number;
  openingFeeCents: number;
  totalPaidCents: number;
  /** Cuánto pagas de más sobre el precio. */
  extraCostCents: number;
  extraPct: number;
  lastDate: ISODate | null;
}

export function financingQuote(p: {
  priceCents: number;
  downPaymentCents: number;
  /** Comisión por apertura (% del monto financiado, se paga al inicio). */
  openingFeePct?: number;
} & Omit<FinancingTerms, 'financedCents'>): FinancingQuote {
  const down = Math.min(Math.max(0, p.downPaymentCents), p.priceCents);
  const financed = p.priceCents - down;
  const rows = amortization({ ...p, financedCents: financed });
  const interest = rows.reduce((s, r) => s + r.interestCents, 0);
  const insurance = rows.reduce((s, r) => s + r.insuranceCents, 0);
  const fee = Math.round((financed * Math.max(0, p.openingFeePct ?? 0)) / 100);
  const total = down + financed + interest + insurance + fee;
  const payment = rows[0]?.paymentCents ?? 0;
  return {
    financedCents: financed,
    downPaymentCents: down,
    paymentCents: payment,
    monthlyCents: Math.round((payment * PERIODS_PER_YEAR[p.frequency ?? 'monthly']) / 12),
    count: rows.length,
    interestCents: interest,
    insuranceTotalCents: insurance,
    openingFeeCents: fee,
    totalPaidCents: total,
    extraCostCents: total - p.priceCents,
    extraPct: p.priceCents ? Math.round(((total - p.priceCents) / p.priceCents) * 1000) / 10 : 0,
    lastDate: rows.at(-1)?.date ?? null,
  };
}

export const termsOf = (p: FinancingPlan): FinancingTerms => ({
  financedCents: p.financedCents,
  annualRate: p.annualRate,
  ivaOnInterest: p.ivaOnInterest,
  months: p.months,
  frequency: p.frequency,
  firstPaymentDate: p.firstPaymentDate,
  insuranceCents: p.insuranceCents,
  extraPayments: p.extraPayments,
});

export interface FinancingStatus {
  rows: AmortRow[];
  paidCount: number;
  totalCount: number;
  remainingCount: number;
  /** Capital que aún debes. */
  balanceCents: number;
  next: AmortRow | null;
  /** Pagos vencidos sin marcar. */
  overdueCount: number;
  interestPaidCents: number;
  interestLeftCents: number;
  /** Lo que falta pagar en total (capital + intereses + seguro). */
  leftToPayCents: number;
  progressPct: number;
  done: boolean;
}

export function financingStatus(p: FinancingPlan, today: ISODate): FinancingStatus {
  const rows = amortization(termsOf(p));
  const paid = Math.min(rows.length, Math.max(0, p.paidCount));
  const left = rows.slice(paid);
  const extras = p.extraPayments.reduce((s, x) => s + x.amountCents, 0);
  const balance = paid > 0 ? rows[paid - 1]!.balanceCents : Math.max(0, p.financedCents - extras);
  return {
    rows,
    paidCount: paid,
    totalCount: rows.length,
    remainingCount: left.length,
    balanceCents: left.length ? balance : 0,
    next: left[0] ?? null,
    overdueCount: left.filter((r) => r.date < today).length,
    interestPaidCents: rows.slice(0, paid).reduce((s, r) => s + r.interestCents, 0),
    interestLeftCents: left.reduce((s, r) => s + r.interestCents, 0),
    leftToPayCents: left.reduce((s, r) => s + r.paymentCents, 0),
    progressPct: p.financedCents ? Math.round(((p.financedCents - (left.length ? balance : 0)) / p.financedCents) * 100) : 100,
    done: left.length === 0,
  };
}

/** ¿Qué pasa si abonas a capital hoy? Ahorro en intereses y pagos que te quitas. */
export function prepaymentEffect(p: FinancingPlan, amountCents: number, date: ISODate): { interestSavedCents: number; paymentsSaved: number; newLastDate: ISODate | null } {
  const before = amortization(termsOf(p));
  const after = amortization({ ...termsOf(p), extraPayments: [...p.extraPayments, { date, amountCents }] });
  const interest = (rows: AmortRow[]) => rows.reduce((s, r) => s + r.interestCents, 0);
  return {
    interestSavedCents: Math.max(0, interest(before) - interest(after)),
    paymentsSaved: Math.max(0, before.length - after.length),
    newLastDate: after.at(-1)?.date ?? null,
  };
}

export interface Affordability {
  pct: number;
  level: 'ok' | 'warn' | 'high';
  message: string;
}

/** Regla práctica: lo que pagas de deudas al mes no debería pasar de 30 % (máximo 40 %) de tu ingreso. */
export function affordability(monthlyPaymentCents: number, monthlyIncomeCents?: number, otherDebtsMonthlyCents = 0): Affordability | null {
  if (!monthlyIncomeCents) return null;
  const pct = Math.round(((monthlyPaymentCents + otherDebtsMonthlyCents) / monthlyIncomeCents) * 100);
  if (pct <= 30) return { pct, level: 'ok', message: `Tus deudas serían el ${pct} % de tu ingreso: va bien (lo sano es hasta 30 %).` };
  if (pct <= 40) return { pct, level: 'warn', message: `Tus deudas serían el ${pct} % de tu ingreso: se va a sentir apretado (lo sano es hasta 30 %).` };
  return { pct, level: 'high', message: `Tus deudas serían el ${pct} % de tu ingreso: es demasiado. Busca más enganche, más plazo o algo más barato.` };
}

/** Si en vez de pagar la mensualidad la ahorras (con rendimiento), ¿en cuántos meses juntas el precio? */
export function monthsToSave(priceCents: number, monthlyCents: number, annualYield = 0, startCents = 0): number | null {
  if (monthlyCents <= 0) return null;
  const r = Math.max(0, annualYield) / 12;
  let saved = startCents;
  for (let m = 1; m <= 600; m++) {
    saved = saved * (1 + r) + monthlyCents;
    if (saved >= priceCents) return m;
  }
  return null;
}

// ——————————————————— Tu dinero trabajando ———————————————————

export interface MoneyAtWork {
  /** Dinero en cuentas que te pagan rendimiento. */
  yieldingCents: number;
  /** Lo que gana al mes (aprox., antes de impuestos). */
  monthlyYieldCents: number;
  best: { name: string; rate: number } | null;
  /** Para gastar (efectivo, débito, monederos). */
  liquidCents: number;
  /** Ahorro e inversión. */
  savedCents: number;
  /** Todo lo que debes en tarjetas (incluye MSI pendientes). */
  cardOwedCents: number;
  /** Lo que debes pagar en tus próximos pagos de tarjeta para no generar intereses. */
  dueSoonCents: number;
  nextDue: { accountId: string; date: ISODate; amountCents: number } | null;
  /** Lo que te sobra si pagaras hoy todas tus tarjetas (negativo = no te alcanza). */
  coverageCents: number;
  /** Lo que tendrías que pasar de tu ahorro a tu cuenta para el próximo pago. */
  moveCents: number;
  /** Tasa más alta de tus tarjetas (si no pagas el total). */
  cardRate: number;
  status: 'covered' | 'move' | 'short' | 'none';
}

export function moneyAtWork(p: { accounts: Account[]; balances: Record<string, number>; statements: CardStatement[]; today: ISODate }): MoneyAtWork {
  const active = p.accounts.filter((a) => !a.archived);
  const bal = (a: Account) => p.balances[a.id] ?? 0;
  const yielding = active.filter((a) => !LIABILITY_TYPES.has(a.type) && (a.yieldRate ?? 0) > 0 && bal(a) > 0);
  const yieldingCents = yielding.reduce((s, a) => s + bal(a), 0);
  const monthlyYield = yielding.reduce((s, a) => s + (bal(a) * (a.yieldRate ?? 0)) / 12, 0);
  const bestAcc = [...yielding].sort((a, b) => (b.yieldRate ?? 0) - (a.yieldRate ?? 0))[0];
  const liquid = availableMoney(active, p.balances);
  const saved = active.filter((a) => a.type === 'savings' || a.type === 'investment').reduce((s, a) => s + Math.max(0, bal(a)), 0);
  const cards = active.filter((a) => a.type === 'credit');
  const cardOwed = cards.reduce((s, a) => s + Math.max(0, -bal(a)), 0);
  const upcoming = p.statements.filter((st) => st.remainingToPayCents > 0 && st.dueDate >= p.today).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const dueSoon = upcoming.reduce((s, st) => s + st.remainingToPayCents, 0);
  const coverage = liquid + saved - cardOwed;
  const move = Math.max(0, dueSoon - Math.max(0, liquid));
  const cardRate = Math.max(0, ...cards.map((a) => a.credit?.annualRate ?? 0));
  return {
    yieldingCents,
    monthlyYieldCents: Math.round(monthlyYield),
    best: bestAcc ? { name: bestAcc.name, rate: bestAcc.yieldRate ?? 0 } : null,
    liquidCents: liquid,
    savedCents: saved,
    cardOwedCents: cardOwed,
    dueSoonCents: dueSoon,
    nextDue: upcoming[0] ? { accountId: upcoming[0].accountId, date: upcoming[0].dueDate, amountCents: upcoming[0].remainingToPayCents } : null,
    coverageCents: coverage,
    moveCents: move,
    cardRate,
    status: !cards.length ? 'none' : coverage < 0 ? 'short' : move > 0 ? 'move' : 'covered',
  };
}

/** Próximos pagos (y vencidos sin marcar) de tus compras a plazos, para "Pagos". */
export function financingUpcoming(debts: Debt[], today: ISODate, horizonDays = 30): UpcomingItem[] {
  const horizon = addDays(today, horizonDays);
  const out: UpcomingItem[] = [];
  for (const d of debts) {
    if (d.archived || !d.plan) continue;
    const st = financingStatus(d.plan, today);
    for (const row of st.rows.slice(st.paidCount)) {
      if (row.date > horizon) break;
      out.push({
        id: `fin_${d.id}_${row.n}`,
        type: 'financing',
        title: `${d.name} (${row.n}/${st.totalCount})`,
        emoji: FINANCING_INFO[d.plan.item].icon,
        date: row.date,
        daysUntil: daysBetween(today, row.date),
        amountCents: row.paymentCents,
        direction: 'out',
        refId: d.id,
      });
    }
  }
  return out;
}

/** Lo que aún debes de capital en todas tus compras a plazos. */
export function financingOwed(debts: Debt[], today: ISODate): number {
  return debts.filter((d) => !d.archived && d.plan).reduce((s, d) => s + financingStatus(d.plan!, today).balanceCents, 0);
}
