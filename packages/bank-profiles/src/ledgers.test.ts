import { describe, expect, it } from 'vitest';
import { detectLedgers } from './ledgers';
import { dedupe } from './statements';

const d = (s: string) => new Date(`${s}T00:00:00Z`);

describe('Excel hecho a mano', () => {
  const rows = [
    ['Cuenta de los dos', null, null, null, null, 'Tarjeta azul', null, null, null],
    ['Fecha', 'Tipo', 'Lugar', 'Monto', null, 'Fecha', 'Tipo', 1500, null],
    [d('2026-01-05'), 'Ingreso', 'Aporte', 1000, null, d('2026-01-06'), 'Egreso', 'Súper', 350.5],
    [d('2026-01-07'), 'Egreso', 'Mercado', 120.1, null, d('2026-01-08'), 'Ingreso', 'Pago', 200],
    [null, 'Egreso', 'Café', 45, null, null, null, null, null],
    [null, 'Egreso', 'Café', 45, null, null, null, null, null],
    [null, null, 'Total', null, null, null, null, null, 999],
  ];
  it('encuentra las tablas lado a lado, aunque a una le falten títulos', () => {
    const [a, b, ...rest] = detectLedgers([{ name: 'Enero', rows }]);
    expect(rest).toEqual([]);
    expect(a).toMatchObject({ title: 'Cuenta de los dos', kind: 'ledger', inCents: 100000, outCents: 21010 });
    expect(a!.rows).toHaveLength(4);
    expect(a!.rows[2]).toMatchObject({ date: '2026-01-07', description: 'Café' });
    // Dos cafés iguales el mismo día son dos gastos, no uno repetido.
    expect(new Set(dedupe(a!.rows, []).map((x) => x.hash)).size).toBe(4);
    expect(b).toMatchObject({ title: 'Tarjeta azul', inCents: 20000, outCents: 35050 });
    expect(b!.rows[0]!.description).toBe('Súper');
  });
  it('reconoce lo que se va pagando con saldo restante y quién abonó', () => {
    const [t] = detectLedgers([
      { name: 'Pagos', rows: [['Viaje'], ['Fecha', 'Monto', 'Saldo restante', 'Quién'], [46027, 500, 1500, 'Ale'], [46058, 700, 800, 'Sam']] },
    ]);
    expect(t).toMatchObject({ kind: 'payments', title: 'Viaje', remainingCents: 80000, people: ['Ale', 'Sam'] });
    expect(t!.rows[0]!.date).toBe('2026-01-05');
  });
  it('una hoja sin tablas de fechas no da nada', () => {
    expect(detectLedgers([{ name: 'Notas', rows: [['Usuario', 'Clave'], ['x', 'y']] }])).toEqual([]);
  });
});
