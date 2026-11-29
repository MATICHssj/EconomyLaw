import { describe, expect, it } from 'vitest';
import { aguinaldo, fuelEstimate, msiVsCash, splitBill } from './index';

describe('calculadoras', () => {
  it('gasolina: con 2 de 8 rayas y $500 de carga, cuánto me dura', () => {
    const r = fuelEstimate({
      tankLiters: 48,
      totalBars: 8,
      barsNow: 2,
      kmPerLiter: 12,
      kmPerDay: 40,
      pricePerLiterCents: 2400,
      load: { pesosCents: 50000 },
    });
    // 2/8 de 48 L = 12 L; $500 / $24 = 20.8 L → 32.8 L.
    expect(r.litersNow).toBe(12);
    expect(r.litersAdded).toBe(20.8);
    expect(r.barsAfter).toBe(5.5);
    expect(r.rangeKm).toBe(394);
    expect(r.daysLeft).toBe(9.8);
    // Reserva de 1 raya (6 L): (32.83 - 6) × 12 / 40 ≈ 8 días.
    expect(r.daysUntilReserve).toBe(8);
    expect(r.costPerKmCents).toBe(200);
    expect(r.fillCostCents).toBe(86400);
    expect(r.overflowCents).toBe(0);
  });

  it('gasolina: llenar el tanque y lo que no cabe', () => {
    const base = { tankLiters: 40, totalBars: 10, barsNow: 8, kmPerLiter: 15, kmPerDay: 50, pricePerLiterCents: 2500 };
    expect(fuelEstimate({ ...base, load: { fill: true } })).toMatchObject({ litersAfter: 40, litersAdded: 8 });
    // $500 = 20 L, pero solo caben 8 L → sobran $300.
    expect(fuelEstimate({ ...base, load: { pesosCents: 50000 } }).overflowCents).toBe(30000);
  });

  it('dividir la cuenta con propina y redondeo', () => {
    expect(splitBill(120000, 3, 10)).toMatchObject({ tipCents: 12000, totalCents: 132000, perPersonCents: 44000 });
    const r = splitBill(100000, 3, 10, 1000);
    expect(r.perPersonCents).toBe(37000);
    expect(r.roundingExtraCents).toBe(1000);
  });

  it('aguinaldo: año completo y proporcional', () => {
    expect(aguinaldo({ monthlySalaryCents: 1500000, startDate: '2020-03-01', year: 2026 })).toMatchObject({
      dailySalaryCents: 50000,
      aguinaldoCents: 750000,
      deadline: '2026-12-20',
    });
    // Entró el 1 de julio: 184 de 365 días.
    const half = aguinaldo({ monthlySalaryCents: 1500000, startDate: '2026-07-01', year: 2026 });
    expect(half.daysWorked).toBe(184);
    expect(half.aguinaldoCents).toBe(Math.round(50000 * 15 * (184 / 365)));
  });

  it('MSI vs contado', () => {
    const same = msiVsCash({ priceCents: 1200000, months: 12, today: '2026-01-01' });
    expect(same).toMatchObject({ monthlyCents: 100000, best: 'same' });
    // Si tu dinero rinde 7 % anual, los MSI convienen.
    expect(msiVsCash({ priceCents: 1200000, months: 12, annualRate: 0.07, today: '2026-01-01' }).best).toBe('msi');
    // Con 10 % de descuento de contado, conviene contado.
    expect(msiVsCash({ priceCents: 1200000, months: 12, cashDiscountPct: 10, annualRate: 0.07, today: '2026-01-01' }).best).toBe('cash');
  });
});
