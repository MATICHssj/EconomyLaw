import { describe, expect, it } from 'vitest';
import { adjustmentDelta, balanceCheckDue, shownBalance } from './balances';

describe('ponte al corriente', () => {
  it('pregunta la primera vez y luego según la frecuencia elegida', () => {
    expect(balanceCheckDue('weekly', undefined, '2026-11-29')).toBe(true);
    expect(balanceCheckDue('weekly', '2026-11-25', '2026-11-29')).toBe(false);
    expect(balanceCheckDue('weekly', '2026-11-22', '2026-11-29')).toBe(true);
    expect(balanceCheckDue('daily', '2026-11-28', '2026-11-29')).toBe(true);
    expect(balanceCheckDue('daily', '2026-11-29', '2026-11-29')).toBe(false);
    expect(balanceCheckDue('biweekly', '2026-11-20', '2026-11-29')).toBe(false);
    expect(balanceCheckDue('monthly', '2026-10-29', '2026-11-29')).toBe(true);
    expect(balanceCheckDue('never', undefined, '2026-11-29')).toBe(false);
  });

  it('en efectivo ajusta lo que tienes; en tarjetas, lo que debes', () => {
    const cash = { type: 'cash' as const };
    const card = { type: 'credit' as const };
    // La app calcula -$230 en "Mi dinero" pero de verdad tienes $500.
    expect(adjustmentDelta(cash, -23000, 50000)).toBe(73000);
    expect(adjustmentDelta(cash, 50000, 50000)).toBe(0);
    // La tarjeta calcula que debes $1,000 (saldo -1000) y en realidad debes $1,200.
    expect(shownBalance(card, -100000)).toBe(100000);
    expect(adjustmentDelta(card, -100000, 120000)).toBe(-20000);
    expect(adjustmentDelta(card, -100000, 0)).toBe(100000);
  });
});
