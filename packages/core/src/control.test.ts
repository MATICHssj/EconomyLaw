import { describe, expect, it } from 'vitest';
import {
  addQuincenas,
  generateDemoData,
  quincenaOf,
  quincenaSummaries,
  tagSummaries,
  TransactionSchema,
  unusualCharges,
  warrantyEndDate,
  warrantyStatus,
  type Transaction,
} from './index';

let n = 0;
const tx = (p: Partial<Transaction>): Transaction =>
  TransactionSchema.parse({
    id: p.id ?? `t${++n}`,
    kind: 'expense',
    amountCents: p.amountMxnCents ?? 0,
    amountMxnCents: 0,
    accountId: 'a1',
    categoryId: 'food',
    description: 'x',
    date: '2026-12-01',
    createdAt: `2026-12-01T00:00:${String(n % 60).padStart(2, '0')}Z`,
    updatedAt: '2026-12-01T00:00:00Z',
    ...p,
  });

describe('por quincena', () => {
  it('sabe en qué quincena cae cada día', () => {
    expect(quincenaOf('2026-12-15')).toMatchObject({ key: '2026-12-1', from: '2026-12-01', to: '2026-12-15', label: '1ª quincena de diciembre' });
    expect(quincenaOf('2026-02-20')).toMatchObject({ from: '2026-02-16', to: '2026-02-28', short: '16–28 feb' });
  });
  it('avanza y retrocede entre meses y años', () => {
    const q = quincenaOf('2026-01-05');
    expect(addQuincenas(q, -1).key).toBe('2025-12-2');
    expect(addQuincenas(q, -2).key).toBe('2025-12-1');
    expect(addQuincenas(q, 3).key).toBe('2026-02-2');
  });
  it('resume lo que entró y se utilizó en cada quincena', () => {
    const txs = [
      tx({ kind: 'income', amountMxnCents: 800_000, date: '2026-11-30', categoryId: 'salary' }),
      tx({ amountMxnCents: 30_000, date: '2026-11-20' }),
      tx({ amountMxnCents: 12_000, date: '2026-12-03' }),
      tx({ kind: 'income', amountMxnCents: 800_000, date: '2026-12-15', categoryId: 'salary' }),
    ];
    const s = quincenaSummaries(txs, [], '2026-12-10', 3);
    expect(s.map((q) => q.key)).toEqual(['2026-11-1', '2026-11-2', '2026-12-1']);
    expect(s[1]).toMatchObject({ incomeCents: 800_000, spentCents: 30_000 });
    // La quincena actual cuenta hasta hoy (lo del 15 aún no llega).
    expect(s[2]).toMatchObject({ incomeCents: 0, spentCents: 12_000 });
  });
});

