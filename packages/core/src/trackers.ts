import { normalizeText } from './ids';
import type { Tracker, TrackerColumn, TrackerMode, TrackerRow } from './schemas';

/**
 * "Mis hojas": listas hechas a la medida de cada quien, como en un Excel, pero con las
 * cuentas ya hechas. Cada hoja elige qué calcula; las columnas y los nombres son libres.
 */
export const TRACKER_MODE_INFO: Record<TrackerMode, { label: string; hint: string }> = {
  sum: { label: 'Sumar todo', hint: 'El total, y cuánto va por persona o por tipo.' },
  remaining: { label: 'Lo que falta por pagar', hint: 'Pones el total y cada pago le va restando.' },
  pending: { label: 'Pendiente y listo', hint: 'Marcas con palomita y ves cuánto falta.' },
  balance: { label: 'Entra menos sale', hint: 'Lo que sobra. Con dos montos compara dos escenarios.' },
  profit: { label: 'Costo contra venta', hint: 'Tu ganancia y lo que te falta por vender.' },
  compare: { label: 'Presupuesto contra pagado', hint: 'Cuánto planeaste, cuánto llevas y cuánto falta.' },
  shared: { label: 'Entre varios', hint: 'Divide parejo y dice quién le debe a quién.' },
  checks: { label: 'Contar palomitas', hint: 'Para hábitos, invitados o listas sin dinero.' },
};

type ColDef = Omit<TrackerColumn, 'id'> & { id?: string };
export interface TrackerTemplate {
  id: string;
  name: string;
  icon: string;
  hint: string;
  mode: TrackerMode;
  columns: ColDef[];
  /** Con qué renglones empieza (solo nombres, sin montos). */
  starters?: Array<Record<string, string>>;
  asksGoal?: string;
  asksPeople?: boolean;
}

const c = (id: string, name: string, type: TrackerColumn['type'], options?: string[]): ColDef => ({
  id,
  name,
  type,
  ...(options ? { options } : {}),
});

