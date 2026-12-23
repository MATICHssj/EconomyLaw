import { addDays, daysBetween } from './dates';
import { findXmlTag, xmlAttrs } from './fiscal';
import { toCents } from './money';
import type { ISODate } from './dates';
import type { Payslip, PayslipLine, Transaction } from './schemas';

// ——————————————————— Recibo de nómina (CFDI de nómina 1.2) ———————————————————

/** Nombres claros de las percepciones más comunes (catálogo c_TipoPercepcion del SAT). */
export const PERCEPTION_LABELS: Record<string, string> = {
  '001': 'Sueldo',
  '002': 'Aguinaldo',
  '003': 'Reparto de utilidades (PTU)',
  '005': 'Fondo de ahorro',
  '010': 'Premio de puntualidad',
  '019': 'Horas extra',
  '021': 'Prima vacacional',
  '028': 'Comisiones',
  '029': 'Vales de despensa',
  '049': 'Premio de asistencia',
};

/** Nombres claros de las deducciones más comunes (catálogo c_TipoDeduccion del SAT). */
export const DEDUCTION_LABELS: Record<string, string> = {
  '001': 'IMSS (seguro social)',
  '002': 'ISR (impuesto)',
  '003': 'Aportaciones para el retiro',
  '004': 'Otros descuentos',
  '005': 'Aportaciones a vivienda',
  '006': 'Descuento por incapacidad',
  '007': 'Pensión alimenticia',
  '009': 'Crédito Infonavit',
  '010': 'Pago de crédito de vivienda',
  '011': 'Crédito Fonacot',
  '012': 'Adelanto de sueldo',
  '019': 'Cuota sindical',
};

/** Qué es cada cosa, en palabras sencillas. */
export const PAYSLIP_HINTS: Record<string, string> = {
  isr: 'El impuesto sobre tu sueldo. Tu empresa se lo paga al SAT por ti.',
  imss: 'Tu parte del seguro social: doctor, incapacidades, guardería y una parte para tu retiro.',
  subsidy: 'Un apoyo del gobierno para sueldos bajos. Se te regresa en el recibo.',
  infonavit: 'El abono de tu crédito de vivienda; tu empresa lo manda al Infonavit.',
  fonacot: 'El abono de tu crédito Fonacot; se descuenta directo de tu sueldo.',
  gross: 'Todo lo que ganaste antes de descuentos.',
  net: 'Lo que te llega a tu cuenta.',
};

export type PayslipParseResult =
  | { ok: true; payslip: Omit<Payslip, 'createdAt' | 'txId'> }
  | { ok: false; reason: 'not_cfdi' | 'not_payroll' };

const money = (v: string | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? toCents(n) : 0;
};

function tags(xml: string, localName: string): Record<string, string>[] {
  const re = new RegExp(`<(?:[\\w.-]+:)?${localName}\\b[^>]*>`, 'g');
  return [...xml.matchAll(re)].map((m) => xmlAttrs(m[0]));
}

const isoOrUndefined = (v: string | undefined): ISODate | undefined =>
  v && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : undefined;

const clean = (s: string | undefined, fallback: string) => {
  const t = (s ?? '').replace(/\s+/g, ' ').trim();
  return (t || fallback).slice(0, 100);
};

/**
 * Lee el XML del recibo de nómina (CFDI 3.3 o 4.0 con complemento de nómina 1.2).
 * Solo se queda con montos, fechas y el nombre de la empresa: nada de RFC, CURP ni NSS.
 */