describe('cobros raros', () => {
  const today = '2026-12-10';
  it('una suscripción que subió de precio', () => {
    const txs = [
      tx({ description: 'Netflix', categoryId: 'subscriptions', amountMxnCents: 29_900, date: '2026-09-05' }),
      tx({ description: 'Netflix', categoryId: 'subscriptions', amountMxnCents: 29_900, date: '2026-10-05' }),
      tx({ description: 'Netflix', categoryId: 'subscriptions', amountMxnCents: 29_900, date: '2026-11-05' }),
      tx({ id: 'nx', description: 'Netflix', categoryId: 'subscriptions', amountMxnCents: 32_900, date: '2026-12-05' }),
    ];
    const a = unusualCharges(txs, today);
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ kind: 'price_up', txId: 'nx', previousCents: 29_900 });
    expect(a[0]!.text).toContain('$360');
  });
  it('no avisa si el precio es igual o cambia poquito', () => {
    const txs = [
      tx({ description: 'Spotify', categoryId: 'subscriptions', amountMxnCents: 12_900, date: '2026-10-05' }),
      tx({ description: 'Spotify', categoryId: 'subscriptions', amountMxnCents: 12_900, date: '2026-11-05' }),
      tx({ description: 'Spotify', categoryId: 'subscriptions', amountMxnCents: 12_900, date: '2026-12-05' }),
    ];
    expect(unusualCharges(txs, today)).toEqual([]);
  });
  it('el súper que sale parecido no es "subió de precio"', () => {
    const txs = [
      tx({ description: 'La Comer', categoryId: 'groceries', amountMxnCents: 91_585, date: '2026-09-05' }),
      tx({ description: 'La Comer', categoryId: 'groceries', amountMxnCents: 91_585, date: '2026-10-05' }),
      tx({ description: 'La Comer', categoryId: 'groceries', amountMxnCents: 91_585, date: '2026-11-05' }),
      tx({ description: 'La Comer', categoryId: 'groceries', amountMxnCents: 112_010, date: '2026-12-05' }),
    ];
    expect(unusualCharges(txs, today)).toEqual([]);
  });
  it('cobro doble del banco y gasto anotado dos veces', () => {
    const txs = [
      tx({ id: 'b1', merchant: 'Liverpool', description: 'Liverpool', amountMxnCents: 89_900, date: '2026-12-08', source: 'notification' }),
      tx({ id: 'b2', merchant: 'Liverpool', description: 'Liverpool', amountMxnCents: 89_900, date: '2026-12-08', source: 'notification' }),
      tx({ id: 'm1', description: 'súper', amountMxnCents: 54_000, date: '2026-12-09' }),
      tx({ id: 'm2', description: 'súper', amountMxnCents: 54_000, date: '2026-12-09' }),
      // Dos cafés iguales el mismo día: normal, no se avisa.
      tx({ description: 'café', amountMxnCents: 4_500, date: '2026-12-09' }),
      tx({ description: 'café', amountMxnCents: 4_500, date: '2026-12-09' }),
    ];
    const a = unusualCharges(txs, today).filter((x) => x.kind === 'double');
    expect(a.map((x) => x.id).sort()).toEqual(['double:b1:b2', 'double:m1:m2']);
    expect(a.find((x) => x.id === 'double:b1:b2')!.title).toContain('cobraron dos veces');
    expect(a.find((x) => x.id === 'double:m1:m2')!.title).toContain('Anotaste dos veces');
  });
  it('comercio nuevo del banco: grande, en dólares o muy chiquito', () => {
    const txs = [
      tx({ description: 'Oxxo', amountMxnCents: 6_000, date: '2026-11-01', source: 'notification' }),
      tx({ description: 'Oxxo', amountMxnCents: 80_000, date: '2026-12-09', source: 'notification' }), // ya conocido
      tx({ id: 'big', description: 'TIENDA XYZ ONLINE', amountMxnCents: 250_000, date: '2026-12-09', source: 'notification' }),
      tx({ id: 'usd', description: 'STEAM GAMES', amountMxnCents: 30_000, currency: 'USD', amountCents: 1_500, date: '2026-12-09', source: 'email' }),
      tx({ id: 'tiny', description: 'PAYPAL VERIFY', amountMxnCents: 1_000, date: '2026-12-09', source: 'notification' }),
      tx({ description: 'Tacos Don Pepe', amountMxnCents: 90_000, date: '2026-12-09', source: 'app' }), // lo anotaste tú
    ];
    const a = unusualCharges(txs, today);
    expect(a.map((x) => x.id).sort()).toEqual(['tiny:tiny', 'unknown:big', 'unknown:usd']);
  });
});

describe('por persona o cosa', () => {
  it('suma por etiqueta, este mes y en total', () => {
    const txs = [
      tx({ description: 'gasolina', amountMxnCents: 80_000, tags: ['coche'], categoryId: 'fuel', date: '2026-12-02' }),
      tx({ description: 'servicio', amountMxnCents: 250_000, tags: ['coche'], categoryId: 'car', date: '2026-11-15' }),
      tx({ description: 'croquetas', amountMxnCents: 60_000, tags: ['firulais'], categoryId: 'pets', date: '2026-12-03' }),
      tx({ description: 'sueldo', kind: 'income', amountMxnCents: 900_000, tags: ['coche'], date: '2026-12-01' }),
    ];
    const s = tagSummaries(txs, '2026-12-10');
    expect(s.map((x) => x.tag)).toEqual(['coche', 'firulais']);
    expect(s[0]).toMatchObject({ totalCents: 330_000, monthCents: 80_000, count: 2, topCategoryId: 'car' });
  });
});

describe('garantías', () => {
  it('calcula hasta cuándo dura y si ya se vence', () => {
    expect(warrantyEndDate('2026-01-31', 1)).toBe('2026-02-28');
    expect(warrantyEndDate('2026-12-10', 12)).toBe('2027-12-10');
    expect(warrantyStatus('2026-12-30', '2026-12-10')).toEqual({ daysLeft: 20, expired: false, soon: true });
    expect(warrantyStatus('2026-12-01', '2026-12-10').expired).toBe(true);
  });
});

describe('datos de ejemplo', () => {
  it.each(['2026-12-08', '2026-12-03', '2026-11-20', '2027-02-27', '2027-03-31', '2027-06-01'])(
    'muestran solo el aviso de Netflix (%s)',
    (today) => {
      const d = generateDemoData(today, `${today}T12:00:00.000Z`);
      const a = unusualCharges(d.transactions!, today);
      expect(a.map((x) => x.kind)).toEqual(['price_up']);
      expect(a[0]!.name).toBe('Netflix');
      expect(tagSummaries(d.transactions!, today).map((t) => t.tag)).toEqual(
        expect.arrayContaining(['coche', 'firulais']),
      );
    },
  );
});
