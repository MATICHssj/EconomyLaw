import { addDays, daysBetween, type ISODate } from './dates';

/**
 * Calculadoras del día a día: gasolina, dividir la cuenta, aguinaldo y
 * meses sin intereses vs. contado. Todo en centavos salvo litros y km.
 */

// ——————————————————— Gasolina ———————————————————

export interface FuelInput {
  /** Capacidad del tanque en litros. */
  tankLiters: number;
  /** Rayas (o marcas) que tiene el medidor cuando está lleno. */
  totalBars: number;
  /** Rayas que marca ahora. */
  barsNow: number;
  /** Rendimiento: km por litro. */
  kmPerLiter: number;
  /** Cuántos km manejas al día (en promedio). */
  kmPerDay: number;
  /** Precio por litro en centavos. */
  pricePerLiterCents: number;
  /** Carga que vas a poner: en pesos (centavos) o "lleno". */
  load?: { pesosCents: number } | { fill: true };
  /** Rayas que quieres guardar como reserva antes de volver a cargar. */
  reserveBars?: number;
}

export interface FuelResult {
  litersNow: number;
  litersAdded: number;
  litersAfter: number;
  barsAfter: number;
  /** Lo que costaría llenarlo desde lo que tiene ahora. */
  fillCostCents: number;
  rangeKm: number;
  daysLeft: number;
  /** Días hasta llegar a la reserva (cuándo te conviene volver a cargar). */
  daysUntilReserve: number;
  costPerKmCents: number;
  monthlyCostCents: number;
  /** Si pediste más de lo que cabe, cuánto sobró (en centavos). */
  overflowCents: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function fuelEstimate(i: FuelInput): FuelResult {
  const tank = Math.max(1, i.tankLiters);
  const bars = Math.max(1, i.totalBars);
  const price = Math.max(1, i.pricePerLiterCents);
  const litersNow = (tank * Math.min(Math.max(0, i.barsNow), bars)) / bars;
  const room = tank - litersNow;
  let litersAdded = 0;
  let overflowCents = 0;
  if (i.load && 'fill' in i.load) litersAdded = room;
  else if (i.load) {
    const wanted = i.load.pesosCents / price;
    litersAdded = Math.min(room, wanted);
    overflowCents = Math.max(0, Math.round((wanted - room) * price));
  }
  const litersAfter = litersNow + litersAdded;
  const kmPerLiter = Math.max(0.1, i.kmPerLiter);
  const rangeKm = litersAfter * kmPerLiter;
  const perDay = Math.max(0.1, i.kmPerDay);
  const reserveLiters = (tank * Math.max(0, i.reserveBars ?? 1)) / bars;
  return {
    litersNow: round1(litersNow),
    litersAdded: round1(litersAdded),
    litersAfter: round1(litersAfter),
    barsAfter: round1((litersAfter / tank) * bars),
    fillCostCents: Math.round(room * price),
    rangeKm: Math.round(rangeKm),
    daysLeft: round1(rangeKm / perDay),
    daysUntilReserve: round1(Math.max(0, (litersAfter - reserveLiters) * kmPerLiter) / perDay),
    costPerKmCents: Math.round(price / kmPerLiter),
    monthlyCostCents: Math.round(((perDay * 30) / kmPerLiter) * price),
    overflowCents,
  };
}

// ——————————————————— Dividir la cuenta ———————————————————

export interface BillSplit {
  tipCents: number;
  totalCents: number;
  perPersonCents: number;
  /** Lo que sobra al redondear (para que nadie ponga de menos). */
  roundingExtraCents: number;
}

/** Divide una cuenta con propina; `roundTo` redondea hacia arriba (p. ej. a $5 = 500). */
export function splitBill(billCents: number, people: number, tipPct: number, roundTo = 0): BillSplit {
  const n = Math.max(1, Math.floor(people));
  const tipCents = Math.round((billCents * Math.max(0, tipPct)) / 100);
  const totalCents = billCents + tipCents;
  const exact = Math.ceil(totalCents / n);
  const perPersonCents = roundTo > 0 ? Math.ceil(exact / roundTo) * roundTo : exact;
  return { tipCents, totalCents, perPersonCents, roundingExtraCents: perPersonCents * n - totalCents };
}

// ——————————————————— Aguinaldo ———————————————————

export interface AguinaldoResult {
  dailySalaryCents: number;
  daysWorked: number;
  /** Proporción del año trabajada (0..1). */
  proportion: number;
  aguinaldoCents: number;
  /** Fecha límite legal para pagarlo (20 de diciembre). */
  deadline: ISODate;
}

/**
 * Aguinaldo según la Ley Federal del Trabajo (art. 87): al menos 15 días de
 * salario, pagado antes del 20 de diciembre; si no trabajaste el año completo,
 * te toca la parte proporcional. Monto bruto (antes de impuestos).
 */
export function aguinaldo(p: {
  monthlySalaryCents: number;
  aguinaldoDays?: number;
  /** Fecha de ingreso; si es antes del 1 de enero del año, cuenta el año completo. */
  startDate: ISODate;
  year: number;
}): AguinaldoResult {
  const yearStart = `${p.year}-01-01`;
  const yearEnd = `${p.year}-12-31`;
  const from = p.startDate > yearStart ? p.startDate : yearStart;
  const daysInYear = daysBetween(yearStart, yearEnd) + 1;
  const daysWorked = from > yearEnd ? 0 : daysBetween(from, yearEnd) + 1;
  const proportion = daysWorked / daysInYear;
  const daily = Math.round(p.monthlySalaryCents / 30);
  const days = Math.max(15, p.aguinaldoDays ?? 15);
  return {
    dailySalaryCents: daily,
    daysWorked,
    proportion,
    aguinaldoCents: Math.round(daily * days * proportion),
    deadline: `${p.year}-12-20`,
  };
}

// ——————————————————— ¿MSI o de contado? ———————————————————

export interface MsiVsCash {
  monthlyCents: number;
  totalMsiCents: number;
  cashCents: number;
  /** Lo que valen hoy los pagos a meses si ese dinero rinde `annualRate` mientras tanto. */
  msiPresentValueCents: number;
  /** Positivo = conviene MSI por esta cantidad; negativo = conviene contado. */
  advantageMsiCents: number;
  best: 'msi' | 'cash' | 'same';
  lastPayment: ISODate;
}

/**
 * Compara pagar a meses sin intereses contra pagar de contado (con descuento,
 * si lo hay). Si mientras pagas a meses ese dinero rinde (CETES, cuenta que
 * paga intereses), los MSI salen un poco más baratos en dinero de hoy.
 */
export function msiVsCash(p: {
  priceCents: number;
  months: number;
  cashDiscountPct?: number;
  /** Rendimiento anual de tu dinero mientras tanto (p. ej. 0.07 = 7 %). */
  annualRate?: number;
  today: ISODate;
}): MsiVsCash {
  const months = Math.max(1, Math.floor(p.months));
  const monthly = Math.ceil(p.priceCents / months);
  const r = Math.max(0, p.annualRate ?? 0) / 12;
  let pv = 0;
  for (let k = 1; k <= months; k++) pv += monthly / (1 + r) ** k;
  const cash = Math.round(p.priceCents * (1 - Math.max(0, p.cashDiscountPct ?? 0) / 100));
  const advantage = Math.round(cash - pv);
  return {
    monthlyCents: monthly,
    totalMsiCents: monthly * months,
    cashCents: cash,
    msiPresentValueCents: Math.round(pv),
    advantageMsiCents: advantage,
    best: Math.abs(advantage) < 100 ? 'same' : advantage > 0 ? 'msi' : 'cash',
    lastPayment: addDays(p.today, months * 30),
  };
}
