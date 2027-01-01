import { describe, expect, it } from 'vitest';
import { parseBackup } from './backup';
import { featureOn } from './features';
import { growth, growthScenarios, investmentMonth, investmentTotals, withMonthValue } from './growth';
import { homeSections } from './home';
import { SettingsSchema, TrackerSchema, type Investment, type Tracker } from './schemas';
import { APP_STYLES, applyStyle, levelPatch, isMetric, NAV_CHOICES } from './style';
import { evenShares, findTables, isSecretColumn, settleUp, summarizeTracker, TRACKER_TEMPLATES, trackerFromTemplate, trackerToTable } from './trackers';

let n = 0;
const make = (tpl: string, rows: Array<Record<string, string | number | boolean>>, extra: Partial<Tracker> = {}): Tracker => ({
  ...trackerFromTemplate(TRACKER_TEMPLATES.find((t) => t.id === tpl)!, { id: 'h', now: '2026-01-01T00:00:00Z', rowId: () => `r${n++}` }),
  rows: rows.map((v, i) => ({ id: `r${i}`, v })),
  ...extra,
});

describe('mis hojas', () => {
  it('todas las plantillas son válidas', () => {
    for (const t of TRACKER_TEMPLATES) {
      const doc = trackerFromTemplate(t, { id: 'x', now: 'x', rowId: () => `r${n++}` });
      expect(TrackerSchema.safeParse(doc).success).toBe(true);
      summarizeTracker(doc);
    }
  });
  it('pagos: saldo restante y lo que le falta a cada quien', () => {
    const s = summarizeTracker(make('payments', [{ amount: 30000, who: 'Ana' }, { amount: 20000, who: 'beto' }, { amount: 10000, who: 'ana ' }], { goalCents: 100001, people: ['Ana', 'Beto'] }));
    expect(s.main).toMatchObject({ label: 'Falta por pagar', cents: 40001 });
    expect(s.perRow).toEqual({ r0: 70001, r1: 50001, r2: 40001 });
    expect(s.groups[0]!.items.map((x) => x.cents)).toEqual([10001, 30000]);
    expect(s.progress).toBe(60);
  });
  it('me deben y debo', () => {
    const s = summarizeTracker(make('inout', [{ flow: 'in', amount: 500 }, { flow: 'out', amount: 800 }, { flow: 'out', amount: 900, done: true }]));
    expect(s.main).toMatchObject({ label: 'En tu contra', cents: 300 });
  });
  it('escenarios: cuál conviene y por cuánto', () => {
    const s = summarizeTracker(make('scenarios', [{ flow: 'in', a: 1000, b: 1000 }, { flow: 'out', a: 700, b: 200 }]));
    expect(s.main).toMatchObject({ label: 'Te conviene más “Sin renta” por', cents: 500 });
    expect(s.groups.map((g) => g.items[2]!.cents)).toEqual([300, 800]);
  });
  it('hospedajes: suma los pagos', () => {
    const s = summarizeTracker(make('lodging', [{ total: 1000, p1: 400, p2: 600 }, { total: 500, p1: 200 }]));
    expect(s.main).toMatchObject({ label: 'Falta', cents: 300 });
    expect(s.perRow).toEqual({ r0: 0, r1: 300 });
  });
  it('entre varios: quién le debe a quién, sin perder centavos', () => {
    const s = summarizeTracker(make('house', [{ amount: 1000, who: 'Ana' }, { amount: 200, who: 'Beto' }, { amount: 300 }], { people: ['Ana', 'Beto', 'Caro'] }));
    expect(s.lines).toContainEqual({ label: 'Nadie lo ha pagado', cents: 300 });
    expect(s.settle).toEqual([{ from: 'Caro', to: 'Ana', cents: 400 }, { from: 'Beto', to: 'Ana', cents: 200 }]);
    expect(evenShares(100, 3)).toEqual([34, 33, 33]);
    expect(settleUp([])).toEqual([]);
  });
  it('ventita, palomitas, ahorro y compras', () => {
    const p = summarizeTracker(make('resale', [{ cost: 100, sale: 250 }, { cost: 80 }]));
    expect(p.main).toMatchObject({ label: 'Vas ganando', cents: 70 });
    expect(p.lines.find((l) => l.label === 'Ganancia de lo vendido')!.cents).toBe(150);
    const h = summarizeTracker(make('habits', [{ what: 'Inglés', d1: true, d2: true }, {}]));
    expect(h.main.text).toBe('2 de 7');
    const b = summarizeTracker(make('savings', [{ flow: 'in', amount: 900 }, { flow: 'out', amount: 200 }]));
    expect(b.main).toMatchObject({ label: 'Queda', cents: 700 });
    expect(b.perRow).toEqual({ r0: 900, r1: 700 });
    const l = summarizeTracker(make('shopping', [{ amount: 100, done: true }, { amount: 300, store: 'Súper' }]));
    expect(l.main).toMatchObject({ label: 'Falta', cents: 300 });
    expect(l.progress).toBe(25);
  });
  it('se exporta y entra en el respaldo', () => {
    const t = make('inout', [{ done: true, what: 'Vales', flow: 'in', amount: 12345 }]);
    expect(trackerToTable(t)[1]).toEqual(['Sí', 'Vales', 'Entra', 123.45, '']);
    const r = parseBackup({ app: 'Fina', trackers: [t] });
    expect(r.ok && r.backup.data.trackers).toEqual([t]);
  });
});