export function parsePayslipXml(xml: string): PayslipParseResult {
  const comp = findXmlTag(xml, 'Comprobante');
  if (!comp) return { ok: false, reason: 'not_cfdi' };
  const c = xmlAttrs(comp);
  const nominaTag = tags(xml, 'Nomina')[0];
  if (!nominaTag) return { ok: false, reason: 'not_payroll' };
  const n = nominaTag;
  const emisor = xmlAttrs(findXmlTag(xml, 'Emisor') ?? '');
  const timbre = xmlAttrs(findXmlTag(xml, 'TimbreFiscalDigital') ?? '');

  const perceptions: PayslipLine[] = tags(xml, 'Percepcion')
    .map((a) => ({
      code: (a.TipoPercepcion ?? '').slice(0, 10),
      label: clean(a.Concepto, PERCEPTION_LABELS[a.TipoPercepcion ?? ''] ?? 'Percepción'),
      cents: money(a.ImporteGravado) + money(a.ImporteExento),
    }))
    .filter((l) => l.cents > 0)
    .slice(0, 30);
  const deductions: PayslipLine[] = tags(xml, 'Deduccion')
    .map((a) => {
      const code = (a.TipoDeduccion ?? '').slice(0, 10);
      // ISR e IMSS con nombre claro; lo demás como lo escribió tu empresa.
      const label =
        code === '001' || code === '002'
          ? DEDUCTION_LABELS[code]!
          : clean(a.Concepto, DEDUCTION_LABELS[code] ?? 'Descuento');
      return { code, label, cents: money(a.Importe) };
    })
    .filter((l) => l.cents > 0)
    .slice(0, 30);
  const otherPayments: PayslipLine[] = tags(xml, 'OtroPago')
    .map((a) => ({
      code: (a.TipoOtroPago ?? '').slice(0, 10),
      label:
        a.TipoOtroPago === '002'
          ? 'Subsidio para el empleo'
          : clean(a.Concepto, 'Otro pago'),
      cents: money(a.Importe),
    }))
    .filter((l) => l.cents > 0)
    .slice(0, 10);

  const sum = (ls: PayslipLine[]) => ls.reduce((s, l) => s + l.cents, 0);
  const isrCents = sum(deductions.filter((d) => d.code === '002'));
  const imssCents = sum(deductions.filter((d) => d.code === '001'));
  const grossCents = money(n.TotalPercepciones) || sum(perceptions);
  const otherPaymentsCents = money(n.TotalOtrosPagos) || sum(otherPayments);
  const totalDeductions = money(n.TotalDeducciones) || sum(deductions);
  const netCents =
    money(c.Total) || Math.max(0, grossCents + otherPaymentsCents - totalDeductions);
  const paidOn = isoOrUndefined(n.FechaPago) ?? isoOrUndefined(c.Fecha);
  if (!paidOn) return { ok: false, reason: 'not_payroll' };
  const uuid = (timbre.UUID ?? '').toUpperCase();

  return {
    ok: true,
    payslip: {
      id: uuid || `SIN-UUID-${paidOn}-${netCents}`,
      employer: clean(emisor.Nombre, 'Tu empresa').slice(0, 120),
      paidOn,
      periodStart: isoOrUndefined(n.FechaInicialPago),
      periodEnd: isoOrUndefined(n.FechaFinalPago),
      days: Number(n.NumDiasPagados) > 0 ? Number(n.NumDiasPagados) : undefined,
      grossCents,
      otherPaymentsCents,
      isrCents,
      imssCents,
      otherDeductionsCents: Math.max(0, totalDeductions - isrCents - imssCents),
      netCents,
      perceptions,
      deductions,
      otherPayments,
    },
  };
}

/**
 * El depósito que corresponde al recibo: un ingreso de unos días antes o después.
 * Primero el mismo monto exacto; si no, uno parecido (lo anotaste redondeado).
 */
export function matchPayslipDeposit(
  p: Pick<Payslip, 'paidOn' | 'netCents'>,
  transactions: Transaction[],
  taken: Set<string> = new Set(),
): { tx: Transaction; exact: boolean } | null {
  const near = transactions.filter(
    (t) =>
      t.kind === 'income' &&
      !taken.has(t.id) &&
      daysBetween(addDays(p.paidOn, -4), t.date) >= 0 &&
      daysBetween(t.date, addDays(p.paidOn, 5)) >= 0,
  );
  const exact = near.find((t) => t.amountMxnCents === p.netCents);
  if (exact) return { tx: exact, exact: true };
  const tolerance = Math.max(5000, Math.round(p.netCents * 0.02));
  const close = near
    .map((t) => ({ t, diff: Math.abs(t.amountMxnCents - p.netCents) }))
    .filter((x) => x.diff <= tolerance)
    .sort(
      (a, b) =>
        a.diff - b.diff ||
        Number(b.t.categoryId === 'salary') - Number(a.t.categoryId === 'salary'),
    )[0];
  return close ? { tx: close.t, exact: false } : null;
}

export interface PayslipYearSummary {
  year: number;
  count: number;
  grossCents: number;
  otherPaymentsCents: number;
  isrCents: number;
  imssCents: number;
  otherDeductionsCents: number;
  netCents: number;
  /** Aguinaldo y reparto de utilidades del año. */
  aguinaldoCents: number;
  ptuCents: number;
  /** De cada $100 que ganas, cuánto se va en ISR e IMSS. */
  taxPer100: number;
  employers: string[];
}

