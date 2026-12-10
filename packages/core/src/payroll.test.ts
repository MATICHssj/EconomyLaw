import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { generateDemoData } from './demo';
import {
  comparePayslips,
  matchPayslipDeposit,
  parsePayslipXml,
  payslipYearSummary,
  previousPayslip,
} from './payroll';
import type { Payslip, Transaction } from './schemas';

const XML = readFileSync(new URL('../test-fixtures/nomina-cfdi40.xml', import.meta.url), 'utf8');

const tx = (p: Partial<Transaction>): Transaction => ({
  id: Math.random().toString(36).slice(2),
  kind: 'income',
  amountCents: 0,
  amountMxnCents: 0,
  currency: 'MXN',
  accountId: 'a',
  categoryId: 'salary',
  tags: [],
  attachments: [],
  description: 'Quincena',
  date: '2026-11-30',
  createdAt: '',
  updatedAt: '',
  source: 'app',
  status: 'cleared',
  reconciled: false,
  ...p,
});

const slip = (p: Partial<Payslip>): Payslip => ({
  id: Math.random().toString(36).slice(2),
  employer: 'Empresa',
  paidOn: '2026-11-15',
  grossCents: 900000,
  otherPaymentsCents: 0,
  isrCents: 75000,
  imssCents: 21245,
  otherDeductionsCents: 0,
  netCents: 803755,
  perceptions: [{ code: '001', label: 'Sueldo', cents: 900000 }],
  deductions: [
    { code: '002', label: 'ISR (impuesto)', cents: 75000 },
    { code: '001', label: 'IMSS (seguro social)', cents: 21245 },
  ],
  otherPayments: [],
  createdAt: '',
  ...p,
});

describe('recibo de nómina (XML)', () => {
  it('lee montos, fechas y empresa, sin RFC, CURP ni NSS', () => {
    const r = parsePayslipXml(XML);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const p = r.payslip;
    expect(p).toMatchObject({
      id: 'A1B2C3D4-E5F6-4A7B-8C9D-0E1F2A3B4C5D',
      employer: 'EMPRESA EJEMPLO & ASOCIADOS',
      paidOn: '2026-11-30',
      periodStart: '2026-11-16',
      periodEnd: '2026-11-30',
      days: 15,
      grossCents: 940000,
      isrCents: 75000,
      imssCents: 21245,
      otherDeductionsCents: 35000,
      netCents: 808755,
    });
    expect(p.perceptions.map((l) => [l.label, l.cents])).toEqual([
      ['Sueldo', 900000],
      ['Tiempo extra doble', 40000],
    ]);
    expect(p.deductions.map((l) => l.label)).toEqual([
      'IMSS (seguro social)',
      'ISR (impuesto)',
      'Abono FONACOT',
    ]);
    const saved = JSON.stringify(p);
    expect(saved).not.toMatch(/XAXX010101|CURP|00000000000|EEJ010101/);
  });

  it('una factura normal no es recibo de nómina', () => {
    const factura = XML.replace(/<cfdi:Complemento>[\s\S]*<\/cfdi:Complemento>/, '');
    expect(parsePayslipXml(factura)).toEqual({ ok: false, reason: 'not_payroll' });
    expect(parsePayslipXml('<hola/>')).toEqual({ ok: false, reason: 'not_cfdi' });
  });

  it('se junta con tu depósito: exacto, o parecido si lo anotaste redondeado', () => {
    const exact = tx({ amountMxnCents: 808755, date: '2026-11-30' });
    const rounded = tx({ amountMxnCents: 810000, date: '2026-12-01' });
    const far = tx({ amountMxnCents: 808755, date: '2026-12-20' });
    const p = { paidOn: '2026-11-30', netCents: 808755 };
    expect(matchPayslipDeposit(p, [rounded, exact, far])).toEqual({ tx: exact, exact: true });
    expect(matchPayslipDeposit(p, [rounded, far])).toEqual({ tx: rounded, exact: false });
    expect(matchPayslipDeposit(p, [far])).toBeNull();
    expect(matchPayslipDeposit(p, [exact], new Set([exact.id]))).toBeNull();
  });

  it('¿por qué cambió? horas extra y un descuento nuevo', () => {
    const a = slip({ paidOn: '2026-11-15' });
    const b = slip({
      paidOn: '2026-11-30',
      perceptions: [...a.perceptions, { code: '019', label: 'Horas extra', cents: 40000 }],
      deductions: [...a.deductions, { code: '011', label: 'Crédito Fonacot', cents: 35000 }],
    });
    expect(previousPayslip([a, b], b)?.id).toBe(a.id);
    expect(previousPayslip([a, b], a)).toBeNull();
    const c = comparePayslips(a, b);
    expect(c).toEqual([
      { label: 'Horas extra', kind: 'perception', diffCents: 40000, isNew: true, gone: false },
      { label: 'Crédito Fonacot', kind: 'deduction', diffCents: 35000, isNew: true, gone: false },
    ]);
  });

  it('resumen del año: cuánto ganaste, ISR, IMSS y aguinaldo', () => {
    const s = payslipYearSummary(
      [
        slip({ paidOn: '2026-11-15' }),
        slip({
          paidOn: '2026-12-15',
          perceptions: [{ code: '002', label: 'Aguinaldo', cents: 450000 }],
          grossCents: 450000,
        }),
        slip({ paidOn: '2025-12-15' }),
      ],
      2026,
    );
    expect(s).toMatchObject({
      count: 2,
      grossCents: 1350000,
      isrCents: 150000,
      imssCents: 42490,
      aguinaldoCents: 450000,
      taxPer100: 14,
    });
  });

  it('el demo trae recibos ligados a cada quincena', () => {
    const d = generateDemoData('2026-12-10');
    const txs = d.transactions!;
    expect(d.payslips!.length).toBeGreaterThanOrEqual(4);
    for (const p of d.payslips!) {
      const t = txs.find((x) => x.id === p.txId)!;
      expect(t.amountMxnCents).toBe(p.netCents);
      expect(p.grossCents - p.isrCents - p.imssCents - p.otherDeductionsCents).toBe(p.netCents);
    }
    const last = d.payslips!.at(-1)!;
    const prev = previousPayslip(d.payslips!, last)!;
    expect(comparePayslips(prev, last).map((c) => c.label)).toEqual(['Horas extra', 'Crédito Fonacot']);
  });
});