describe('traer tablas de un Excel', () => {
  it('encuentra tablas lado a lado y nunca trae contraseñas ni números de tarjeta', () => {
    const d = new Date('2026-03-01T00:00:00Z');
    const found = findTables([
      {
        name: 'Control',
        rows: [
          ['Mis cuentas', null, null, null, null, null],
          ['Banco', 'Monto', 'Contraseña', null, 'Fecha', 'Quién', 'Abono'],
          ['Uno', 100.5, 'secreto1', null, d, 'Ana', 50],
          ['4111 1111 1111 1111', 20, 'secreto2', null, d, 'Beto', 25],
        ],
      },
    ]);
    expect(found).toHaveLength(2);
    expect(found[0]).toMatchObject({ title: 'Mis cuentas', dropped: ['Contraseña'] });
    expect(found[0]!.rows).toEqual([{ c0: 'Uno', c1: 10050 }, { c1: 2000 }]);
    expect(JSON.stringify(found)).not.toMatch(/secreto|4111/);
    expect(found[1]!.columns.map((x) => x.type)).toEqual(['date', 'person', 'money']);
    expect(found[1]!.rows[0]).toEqual({ c0: '2026-03-01', c1: 'Ana', c2: 5000 });
  });
  it('una contraseña más abajo, después de huecos, tampoco pasa', () => {
    const found = findTables([
      { name: 'x', rows: [['Banco', 'Clave'], [], [], [], ['Otro', 'secreto9', 'Saldo'], ['A', 'secreto8', 5], ['Uno', 'secreto7'], ['Tarjeta', 'Saldo'], ['Dos', 9]] },
    ]);
    expect(JSON.stringify(found)).not.toContain('secreto');
  });
  it('reconoce el tipo de cuenta y las columnas secretas', () => {
    const t = findTables([{ name: 'x', rows: [['Tipo', 'Monto'], ['Ingreso', 10], ['Egreso', 4]] }])[0]!;
    expect(t.mode).toBe('balance');
    expect(t.rows).toEqual([{ c0: 'in', c1: 1000 }, { c0: 'out', c1: 400 }]);
    for (const s of ['Contraseña', 'NIP', 'Clave', 'CVV', 'Usuario', 'CLABE']) expect(isSecretColumn(s)).toBe(true);
    for (const s of ['Pintura', 'Opinión', 'Monto', 'Cuenta']) expect(isSecretColumn(s)).toBe(false);
  });
});

