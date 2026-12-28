import { describe, expect, it } from 'vitest';
import { parse, type ParseContextAccount } from './index';

const accounts = [
  { id: 'nom', name: 'BBVA Nómina', type: 'debit', institution: 'bbva', aliases: [] },
  { id: 'azul', name: 'BBVA Azul', type: 'credit', institution: 'bbva', aliases: [] },
  { id: 'wal', name: 'Inbursa Walmart', type: 'credit', institution: 'inbursa', aliases: [] },
  { id: 'cos', name: 'Banamex Costco', type: 'credit', institution: 'banamex', aliases: [] },
] as ParseContextAccount[];
const p = (t: string) => {
  const r = parse(t, { accounts, today: '2026-12-28' });
  if (!r.ok) throw new Error(t);
  return r.entry;
};

describe('tarjetas con nombre completo', () => {
  it('el nombre de la cuenta no cambia el tipo ni la categoría', () => {
    expect(p('cafe 50 con bbva nomina')).toMatchObject({ kind: 'expense', accountId: 'nom', categoryId: 'coffee' });
    expect(p('cafe 50 con bbva azul')).toMatchObject({ kind: 'expense', accountId: 'azul' });
    expect(p('gasolina 300 con inbursa walmart')).toMatchObject({ accountId: 'wal', categoryId: 'gas' });
  });
  it('pagarle a una tarjeta de tienda es un abono', () => {
    expect(p('pague 500 a banamex costco')).toMatchObject({ kind: 'debt_payment', toAccountId: 'cos' });
    expect(p('pague 500 a mi tarjeta inbursa walmart')).toMatchObject({ kind: 'debt_payment', toAccountId: 'wal' });
  });
  it('las tiendas y el sueldo siguen igual', () => {
    expect(p('costco 900')).toMatchObject({ kind: 'expense', merchant: 'Costco' });
    expect(p('900 en costco con banamex costco')).toMatchObject({ merchant: 'Costco', accountId: 'cos' });
    expect(p('sears 400')).toMatchObject({ kind: 'expense', merchant: 'Sears' });
    expect(p('me cayeron 5000 en bbva nomina')).toMatchObject({ kind: 'income', categoryId: 'salary', accountId: 'nom' });
    expect(p('cuenca 300 hotel').accountHint).toBeUndefined();
  });
});
