import { describe, expect, it } from 'vitest';
import { CARD_CATALOG, searchCards } from './cards';
import { INSTITUTIONS, INSTITUTION_MAP } from './institutions';

const names = (q: string, t?: Parameters<typeof searchCards>[1]) => searchCards(q, t).map((c) => c.name);

describe('lista de tarjetas', () => {
  it('sin ids ni nombres repetidos y todas con un banco que existe', () => {
    expect(new Set(CARD_CATALOG.map((c) => c.id)).size).toBe(CARD_CATALOG.length);
    expect(new Set(CARD_CATALOG.map((c) => `${c.type}|${c.name}`)).size).toBe(CARD_CATALOG.length);
    expect(new Set(INSTITUTIONS.map((i) => i.id)).size).toBe(INSTITUTIONS.length);
    for (const c of CARD_CATALOG) {
      expect(INSTITUTION_MAP[c.institution]).toBeDefined();
      expect(c.name.length).toBeLessThanOrEqual(60);
    }
  });
  it('trae muchas de crédito y de débito', () => {
    expect(searchCards('', ['credit']).length).toBeGreaterThan(110);
    expect(searchCards('', ['debit']).length).toBeGreaterThan(60);
  });
  it('encuentra sin acentos, en cualquier orden y por tienda', () => {
    expect(names('azul bbva')[0]).toBe('BBVA Azul');
    expect(names('costco')).toEqual(['Banamex Costco']);
    expect(names('uala', ['debit'])).toEqual(['Ualá Débito']);
    expect(names('aeromexico')).toEqual(['Santander Aeroméxico Platinum', 'Santander Aeroméxico Infinite', 'Amex Aeroméxico']);
    expect(names('banorte nomina')[0]).toBe('Banorte Nómina');
    expect(names('sams')).toEqual(['Inbursa Sam’s Club', 'INVEX Sam’s Club']);
    expect(names('scotia travel')).toEqual(['Scotia Travel Oro', 'Scotia Travel Platinum']);
    expect(names('tarjeta que no existe')).toEqual([]);
  });
});