export const TRACKER_TEMPLATES: TrackerTemplate[] = [
  {
    id: 'payments',
    name: 'Pagos de algo grande',
    icon: 'i:card',
    hint: 'Un viaje, una tele o un préstamo que van pagando: cuánto falta y quién ha puesto.',
    mode: 'remaining',
    columns: [c('date', 'Fecha', 'date'), c('amount', 'Monto', 'money'), c('who', 'Quién', 'person'), c('note', 'Nota', 'text')],
    asksGoal: '¿Cuánto cuesta en total?',
    asksPeople: true,
  },
  {
    id: 'inout',
    name: 'Me deben y debo',
    icon: 'i:scale',
    hint: 'Lo que vas a recibir y lo que tienes que pagar, con palomita al cumplirse.',
    mode: 'pending',
    columns: [c('done', 'Listo', 'check'), c('what', 'Concepto', 'text'), c('flow', 'Entra o sale', 'flow'), c('amount', 'Monto', 'money'), c('date', 'Fecha', 'date')],
  },
  {
    id: 'scenarios',
    name: 'Dos escenarios',
    icon: 'i:sliders',
    hint: '¿Con renta o sin renta? Compara dos presupuestos lado a lado.',
    mode: 'balance',
    columns: [c('what', 'Concepto', 'text'), c('flow', 'Entra o sale', 'flow'), c('a', 'Con renta', 'money'), c('b', 'Sin renta', 'money')],
    starters: [
      { what: 'Sueldo', flow: 'in' },
      { what: 'Renta', flow: 'out' },
      { what: 'Despensa', flow: 'out' },
      { what: 'Gasolina', flow: 'out' },
    ],
  },
  {
    id: 'project',
    name: 'Remodelación o proyecto',
    icon: 'i:hammer',
    hint: 'Presupuesto por cuarto o por parte, contra lo que ya pagaste.',
    mode: 'compare',
    columns: [c('what', 'Concepto', 'text'), c('place', 'Dónde', 'choice', ['Sala', 'Cocina', 'Recámara', 'Baño']), c('plan', 'Presupuesto', 'money'), c('paid', 'Pagado', 'money')],
  },
  {
    id: 'house',
    name: 'Casa entre varios',
    icon: 'i:house',
    hint: 'Luz, gas, agua y despensa entre todos: quién pagó y quién le debe a quién.',
    mode: 'shared',
    columns: [c('what', 'Concepto', 'text'), c('amount', 'Monto', 'money'), c('who', 'Quién pagó', 'person'), c('date', 'Fecha', 'date')],
    asksPeople: true,
  },
  {
    id: 'lodging',
    name: 'Hospedajes y reservas',
    icon: 'i:bed',
    hint: 'Total, primer pago, segundo pago y lo que falta de cada reserva.',
    mode: 'compare',
    columns: [c('what', 'Ciudad o lugar', 'text'), c('total', 'Total', 'money'), c('p1', '1er pago', 'money'), c('p2', '2º pago', 'money'), c('with', 'Con qué', 'choice', ['Crédito', 'Débito', 'Efectivo']), c('due', 'Fecha del 2º pago', 'date')],
  },
  {
    id: 'shopping',
    name: 'Lista de compras con precio',
    icon: 'i:basket',
    hint: 'Qué falta comprar, en qué tienda y cuánto va a costar.',
    mode: 'pending',
    columns: [c('done', 'Comprado', 'check'), c('what', 'Qué', 'text'), c('store', 'Tienda', 'choice', ['Súper', 'En línea', 'Centro']), c('amount', 'Precio', 'money')],
  },
  {
    id: 'resale',
    name: 'Mi ventita',
    icon: 'i:store',
    hint: 'Costo, venta y ganancia de cada cosa que vendes.',
    mode: 'profit',
    columns: [c('what', 'Producto', 'text'), c('cost', 'Costo', 'money'), c('sale', 'Venta', 'money'), c('done', 'Entregado', 'check')],
  },
  {
    id: 'pool',
    name: 'Cooperación',
    icon: 'i:people',
    hint: 'Regalo, comida o fiesta: quién ya puso y cuánto falta.',
    mode: 'pending',
    columns: [c('done', 'Ya puso', 'check'), c('what', 'Quién', 'text'), c('amount', 'Le toca', 'money')],
  },
  {
    id: 'savings',
    name: 'Ahorro con retiros',
    icon: 'i:piggy',
    hint: 'Lo que metes, lo que sacas y lo que queda disponible.',
    mode: 'balance',
    columns: [c('date', 'Fecha', 'date'), c('what', 'Concepto', 'text'), c('flow', 'Entra o sale', 'flow'), c('amount', 'Monto', 'money')],
  },
  {
    id: 'guests',
    name: 'Invitados',
    icon: 'i:cake',
    hint: 'Boda, XV o fiesta: quién va y quién confirmó.',
    mode: 'checks',
    columns: [c('what', 'Nombre', 'text'), c('side', 'De parte de', 'choice', ['Mía', 'De mi pareja']), c('done', 'Confirmó', 'check')],
  },
  {
    id: 'habits',
    name: 'Hábitos de la semana',
    icon: 'i:check',
    hint: 'Inglés, ejercicio, no comprar de más: palomea cada día.',
    mode: 'checks',
    columns: [c('what', 'Hábito', 'text'), ...['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d, i) => c(`d${i + 1}`, d, 'check'))],
    starters: [{ what: 'Anotar mis gastos' }, { what: 'Día sin compras de más' }],
  },
  {
    id: 'blank',
    name: 'Hoja en blanco',
    icon: 'i:note',
    hint: 'Tú pones las columnas que quieras.',
    mode: 'sum',
    columns: [c('what', 'Concepto', 'text'), c('amount', 'Monto', 'money')],
  },
];

export function trackerFromTemplate(
  tpl: TrackerTemplate,
  opts: { id: string; now: string; name?: string; people?: string[]; goalCents?: number; rowId: () => string },
): Tracker {
  return {
    id: opts.id,
    name: (opts.name?.trim() || tpl.name).slice(0, 60),
    icon: tpl.icon,
    mode: tpl.mode,
    template: tpl.id,
    people: opts.people ?? [],
    ...(opts.goalCents ? { goalCents: opts.goalCents } : {}),
    columns: tpl.columns.map((x, i) => ({ ...x, id: x.id ?? `c${i}` })),
    rows: (tpl.starters ?? []).map((v) => ({ id: opts.rowId(), v: { ...v } })),
    pinned: false,
    archived: false,
    createdAt: opts.now,
    updatedAt: opts.now,
  };
}

// ——————————————————— Las cuentas de cada hoja ———————————————————

export interface TrackerLine {
  label: string;
  cents: number;
  tone?: 'good' | 'bad';
}
export interface TrackerGroup {
  title: string;
  items: Array<{ label: string; cents: number; hint?: string }>;
}
export interface TrackerSummary {
  /** El número grande de la hoja. */
  main: { label: string; cents?: number; text?: string; tone?: 'good' | 'bad' };
  lines: TrackerLine[];
  groups: TrackerGroup[];
  settle: Array<{ from: string; to: string; cents: number }>;
  /** 0 a 100 */
  progress?: number;
  /** Lo que queda después de cada renglón (saldo restante, ganancia…). */
  perRow: Record<string, number>;
}

const money = (r: TrackerRow, col?: TrackerColumn): number => {
  const v = col ? r.v[col.id] : 0;
  return typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : 0;
};
const textOf = (r: TrackerRow, col?: TrackerColumn): string => {
  const v = col ? r.v[col.id] : '';
  return typeof v === 'string' ? v.trim() : '';
};
const pct = (part: number, total: number) =>
  total > 0 ? Math.max(0, Math.min(100, Math.round((part / total) * 100))) : 0;

/** Parte `total` en `n` sin perder centavos. */
export function evenShares(total: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => base + (i < total - base * n ? 1 : 0));
}

/** Nombres de la hoja: los que elegiste y los que aparecen en los renglones. */
export function trackerPeople(t: Tracker): string[] {
  const col = t.columns.find((x) => x.type === 'person');
  const names = new Map<string, string>();
  for (const n of [...t.people, ...t.rows.map((r) => textOf(r, col))])
    if (n.trim() && !names.has(normalizeText(n))) names.set(normalizeText(n), n.trim());
  return [...names.values()];
}

/** Con los menos pagos posibles: quién le da cuánto a quién. */
export function settleUp(nets: Array<{ name: string; cents: number }>): TrackerSummary['settle'] {
  const owes = nets.filter((x) => x.cents < 0).map((x) => ({ ...x, cents: -x.cents })).sort((a, b) => b.cents - a.cents);
  const gets = nets.filter((x) => x.cents > 0).map((x) => ({ ...x })).sort((a, b) => b.cents - a.cents);
  const out: TrackerSummary['settle'] = [];
  let i = 0;
  let j = 0;
  while (i < owes.length && j < gets.length) {
    const cents = Math.min(owes[i]!.cents, gets[j]!.cents);
    if (cents > 0) out.push({ from: owes[i]!.name, to: gets[j]!.name, cents });
    owes[i]!.cents -= cents;
    gets[j]!.cents -= cents;
    if (owes[i]!.cents <= 0) i++;
    if (gets[j]!.cents <= 0) j++;
  }
  return out;
}

export function summarizeTracker(t: Tracker): TrackerSummary {
  const of = (type: TrackerColumn['type']) => t.columns.filter((x) => x.type === type);
  const amounts = of('money');
  const [first, second] = amounts;
  const flow = of('flow')[0];
  const checks = of('check');
  const person = of('person')[0];
  const choice = of('choice')[0];
  const total = (col?: TrackerColumn, rows = t.rows) => rows.reduce((s, r) => s + money(r, col), 0);
  const perRow: Record<string, number> = {};
  const out: TrackerSummary = { main: { label: 'Total', cents: 0 }, lines: [], groups: [], settle: [], perRow };

  const groupBy = (col: TrackerColumn | undefined, value: (r: TrackerRow) => number, title: string) => {
    if (!col) return;
    const sums = new Map<string, { label: string; cents: number }>();
    for (const r of t.rows) {
      const label = textOf(r, col) || 'Sin elegir';
      const cur = sums.get(normalizeText(label)) ?? { label, cents: 0 };
      cur.cents += value(r);
      sums.set(normalizeText(label), cur);
    }
    const items = [...sums.values()].filter((x) => x.cents !== 0).sort((a, b) => b.cents - a.cents);
    if (items.length > 1 || (items.length === 1 && items[0]!.label !== 'Sin elegir')) out.groups.push({ title, items });
  };

  switch (t.mode) {
    case 'remaining': {
      const paid = total(first);
      const goal = t.goalCents ?? 0;
      let left = goal;
      for (const r of t.rows) {
        left -= money(r, first);
        if (goal && money(r, first)) perRow[r.id] = left;
      }
      if (!goal) out.main = { label: 'Llevas pagado', cents: paid };
      else {
        out.main =
          paid >= goal ? { label: 'Ya quedó pagado', cents: paid, tone: 'good' } : { label: 'Falta por pagar', cents: goal - paid };
        out.lines = [
          { label: 'Total', cents: goal },
          { label: 'Pagado', cents: paid },
          ...(paid > goal ? [{ label: 'De más', cents: paid - goal }] : []),
        ];
        out.progress = pct(paid, goal);
      }
      const names = trackerPeople(t);
      if (names.length) {
        const shares = evenShares(goal, names.length);
        out.groups.push({
          title: goal ? 'Lo que le falta a cada quien' : 'Quién ha puesto',
          items: names.map((n, i) => {
            const put = total(first, t.rows.filter((r) => normalizeText(textOf(r, person)) === normalizeText(n)));
            return goal
              ? { label: n, cents: Math.max(0, shares[i]! - put), hint: `ha puesto ${pesos(put)} de ${pesos(shares[i]!)}` }
              : { label: n, cents: put };
          }),
        });
      }
      return out;
    }
    case 'pending': {
      const done = checks[0];
      const isDone = (r: TrackerRow) => !!done && r.v[done.id] === true;
      const open = t.rows.filter((r) => !isDone(r));
      if (flow) {
        const side = (rows: TrackerRow[], way: 'in' | 'out') => total(first, rows.filter((r) => (r.v[flow.id] === 'in') === (way === 'in')));
        const get = side(open, 'in');
        const pay = side(open, 'out');
        out.main = { label: get >= pay ? 'A tu favor' : 'En tu contra', cents: Math.abs(get - pay), tone: get >= pay ? 'good' : 'bad' };
        out.lines = [
          { label: 'Por recibir', cents: get, tone: 'good' },
          { label: 'Por pagar', cents: pay, tone: 'bad' },
        ];
      } else {
        const missing = total(first, open);
        const all = total(first);
        out.main = { label: missing ? 'Falta' : 'Todo listo', cents: missing || all, ...(missing ? {} : { tone: 'good' as const }) };
        out.lines = [
          { label: 'Listo', cents: all - missing },
          { label: 'Total', cents: all },
        ];
        out.progress = pct(all - missing, all);
        groupBy(choice ?? person, (r) => (isDone(r) ? 0 : money(r, first)), 'Lo que falta');
      }
      return out;
    }
    case 'balance': {
      const cols = amounts.map((col) => {
        const inn = total(col, t.rows.filter((r) => !!flow && r.v[flow.id] === 'in'));
        return { col, inn, outt: total(col) - inn };
      });
      const net = (x: (typeof cols)[number]) => x.inn - x.outt;
      const a = cols[0];
      if (!a) return out;
      if (cols.length === 1) {
        out.main = { label: net(a) >= 0 ? 'Queda' : 'Te falta', cents: Math.abs(net(a)), tone: net(a) >= 0 ? 'good' : 'bad' };
        out.lines = [
          { label: 'Entra', cents: a.inn, tone: 'good' },
          { label: 'Sale', cents: a.outt },
        ];
        let run = 0;
        for (const r of t.rows) {
          run += (flow && r.v[flow.id] === 'in' ? 1 : -1) * money(r, a.col);
          if (money(r, a.col)) perRow[r.id] = run;
        }
        return out;
      }
      const best = [...cols].sort((x, y) => net(y) - net(x))[0]!;
      const worst = [...cols].sort((x, y) => net(x) - net(y))[0]!;
      out.main =
        net(best) === net(worst)
          ? { label: 'Quedan igual', cents: net(a) }
          : { label: `Te conviene más “${best.col.name}” por`, cents: net(best) - net(worst), tone: 'good' };
      out.groups = cols.map((x) => ({
        title: x.col.name,
        items: [
          { label: 'Entra', cents: x.inn },
          { label: 'Sale', cents: x.outt },
          { label: net(x) >= 0 ? 'Sobra' : 'Falta', cents: net(x) },
        ],
      }));
      return out;
    }
    case 'profit': {
      const sold = t.rows.filter((r) => money(r, second) > 0);
      const stock = t.rows.filter((r) => !money(r, second) && money(r, first) > 0);
      for (const r of sold) perRow[r.id] = money(r, second) - money(r, first);
      const cost = total(first);
      const sale = total(second);
      out.main = { label: sale >= cost ? 'Vas ganando' : 'Te falta recuperar', cents: Math.abs(sale - cost), tone: sale >= cost ? 'good' : 'bad' };
      out.lines = [
        { label: 'Invertido', cents: cost },
        { label: 'Vendido', cents: sale },
        { label: 'Ganancia de lo vendido', cents: sale - total(first, sold), tone: sale >= total(first, sold) ? 'good' : 'bad' },
        ...(stock.length ? [{ label: `Por vender (${stock.length})`, cents: total(first, stock) }] : []),
      ];
      return out;
    }
    case 'compare': {
      const paidOf = (r: TrackerRow) => amounts.slice(1).reduce((s, col) => s + money(r, col), 0);
      const plan = total(first);
      const paid = t.rows.reduce((s, r) => s + paidOf(r), 0);
      for (const r of t.rows) if (money(r, first) || paidOf(r)) perRow[r.id] = money(r, first) - paidOf(r);
      out.main = plan >= paid ? { label: 'Falta', cents: plan - paid } : { label: 'Te pasaste', cents: paid - plan, tone: 'bad' };
      out.lines = [
        { label: first?.name ?? 'Presupuesto', cents: plan },
        { label: 'Pagado', cents: paid },
      ];
      out.progress = pct(paid, plan);
      groupBy(choice, (r) => money(r, first) - paidOf(r), 'Lo que falta');
      return out;
    }
    case 'shared': {
      const names = trackerPeople(t);
      const all = total(first);
      const paidRows = t.rows.filter((r) => textOf(r, person));
      const paid = total(first, paidRows);
      out.main = { label: names.length ? `Le toca a cada quien (${names.length})` : 'Total', cents: names.length ? Math.round(all / names.length) : all };
      out.lines = [
        { label: 'Total', cents: all },
        ...(all > paid ? [{ label: 'Nadie lo ha pagado', cents: all - paid }] : []),
      ];
      if (names.length) {
        const shares = evenShares(paid, names.length);
        const nets = names.map((name, i) => {
          const put = total(first, paidRows.filter((r) => normalizeText(textOf(r, person)) === normalizeText(name)));
          return { name, put, cents: put - shares[i]! };
        });
        out.groups.push({ title: 'Quién ha pagado', items: nets.map((x) => ({ label: x.name, cents: x.put })) });
        out.settle = settleUp(nets);
      }
      return out;
    }
    case 'checks': {
      const filled = t.rows.filter((r) => t.columns.some((x) => x.type !== 'check' && r.v[x.id]));
      const marked = filled.reduce((s, r) => s + checks.filter((x) => r.v[x.id] === true).length, 0);
      const all = filled.length * checks.length;
      out.main = { label: checks.length === 1 ? checks[0]!.name : 'Palomitas', text: `${marked} de ${all}` };
      out.progress = pct(marked, all);
      return out;
    }
    default: {
      out.main = first ? { label: 'Total', cents: total(first) } : { label: 'Renglones', text: String(t.rows.length) };
      if (amounts.length > 1) out.lines = amounts.map((x) => ({ label: x.name, cents: total(x) }));
      groupBy(person, (r) => money(r, first), 'Por persona');
      groupBy(choice, (r) => money(r, first), `Por ${choice?.name.toLowerCase() ?? 'tipo'}`);
      return out;
    }
  }
}

const pesos = (cents: number) =>
  new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

/** La hoja como tabla, para bajarla a Excel. */
export function trackerToTable(t: Tracker): Array<Array<string | number>> {
  return [
    t.columns.map((x) => x.name),
    ...t.rows.map((r) =>
      t.columns.map((x) => {
        const v = r.v[x.id];
        if (x.type === 'money') return typeof v === 'number' ? v / 100 : '';
        if (x.type === 'check') return v === true ? 'Sí' : '';
        if (x.type === 'flow') return v === 'in' ? 'Entra' : 'Sale';
        return typeof v === 'string' || typeof v === 'number' ? v : '';
      }),
    ),
  ];
}

// ——————————————————— Traer tablas de tu Excel ———————————————————

/** Columnas que nunca se traen: contraseñas, NIP, datos fiscales o números de tarjeta. */
const SECRET = /contrasen|password|passw|\bclave|\bnip\b|\bpin\b|\bcvv|\bcvc|clabe|\bcurp\b|\brfc\b|\bnss\b|usuario|\buser|token|numero de (tarjeta|cuenta)|no\.? de (tarjeta|cuenta)/;
export const isSecretColumn = (name: string) => SECRET.test(normalizeText(name));
/** Algo que parece número de tarjeta o CLABE. */
const LONG_NUMBER = /\d(?:[ -]?\d){12,18}/;

export interface FoundTable {
  id: string;
  sheet: string;
  title: string;
  columns: TrackerColumn[];
  rows: Array<Record<string, string | number | boolean>>;
  mode: TrackerMode;
  /** Columnas que se quitaron por seguridad. */
  dropped: string[];
}

export const MAX_TRACKER_ROWS = 400;
export const MAX_TRACKER_COLUMNS = 14;

const blank = (x: unknown) => x === null || x === undefined || (typeof x === 'string' && !x.trim());
const isLabel = (x: unknown): x is string => typeof x === 'string' && !!x.trim() && x.trim().length <= 40 && !/^[-$]?\d[\d.,]*$/.test(x.trim());

/** Vacía todo lo que está debajo de un título como "Contraseña", aunque haya huecos en medio. */
function withoutSecrets(rows: unknown[][]): unknown[][] {
  const secret = new Set<number>();
  return rows.map((row) => {
    const clean = row.map((x, i) => (secret.has(i) ? null : x));
    clean.forEach((x, i) => {
      if (isLabel(x) && isSecretColumn(x)) secret.add(i);
    });
    return clean;
  });
}

/** Encuentra tablas con títulos en cualquier parte de cada hoja del Excel. */
export function findTables(sheets: Array<{ name: string; rows: unknown[][] }>): FoundTable[] {
  const out: FoundTable[] = [];
  for (const { name, rows: raw } of sheets) {
    const rows = withoutSecrets(raw);
    const used = new Set<string>();
    rows.forEach((row, r) => {
      for (let start = 0; start < row.length; start++) {
        let end = start;
        while (end < row.length && isLabel(row[end]) && !used.has(`${r}:${end}`)) end++;
        if (end - start < 2) {
          start = end > start ? end - 1 : start;
          continue;
        }
        const table = readTable(name, rows, r, start, end, used, out.length);
        if (table) out.push(table);
        start = end;
      }
    });
  }
  return out;
}

function readTable(sheet: string, rows: unknown[][], r: number, start: number, end: number, used: Set<string>, n: number): FoundTable | null {
  const body: unknown[][] = [];
  let gap = 0;
  let last = r;
  for (let i = r + 1; i < rows.length && gap < 2 && body.length < MAX_TRACKER_ROWS; i++) {
    const cells = Array.from({ length: end - start }, (_, k) => rows[i]?.[start + k]);
    if (cells.every(blank)) gap++;
    else {
      gap = 0;
      body.push(cells);
      last = i;
    }
  }
  // Un título sirve si abajo hay números, fechas o palomitas; si no, son solo palabras sueltas.
  if (!body.some((x) => x.some((v) => typeof v === 'number' || v instanceof Date || typeof v === 'boolean'))) return null;
  for (let i = r; i <= last; i++) for (let k = start; k < end; k++) used.add(`${i}:${k}`);

  const dropped: string[] = [];
  const columns: TrackerColumn[] = [];
  const source: number[] = [];
  for (let k = 0; k < end - start && columns.length < MAX_TRACKER_COLUMNS; k++) {
    const label = String(rows[r]![start + k]).trim();
    if (isSecretColumn(label)) {
      dropped.push(label);
      continue;
    }
    const col = columnFrom(`c${k}`, label, body.map((x) => x[k]));
    if (!col) continue;
    columns.push(col);
    source.push(k);
  }
  if (!columns.length) return null;
  const data = body
    .map((x) => {
      const v: Record<string, string | number | boolean> = {};
      columns.forEach((col, i) => {
        const value = cellFor(col, x[source[i]!]);
        if (value !== null) v[col.id] = value;
      });
      return v;
    })
    .filter((v) => Object.keys(v).length > 0);
  if (!data.length) return null;
  const above = [rows[r - 1], rows[r - 2]].map((x) => x?.slice(start, end).find(isLabel)).find(Boolean) as string | undefined;
  return { id: `t${n}`, sheet, title: (above ?? sheet).trim().slice(0, 60), columns, rows: data, mode: guessMode(columns), dropped };
}

function columnFrom(id: string, name: string, values: unknown[]): TrackerColumn | null {
  const real = values.filter((v) => !blank(v));
  if (!real.length) return null;
  const most = (test: (v: unknown) => boolean) => real.filter(test).length > real.length / 2;
  const head = normalizeText(name);
  if (most((v) => typeof v === 'boolean')) return { id, name, type: 'check' };
  if (most((v) => v instanceof Date)) return { id, name, type: 'date' };
  if (most((v) => typeof v === 'number')) {
    // Cantidades que no son dinero se quedan como texto.
    const plain = /^(#|no\.?|num|numero|cantidad|piezas|edad|meses|anos?|dias?|%)$/.test(head) || head.includes('%');
    return { id, name, type: plain ? 'text' : 'money' };
  }
  const words = real.map((v) => normalizeText(String(v)));
  const distinct = new Set(words);
  if (words.filter((w) => /^(ingreso|egreso|entrada|salida)s?$/.test(w)).length > words.length / 2) return { id, name, type: 'flow' };
  if (/^(quien|persona|quien pago)$/.test(head)) return { id, name, type: 'person' };
  if (distinct.size >= 2 && distinct.size <= 8 && words.length >= distinct.size * 2) {
    const options = [...new Map(real.map((v) => [normalizeText(String(v)), String(v).trim().slice(0, 40)])).values()];
    return { id, name, type: 'choice', options };
  }
  return { id, name, type: 'text' };
}

function cellFor(col: TrackerColumn, v: unknown): string | number | boolean | null {
  if (blank(v)) return null;
  switch (col.type) {
    case 'money':
      return typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 1e9 ? Math.round(v * 100) : null;
    case 'check':
      return v === true ? true : null;
    case 'date':
      return v instanceof Date && !Number.isNaN(v.getTime()) ? v.toISOString().slice(0, 10) : null;
    case 'flow':
      return /^(ingreso|entrada)/.test(normalizeText(String(v))) ? 'in' : 'out';
    default: {
      const s = v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'number' ? String(Math.round(v * 100) / 100) : String(v).trim();
      return LONG_NUMBER.test(s) ? null : s.slice(0, 200);
    }
  }
}

function guessMode(columns: TrackerColumn[]): TrackerMode {
  const has = (type: TrackerColumn['type']) => columns.some((x) => x.type === type);
  const names = columns.filter((x) => x.type === 'money').map((x) => normalizeText(x.name));
  if (names.length >= 2 && /^costo/.test(names[0]!) && /^venta/.test(names[1]!)) return 'profit';
  if (has('flow') && names.length) return 'balance';
  if (has('check')) return names.length ? 'pending' : 'checks';
  return 'sum';
}
