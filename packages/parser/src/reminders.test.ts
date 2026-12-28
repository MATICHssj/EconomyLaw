import { describe, expect, it } from 'vitest';
import { parseReminders, type ParsedReminder } from './reminders';

// Lunes 28 de diciembre de 2026
const ctx = {
  today: '2026-12-28',
  accounts: [
    { id: 'nu', name: 'Nu', type: 'credit' as const, institution: 'nu' },
    { id: 'bbva', name: 'BBVA', type: 'debit' as const, institution: 'bbva' },
  ],
};
const one = (t: string, o = {}): Partial<ParsedReminder> => {
  const r = parseReminders(t, ctx, o);
  expect(r, t).toHaveLength(1);
  return r[0]!;
};

describe('pendientes escritos', () => {
  it.each([
    ['pagar luz 500 el 15', '2027-01-15'],
    ['pagar luz 500 el día 30', '2026-12-30'],
    ['pagar luz 500 mañana', '2026-12-29'],
    ['mañana pagar luz 500', '2026-12-29'],
    ['pagar luz 500 pasado mañana', '2026-12-30'],
    ['pagar luz 500 el viernes', '2027-01-01'],
    ['pagar luz 500 el lunes', '2027-01-04'],
    ['pagar luz 500 el próximo jueves', '2026-12-31'],
    ['pagar luz 500 el viernes 8 de enero', '2027-01-08'],
    ['pagar luz 500 en 5 días', '2027-01-02'],
    ['pagar luz 500 en una semana', '2027-01-04'],
    ['pagar luz 500 a fin de mes', '2026-12-31'],
    ['pagar luz 500 el 3 de febrero', '2027-02-03'],
    ['pagar luz 500 el 3 de marzo del 2028', '2028-03-03'],
    ['pagar luz 500 el 15/01', '2027-01-15'],
    ['pagar luz 500 antes del 10', '2027-01-10'],
    ['el 15 hay que pagar la luz 500', '2027-01-15'],
    ['recuérdame pagar la luz 500 el primero de enero', '2027-01-01'],
  ])('%s', (text, date) => {
    expect(one(text)).toMatchObject({ name: 'Luz', amountCents: 50000, date, dated: true, direction: 'out', frequency: 'once' });
  });

  it('sin monto también se puede', () => {
    expect(one('pagar tenencia el 20 de marzo')).toMatchObject({ name: 'Tenencia', amountCents: 0, date: '2027-03-20' });
    expect(one('recuérdame el predial')).toMatchObject({ name: 'Predial', amountCents: 0, date: '2026-12-29', dated: false });
  });

  it('lo que se repite', () => {
    expect(one('pagar renta 7500 el 5 de cada mes')).toMatchObject({ name: 'Renta', amountCents: 750000, date: '2027-01-05', frequency: 'monthly' });
    expect(one('pagar renta 7500 cada día 1')).toMatchObject({ date: '2027-01-01', frequency: 'monthly', amountCents: 750000 });
    expect(one('pagar gimnasio 150 cada viernes')).toMatchObject({ date: '2027-01-01', frequency: 'weekly' });
    expect(one('pagar luz 500 cada 2 meses el 10')).toMatchObject({ name: 'Luz', date: '2027-01-10', frequency: 'bimonthly', amountCents: 50000 });
  });

  it('tarjeta, cuenta y cobros', () => {
    expect(one('pagar tarjeta nu 2000 el 15')).toMatchObject({ kind: 'debt_payment', toAccountId: 'nu', amountCents: 200000, name: 'Tarjeta nu' });
    expect(one('pagar internet 499 el 10 con bbva')).toMatchObject({ accountId: 'bbva', kind: 'expense', amountCents: 49900 });
    expect(one('me pagan 5000 el viernes')).toMatchObject({ direction: 'in', kind: 'income', amountCents: 500000 });
  });

  it('varios a la vez', () => {
    expect(parseReminders('pagar luz 500 el 15, agua 200 el 20', ctx).map((r) => [r.name, r.amountCents, r.date])).toEqual([
      ['Luz', 50000, '2027-01-15'],
      ['Agua', 20000, '2027-01-20'],
    ]);
    expect(parseReminders('pagar luz 500 y agua 200 el 20', ctx).map((r) => r.date)).toEqual(['2027-01-20', '2027-01-20']);
  });

  it('en la Agenda no hace falta decir "pagar"', () => {
    expect(one('colegiatura 3,500 el 5', { always: true })).toMatchObject({ amountCents: 350000, date: '2027-01-05' });
    expect(one('dentista 800', { always: true, defaultDate: '2027-01-09' })).toMatchObject({ date: '2027-01-09', dated: false });
  });

  it('los gastos de siempre no se vuelven pendientes', () => {
    for (const t of ['galleta 30', 'ayer tacos 120', 'luz 500', 'pagué luz 500 el 15', 'me pagaron 15000', 'pagar luz 500', 'tv 12000 a 12 msi con nu', 'gasolina 500 el viernes', '+15000 quincena', 'le presté 200 a Juan'])
      expect(parseReminders(t, ctx), t).toEqual([]);
  });
});