describe('inversiones mes a mes', () => {
  const inv: Investment = { id: 'i', name: 'X', type: 'fund', contributions: [{ date: '2026-02-10', amountCents: 50000 }], currentValueCents: 0, updatedAt: 'x', createdAt: 'x', archived: false, history: [{ month: '2026-01', valueCents: 100000 }] };
  it('lo que metiste no cuenta como ganancia', () => {
    const feb = withMonthValue(inv, '2026-02', 151500, '2026-02-28');
    expect(feb.currentValueCents).toBe(151500);
    expect(investmentMonth(feb, '2026-02')).toMatchObject({ addedCents: 50000, yieldCents: 1500, monthlyPct: 1, annualPct: 12 });
    expect(investmentMonth(feb, '2026-03')).toMatchObject({ valueCents: null, previousCents: 151500, yieldCents: null });
    // Corregir un mes viejo no cambia lo que vale hoy.
    expect(withMonthValue(feb, '2026-01', 90000, '2026-02-28').currentValueCents).toBe(151500);
    expect(investmentTotals([feb, inv], '2026-02')).toEqual([{ month: '2026-01', valueCents: 200000 }, { month: '2026-02', valueCents: 251500 }]);
  });
  it('si te saltaste meses, el rendimiento se reparte', () => {
    const v = withMonthValue({ ...inv, contributions: [] }, '2026-03', 102000, '2026-03-31');
    expect(investmentMonth(v, '2026-03')).toMatchObject({ yieldCents: 2000, monthlyPct: 1, previousMonth: '2026-01' });
  });
  it('simple contra compuesto y cuatro caminos', () => {
    const base = { initialCents: 1000000, monthlyCents: 0, annualRate: 0.12, yearlyRaise: 0, years: 1 };
    expect(growth({ ...base, compound: false }).gainCents).toBe(120000);
    expect(growth({ ...base, compound: true }).gainCents).toBe(126825);
    const s = growthScenarios({ ...base, monthlyCents: 100000, yearlyRaise: 0.1, years: 3, compound: true }).map((x) => x.result.valueCents);
    expect(s[0]).toBeLessThan(s[1]!);
    expect(s[2]).toBeLessThan(s[3]!);
  });
});

describe('a tu modo', () => {
  it('cada estilo deja ajustes válidos, con pantallas prendidas', () => {
    for (const st of APP_STYLES) {
      const patch = applyStyle(st.id, { featureOverrides: {} }, (f) => featureOn('basic', f));
      const s = SettingsSchema.parse({ ...SettingsSchema.parse({}), ...patch });
      for (const to of s.nav) {
        const item = NAV_CHOICES.find((x) => x.to === to)!;
        expect(item).toBeTruthy();
        if (item.feature) expect(featureOn('basic', item.feature, s.featureOverrides)).toBe(true);
      }
      expect(s.metrics.every(isMetric)).toBe(true);
      const list = homeSections(s.home);
      expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
      expect(list.find((x) => x.id === 'capture')!.hidden).toBe(false);
    }
  });
  it('"Diferente" pone y quita lo suyo, y respeta tus nombres', () => {
    const base = SettingsSchema.parse({ labels: { '/bancos': 'Mis cuentas', '/hojas': 'Libreta' } });
    const into = levelPatch('different', base);
    expect(into.level).toBe('expert');
    const inside = SettingsSchema.parse({ ...base, ...into.settings });
    expect(inside.labels).toMatchObject({ '/bancos': 'Mis cuentas', '/hojas': 'Libreta', '/tarjetas/quien-debe': 'Pagos TDC' });
    const out = levelPatch('basic', inside);
    expect(out.level).toBe('basic');
    expect(SettingsSchema.parse({ ...inside, ...out.settings })).toMatchObject({ labels: base.labels, nav: [], cardParts: [], style: 'original', featureOverrides: {} });
    expect(levelPatch('basic', base).settings).toBeNull();
  });
  it('los ajustes viejos siguen sirviendo', () => {
    expect(SettingsSchema.parse({ home: { order: ['recent'], hidden: [] } })).toMatchObject({ nav: [], shortcuts: [], metrics: [], labels: {}, density: 'cozy' });
  });
});
