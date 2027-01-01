import { describe, expect, it } from 'vitest';
import { readPasted } from './pasted';

const ctx = { today: '2026-12-20' };
const short = (text: string) =>
  readPasted(text, ctx).map(({ entry: e }) => e && [e.date, e.kind, e.description, e.amountCents]);

describe('pegar varios', () => {
  it('columnas de Excel con títulos: cargos, abonos y sin contar el saldo', () => {
    expect(
      short(
        'Fecha\tConcepto\tCargo\tAbono\tSaldo\n03/12/2026\tOXXO 123\t$85.50\t\t$1,000.00\n15/12/2026\tPago\t\t14,500.00\t$15,500.00',
      ),
    ).toEqual([
      ['2026-12-03', 'expense', 'OXXO 123', 85_50],
      ['2026-12-15', 'income', 'Pago', 14500_00],
    ]);
  });
  it('columnas sin títulos y con Ingreso/Egreso', () => {
    expect(short('Tacos\t120\t2026-12-01\tEgreso\nVenta\t900\t2026-12-02\tIngreso')).toEqual([
      ['2026-12-01', 'expense', 'Tacos', 120_00],
      ['2026-12-02', 'income', 'Venta', 900_00],
    ]);
  });
  it('un monto de cinco cifras no es una fecha de Excel', () => {
    expect(short('Refri\t12500')).toEqual([['2026-12-20', 'expense', 'Refri', 12500_00]]);
  });
  it('notas sueltas, y avisa del renglón sin monto', () => {
    expect(short('tacos 120\nno me acuerdo\ncafé 45 ayer')).toEqual([
      ['2026-12-20', 'expense', 'Tacos', 120_00],
      null,
      ['2026-12-19', 'expense', 'Café', 45_00],
    ]);
  });
});