export function payslipYearSummary(payslips: Payslip[], year: number): PayslipYearSummary {
  const inYear = payslips.filter((p) => p.paidOn.startsWith(String(year)));
  const add = (f: (p: Payslip) => number) => inYear.reduce((s, p) => s + f(p), 0);
  const byCode = (code: string) =>
    add((p) => p.perceptions.filter((l) => l.code === code).reduce((s, l) => s + l.cents, 0));
  const grossCents = add((p) => p.grossCents);
  const isrCents = add((p) => p.isrCents);
  const imssCents = add((p) => p.imssCents);
  return {
    year,
    count: inYear.length,
    grossCents,
    otherPaymentsCents: add((p) => p.otherPaymentsCents),
    isrCents,
    imssCents,
    otherDeductionsCents: add((p) => p.otherDeductionsCents),
    netCents: add((p) => p.netCents),
    aguinaldoCents: byCode('002'),
    ptuCents: byCode('003'),
    taxPer100: grossCents > 0 ? Math.round(((isrCents + imssCents) / grossCents) * 100) : 0,
    employers: [...new Set(inYear.map((p) => p.employer))],
  };
}

export interface PayslipChange {
  label: string;
  kind: 'perception' | 'deduction' | 'other';
  /** Cuánto cambió (positivo = subió). */
  diffCents: number;
  isNew: boolean;
  gone: boolean;
}

/** Los recibos de la misma empresa, del más nuevo al más viejo. */
export function sortPayslips(payslips: Payslip[]): Payslip[] {
  return [...payslips].sort((a, b) => b.paidOn.localeCompare(a.paidOn) || b.id.localeCompare(a.id));
}

/** El recibo anterior de la misma empresa (para comparar). */
export function previousPayslip(payslips: Payslip[], current: Payslip): Payslip | null {
  return (
    sortPayslips(payslips).find(
      (p) => p.employer === current.employer && p.paidOn < current.paidOn,
    ) ?? null
  );
}

/** ¿Por qué cambió tu depósito? Lo que subió, bajó, apareció o ya no está. */
export function comparePayslips(prev: Payslip, cur: Payslip): PayslipChange[] {
  const lines = (p: Payslip) => {
    const m = new Map<string, { label: string; kind: PayslipChange['kind']; cents: number }>();
    const put = (kind: PayslipChange['kind'], l: PayslipLine) => {
      const key = `${kind}:${l.code}:${l.label.toLowerCase()}`;
      const cur = m.get(key);
      m.set(key, { label: l.label, kind, cents: (cur?.cents ?? 0) + l.cents });
    };
    p.perceptions.forEach((l) => put('perception', l));
    p.deductions.forEach((l) => put('deduction', l));
    p.otherPayments.forEach((l) => put('other', l));
    return m;
  };
  const a = lines(prev);
  const b = lines(cur);
  const out: PayslipChange[] = [];
  for (const key of new Set([...a.keys(), ...b.keys()])) {
    const before = a.get(key);
    const after = b.get(key);
    const diff = (after?.cents ?? 0) - (before?.cents ?? 0);
    if (Math.abs(diff) < 100) continue;
    out.push({
      label: (after ?? before)!.label,
      kind: (after ?? before)!.kind,
      diffCents: diff,
      isNew: !before,
      gone: !after,
    });
  }
  return out.sort((x, y) => Math.abs(y.diffCents) - Math.abs(x.diffCents));
}

/** Clave para explicar un renglón (ISR, IMSS, subsidio, Infonavit, Fonacot). */
export function payslipLineHint(kind: PayslipChange['kind'], l: PayslipLine): string | undefined {
  if (kind === 'deduction' && l.code === '002') return PAYSLIP_HINTS.isr;
  if (kind === 'deduction' && l.code === '001') return PAYSLIP_HINTS.imss;
  if (kind === 'other' && l.code === '002') return PAYSLIP_HINTS.subsidy;
  if (kind === 'deduction' && (l.code === '009' || l.code === '010' || /infonavit/i.test(l.label)))
    return PAYSLIP_HINTS.infonavit;
  if (kind === 'deduction' && (l.code === '011' || /fonacot/i.test(l.label)))
    return PAYSLIP_HINTS.fonacot;
  return undefined;
}
