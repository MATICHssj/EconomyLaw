import { addDays, addMonths, addMonthsKey, daysInMonth, makeISODate, monthKey, splitISO, type ISODate } from './dates';
import { assignToPot } from './cardpots';
import { financingStatus } from './financing';
import { FinancingPlanSchema } from './schemas';
import { TRACKER_TEMPLATES, trackerFromTemplate } from './trackers';
import type {
  Account,
  Budget,
  CardPot,
  CollectionMap,
  Debt,
  Goal,
  InstallmentPlan,
  Investment,
  Loan,
  PaySplit,
  PaySplitItem,
  PaySplitLine,
  Payslip,
  Recurring,
  Split,
  Tanda,
  Tracker,
  Transaction,
  Trip,
  Wish,
} from './schemas';

/** Todos los documentos de ejemplo empiezan con este prefijo: así se borran con un toque. */
export const DEMO_PREFIX = 'demo_';

/** ¿Es un documento de ejemplo? (Los presupuestos usan el id del mes y se marcan con demo: true.) */
export function isDemoDoc(doc: { id: string; demo?: boolean }): boolean {
  return doc.id.startsWith(DEMO_PREFIX) || doc.demo === true;
}

/** Reparto de ejemplo: ahorro, lo de mamá, gastos de la quincena, gasolina y viajes. */
export const DEMO_PAY_SPLIT_PLAN: [PaySplitItem, PaySplitItem, PaySplitItem, PaySplitItem, PaySplitItem] = [
  { id: 'demo_ahorro', name: 'Ahorro', kind: 'save', mode: 'fixed', amountCents: 150000, pct: 0, categoryId: null, accountId: `${DEMO_PREFIX}savings`, goalId: null },
  { id: 'demo_mama', name: 'Para mi mamá', kind: 'give', mode: 'fixed', amountCents: 150000, pct: 0, categoryId: 'family_support', accountId: null, goalId: null },
  { id: 'demo_gastos', name: 'Gastos de la quincena', kind: 'spend', mode: 'rest', amountCents: 0, pct: 0, categoryId: null, accountId: null, goalId: null },
  { id: 'demo_gasolina', name: 'Gasolina', kind: 'spend', mode: 'fixed', amountCents: 280000, pct: 0, categoryId: 'gas', accountId: null, goalId: null },
  { id: 'demo_viajes', name: 'Viajes', kind: 'save', mode: 'fixed', amountCents: 50000, pct: 0, categoryId: null, accountId: null, goalId: `${DEMO_PREFIX}goal_oaxaca` },
];

/** Generador pseudoaleatorio con semilla (mismos datos siempre). */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type DemoData = { [K in keyof CollectionMap]?: CollectionMap[K][] };

/** 3 meses ficticios de una persona que cobra por quincena en CDMX. */
export function generateDemoData(today: ISODate, now = new Date().toISOString()): DemoData {
  const rand = rng(20251115);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;
  const between = (min: number, max: number) => Math.round((min + rand() * (max - min)) / 5) * 5;
  let counter = 0;
  const id = (p: string) => `${DEMO_PREFIX}${p}_${(counter++).toString(36)}`;

  const acc = (a: Omit<Account, 'archived' | 'aliases' | 'currency' | 'createdAt'> & Partial<Account>): Account => ({
    archived: false,
    aliases: [],
    currency: 'MXN',
    createdAt: now,
    ...a,
  });
  const accounts: Account[] = [
    acc({ id: `${DEMO_PREFIX}cash`, name: 'Efectivo', type: 'cash', institution: 'cash', openingBalanceCents: 120000, color: '#16a34a', icon: '💵' }),
    acc({ id: `${DEMO_PREFIX}bbva`, name: 'BBVA Débito', type: 'debit', institution: 'bbva', openingBalanceCents: 850000, color: '#072146', icon: '💳', aliases: ['bbva'], card: { brand: 'visa', last4: '1234', expiry: '2029-08', nfc: false } }),
    acc({
      id: `${DEMO_PREFIX}nu`,
      name: 'Nu Crédito',
      type: 'credit',
      institution: 'nu',
      openingBalanceCents: 0,
      color: '#820ad1',
      icon: '💜',
      aliases: ['nu'],
      credit: { limitCents: 3500000, cutoffDay: 5, dueDay: 25, annualRate: 0.6, minPaymentRate: 0.05 },
      // Vence pronto: para mostrar el aviso de tarjeta por vencer.
      card: { brand: 'mastercard', last4: '4821', expiry: addDays(today, 15).slice(0, 7), nfc: false },
    }),
    acc({ id: `${DEMO_PREFIX}mp`, name: 'Mercado Pago', type: 'wallet', institution: 'mercadopago', openingBalanceCents: 400000, color: '#00b1ea', icon: '📱', aliases: ['mp', 'mercado pago'] }),
    acc({ id: `${DEMO_PREFIX}savings`, name: 'Ahorro Nu (cajitas)', type: 'savings', institution: 'nu', openingBalanceCents: 1800000, color: '#059669', icon: '🐷', yieldRate: 0.11 }),
  ];

  const txs: Transaction[] = [];
  const tx = (t: Partial<Transaction> & Pick<Transaction, 'kind' | 'amountCents' | 'date' | 'description'>): Transaction => {
    const full: Transaction = {
      id: id('tx'),
      currency: 'MXN',
      amountMxnCents: t.amountCents,
      accountId: `${DEMO_PREFIX}bbva`,
      categoryId: null,
      tags: [],
      createdAt: `${t.date}T${String(9 + Math.floor(rand() * 12)).padStart(2, '0')}:${String(Math.floor(rand() * 60)).padStart(2, '0')}:00.000Z`,
      updatedAt: now,
      source: 'demo',
      status: 'cleared',
      reconciled: false,
      attachments: [],
      ...t,
    };
    txs.push(full);
    return full;
  };

  const start = addMonths(makeISODate(splitISO(today).year, splitISO(today).month, 1), -2);
  const quincena = 1450000;
  // Netflix subió de precio en su último cobro (para mostrar "Cobros raros").
  const netflixUp = splitISO(today).day >= 8 ? monthKey(today) : addMonthsKey(monthKey(today), -1);

  const quincenas: Transaction[] = [];
  const savingsMoves: Transaction[] = [];
  for (let d = start; d <= today; d = addDays(d, 1)) {
    const { year, month, day } = splitISO(d);
    const last = daysInMonth(year, month);
    if (day === 15 || day === last) {
      quincenas.push(tx({ kind: 'income', amountCents: quincena, date: d, description: 'Quincena', categoryId: 'salary', merchant: 'Nómina' }));
      savingsMoves.push(tx({ kind: 'transfer', amountCents: 150000, date: d, description: 'Ahorro de quincena', accountId: `${DEMO_PREFIX}bbva`, toAccountId: `${DEMO_PREFIX}savings` }));
      tx({ kind: 'transfer', amountCents: 200000, date: d, description: 'Retiro cajero', accountId: `${DEMO_PREFIX}bbva`, toAccountId: `${DEMO_PREFIX}cash` });
    }
    if (day === 1) tx({ kind: 'expense', amountCents: 750000, date: d, description: 'Renta', categoryId: 'housing', recurringId: `${DEMO_PREFIX}rec_rent` });
    if (day === 3) tx({ kind: 'expense', amountCents: 58900, date: d, description: 'Internet', merchant: 'Totalplay', categoryId: 'utilities', recurringId: `${DEMO_PREFIX}rec_net` });
    if (day === 8) tx({ kind: 'expense', amountCents: monthKey(d) === netflixUp ? 32900 : 29900, date: d, description: 'Netflix', merchant: 'Netflix', categoryId: 'subscriptions', accountId: `${DEMO_PREFIX}nu` });
    if (day === 12) tx({ kind: 'expense', amountCents: 12900, date: d, description: 'Spotify', merchant: 'Spotify', categoryId: 'subscriptions', accountId: `${DEMO_PREFIX}nu` });
    if (day === 20) tx({ kind: 'expense', amountCents: 29900, date: d, description: 'Plan Telcel', merchant: 'Telcel', categoryId: 'utilities', accountId: `${DEMO_PREFIX}bbva` });
    if (day === 18 && month % 2 === 0) tx({ kind: 'expense', amountCents: between(42000, 61000), date: d, description: 'Luz CFE', merchant: 'CFE', categoryId: 'utilities' });
    if (day === 26) {
      // Pago de la tarjeta Nu
      tx({ kind: 'debt_payment', amountCents: between(250000, 380000), date: d, description: 'Pago tarjeta Nu', accountId: `${DEMO_PREFIX}bbva`, toAccountId: `${DEMO_PREFIX}nu` });
    }
    const wd = new Date(`${d}T12:00:00Z`).getUTCDay();
    if (wd === 6) tx({ kind: 'expense', amountCents: between(85000, 145000), date: d, description: 'Súper de la semana', merchant: pick(['Walmart', 'Soriana', 'Chedraui', 'La Comer']), categoryId: 'groceries', accountId: `${DEMO_PREFIX}nu` });
    if (wd === 2 || wd === 5) tx({ kind: 'expense', amountCents: between(60000, 75000), date: d, description: 'Gasolina', merchant: 'Pemex', categoryId: 'gas', accountId: `${DEMO_PREFIX}nu`, tags: ['coche'] });
    if (rand() < 0.55) tx({ kind: 'expense', amountCents: between(3500, 6500), date: d, description: pick(['Café', 'Americano', 'Latte']), merchant: pick(['Starbucks', 'Café local', 'Oxxo']), categoryId: 'coffee', accountId: `${DEMO_PREFIX}cash` });
    if (rand() < 0.45) tx({ kind: 'expense', amountCents: between(1500, 4500), date: d, description: pick(['Galletas', 'Refresco', 'Papas', 'Chicles', 'Agua']), merchant: 'OXXO', categoryId: 'snacks', accountId: `${DEMO_PREFIX}cash` });
    if (rand() < 0.35) tx({ kind: 'expense', amountCents: between(9000, 22000), date: d, description: pick(['Tacos', 'Comida corrida', 'Tortas', 'Sushi', 'Pozole']), categoryId: 'food', accountId: pick([`${DEMO_PREFIX}cash`, `${DEMO_PREFIX}bbva`]) });
    if (rand() < 0.3) tx({ kind: 'expense', amountCents: between(6500, 18000), date: d, description: 'Viaje', merchant: pick(['Uber', 'DiDi']), categoryId: 'transport', accountId: `${DEMO_PREFIX}mp` });
    if (rand() < 0.12) tx({ kind: 'expense', amountCents: between(18000, 42000), date: d, description: 'Pedido', merchant: pick(['Rappi', 'Uber Eats', 'DiDi Food']), categoryId: 'delivery', accountId: `${DEMO_PREFIX}nu` });
    if (rand() < 0.06) tx({ kind: 'expense', amountCents: between(35000, 120000), date: d, description: pick(['Tenis', 'Playera', 'Pantalón']), merchant: pick(['Liverpool', 'Zara', 'Amazon']), categoryId: 'clothing', accountId: `${DEMO_PREFIX}nu` });
    if (rand() < 0.07) tx({ kind: 'expense', amountCents: between(15000, 45000), date: d, description: pick(['Cine', 'Concierto', 'Boliche']), merchant: pick(['Cinépolis', 'Cinemex', 'Ticketmaster']), categoryId: 'entertainment', accountId: `${DEMO_PREFIX}bbva` });
    if (rand() < 0.04) tx({ kind: 'expense', amountCents: between(25000, 90000), date: d, description: pick(['Farmacia', 'Consulta médica', 'Dentista']), merchant: pick(['Farmacias Guadalajara', 'Farmacia del Ahorro', 'Dr. Simi']), categoryId: 'health', accountId: `${DEMO_PREFIX}bbva` });
  }

  // Compra a MSI: TV 12,000 a 12 meses en Nu
  const msiDate = addDays(start, 9);
  const plan: InstallmentPlan = {
    id: `${DEMO_PREFIX}msi_tv`,
    description: 'Pantalla 55"',
    totalCents: 1200000,
    months: 12,
    paidMonths: 0,
    accountId: `${DEMO_PREFIX}nu`,
    startDate: msiDate,
    categoryId: 'home',
    annualRate: 0,
    createdAt: now,
  };
  const tvTx = tx({ kind: 'expense', amountCents: 1200000, date: msiDate, description: 'Pantalla 55" a 12 MSI', merchant: 'Liverpool', categoryId: 'home', accountId: `${DEMO_PREFIX}nu`, installmentPlanId: plan.id });
  plan.transactionId = tvTx.id;

  // Préstamo a Juan
  const loanDate = addDays(today, -20);
  const loan: Loan = { id: `${DEMO_PREFIX}loan_juan`, person: 'Juan', direction: 'lent', amountCents: 50000, paidCents: 20000, dueDate: addDays(today, 10), note: 'Para la gasolina', createdAt: now, closed: false };
  tx({ kind: 'loan_given', amountCents: 50000, date: loanDate, description: 'Préstamo a Juan', person: 'Juan', loanId: loan.id, accountId: `${DEMO_PREFIX}cash` });
  tx({ kind: 'loan_collected', amountCents: 20000, date: addDays(loanDate, 7), description: 'Juan me pagó', person: 'Juan', loanId: loan.id, accountId: `${DEMO_PREFIX}cash` });

  // Cena compartida entre 3
  const splitDate = addDays(today, -6);
  const split: Split = {
    id: `${DEMO_PREFIX}split_cena`,
    description: 'Cena de cumpleaños',
    totalCents: 90000,
    date: splitDate,
    participants: [
      { name: 'Yo', shareCents: 30000, paid: true, isMe: true },
      { name: 'Ana', shareCents: 30000, paid: true, isMe: false },
      { name: 'Luis', shareCents: 30000, paid: false, isMe: false },
    ],
    createdAt: now,
  };
  const splitTx = tx({ kind: 'expense', amountCents: 90000, myShareCents: 30000, date: splitDate, description: 'Cena de cumpleaños entre 3', categoryId: 'food', splitId: split.id, accountId: `${DEMO_PREFIX}bbva` });
  split.transactionId = splitTx.id;

  // Tanda y CETES
  const tanda: Tanda = { id: `${DEMO_PREFIX}tanda`, name: 'Tanda de la oficina', contributionCents: 50000, participants: 10, myTurn: 6, frequency: 'biweekly', startDate: addDays(start, 14), organizer: 'Doña Mary', received: false, createdAt: now, archived: false };
  const cetes: Investment = {
    id: `${DEMO_PREFIX}cetes`,
    name: 'CETES 28 días',
    type: 'cetes',
    contributions: [
      { date: start, amountCents: 1000000 },
      { date: addMonths(start, 1), amountCents: 500000 },
    ],
    currentValueCents: 1528000,
    history: [1006000, 1512500, 1520500]
      .map((valueCents, i) => ({ month: addMonthsKey(monthKey(start), i), valueCents }))
      .filter((h) => h.month < monthKey(today)),
    expectedAnnualRate: 0.075,
    updatedAt: now,
    createdAt: now,
    archived: false,
  };
  const afore: Investment = { id: `${DEMO_PREFIX}afore`, name: 'Afore', type: 'afore', contributions: [], currentValueCents: 18450000, expectedAnnualRate: 0.06, updatedAt: now, createdAt: now, archived: false };

  const goals: Goal[] = [
    { id: `${DEMO_PREFIX}goal_emergency`, name: 'Fondo de emergencia', emoji: 'i:lifebuoy', targetCents: 6000000, savedCents: 1800000, targetDate: addMonths(today, 10), accountId: `${DEMO_PREFIX}savings`, type: 'emergency', monthsTarget: 3, createdAt: now, archived: false },
    { id: `${DEMO_PREFIX}goal_oaxaca`, name: 'Viaje a Oaxaca', emoji: 'i:palmtree', targetCents: 1500000, savedCents: 420000, targetDate: addMonths(today, 4), accountId: null, type: 'normal', createdAt: now, archived: false },
  ];

  const debts: Debt[] = [
    (() => {
      // Auto de $280,000 con 20 % de enganche a 48 meses (13.5 % + IVA); llevas 14 pagos.
      const plan = FinancingPlanSchema.parse({
        item: 'car',
        priceCents: 28_000_000,
        downPaymentCents: 5_600_000,
        financedCents: 22_400_000,
        months: 48,
        annualRate: 0.135,
        ivaOnInterest: true,
        firstPaymentDate: addDays(addMonths(today, -14), 5),
        paidCount: 14,
        payFromAccountId: `${DEMO_PREFIX}bbva`,
        lender: 'Agencia',
      });
      const st = financingStatus(plan, today);
      return { id: `${DEMO_PREFIX}debt_car`, name: 'Crédito del auto', kind: 'car' as const, balanceCents: st.balanceCents, annualRate: 0.135, minPaymentCents: st.next?.paymentCents ?? 0, accountId: null, plan, createdAt: now, archived: false };
    })(),
    { id: `${DEMO_PREFIX}debt_coppel`, name: 'Crédito Coppel', kind: 'personal', balanceCents: 640000, annualRate: 0.85, minPaymentCents: 90000, accountId: null, createdAt: now, archived: false },
  ];

  const rec = (r: Omit<Recurring, 'createdAt' | 'active' | 'remindDaysBefore' | 'autoCreate' | 'isSubscription' | 'variable' | 'history' | 'payMethod'> & Partial<Recurring>): Recurring => ({
    createdAt: now,
    active: true,
    remindDaysBefore: 2,
    autoCreate: false,
    isSubscription: false,
    variable: false,
    history: [],
    payMethod: 'manual',
    ...r,
  });
  const nextOn = (day: number) => {
    const { year, month } = splitISO(today);
    const thisMonth = makeISODate(year, month, day);
    return thisMonth > today ? thisMonth : addMonths(thisMonth, 1);
  };
  const recurring: Recurring[] = [
    rec({ id: `${DEMO_PREFIX}rec_rent`, name: 'Renta', template: { kind: 'expense', amountCents: 750000, currency: 'MXN', accountId: `${DEMO_PREFIX}bbva`, categoryId: 'housing', description: 'Renta', tags: [] }, frequency: 'monthly', nextDate: nextOn(1), remindDaysBefore: 3, payMethod: 'informal', payee: 'Don Ramiro (casero)' }),
    rec({ id: `${DEMO_PREFIX}rec_net`, name: 'Internet Totalplay', template: { kind: 'expense', amountCents: 58900, currency: 'MXN', accountId: `${DEMO_PREFIX}bbva`, categoryId: 'utilities', description: 'Internet', merchant: 'Totalplay', tags: [] }, frequency: 'monthly', nextDate: nextOn(3), payMethod: 'auto', autoCreate: true }),
    // La luz de CFE llega cada 2 meses y cambia de monto: se estima con las últimas veces.
    rec({ id: `${DEMO_PREFIX}rec_cfe`, name: 'Luz (CFE)', template: { kind: 'expense', amountCents: 46000, currency: 'MXN', accountId: `${DEMO_PREFIX}bbva`, categoryId: 'utilities', description: 'Luz', merchant: 'CFE', tags: [] }, frequency: 'bimonthly', nextDate: nextOn(12), variable: true, history: [38000, 52000, 48000] }),
    rec({ id: `${DEMO_PREFIX}rec_salary`, name: 'Quincena', template: { kind: 'income', amountCents: quincena, currency: 'MXN', accountId: `${DEMO_PREFIX}bbva`, categoryId: 'salary', description: 'Quincena', tags: [] }, frequency: 'biweekly', nextDate: splitISO(today).day < 15 ? makeISODate(splitISO(today).year, splitISO(today).month, 15) : makeISODate(splitISO(today).year, splitISO(today).month, 31) }),
  ];

  const mk = splitISO(today);
  const monthKeys = [0, -1, -2].map((i) => addMonths(makeISODate(mk.year, mk.month, 1), i).slice(0, 7));
  const budgets: Budget[] = monthKeys.map((k) => ({
    id: `${k}`,
    method: 'category',
    demo: true,
    lines: {
      groceries: { assignedCents: 500000, rollover: false },
      food: { assignedCents: 300000, rollover: false },
      coffee: { assignedCents: 60000, rollover: false },
      snacks: { assignedCents: 40000, rollover: false },
      transport: { assignedCents: 200000, rollover: false },
      gas: { assignedCents: 450000, rollover: false },
      entertainment: { assignedCents: 120000, rollover: true },
      delivery: { assignedCents: 80000, rollover: false },
      subscriptions: { assignedCents: 45000, rollover: false },
    },
  }));

  // ——— Un viaje en planeación (con reserva ya pagada y otra por confirmar) ———
  const tripId = `${DEMO_PREFIX}trip_playa`;
  const tripStart = addDays(today, 38);
  const flight = tx({ kind: 'expense', amountCents: 620000, date: addDays(today, -12), description: 'Vuelos CDMX - Cancún', merchant: 'Viva Aerobus', categoryId: 'travel', accountId: `${DEMO_PREFIX}nu`, tripId });
  tx({ kind: 'expense', amountCents: 50000, date: addDays(today, -4), description: 'Anticipo tour cenotes', categoryId: 'travel', accountId: `${DEMO_PREFIX}mp` });
  const trip: Trip = {
    id: tripId,
    name: 'Playa del Carmen',
    destination: 'Playa del Carmen, Quintana Roo',
    icon: 'i:palmtree',
    startDate: tripStart,
    endDate: addDays(tripStart, 4),
    travelers: 2,
    currency: 'MXN',
    budget: { flights: 620000, lodging: 840000, food: 450000, local_transport: 120000, activities: 300000, shopping: 100000, other: 80000 },
    funding: { mode: 'mixed', savedCents: 600000, perPeriodCents: 250000, period: 'biweekly', cardAccountId: `${DEMO_PREFIX}nu`, msiMonths: 6, payPerMonthCents: 0, cardSharePct: 50 },
    items: [
      { id: 'i1', date: tripStart, time: '07:30', type: 'flight', title: 'Vuelo CDMX → Cancún', place: 'AICM T1', costCents: 620000, paid: true, txId: flight.id },
      { id: 'i2', date: tripStart, time: '15:00', type: 'lodging', title: 'Hotel en la Quinta Avenida', place: 'Playa del Carmen', costCents: 840000, paid: false },
      { id: 'i3', date: addDays(tripStart, 1), time: '09:00', type: 'activity', title: 'Cenotes y snorkel', costCents: 180000, paid: false },
      { id: 'i4', date: addDays(tripStart, 2), time: '10:00', type: 'transport', title: 'Ferry a Cozumel', costCents: 120000, paid: false },
      { id: 'i5', date: addDays(tripStart, 3), time: '20:00', type: 'food', title: 'Cena de despedida', costCents: 150000, paid: false },
      { id: 'i6', date: addDays(tripStart, 4), time: '18:40', type: 'flight', title: 'Vuelo de regreso', costCents: 0, paid: true },
    ],
    autoAssign: true,
    ignoredTxIds: [],
    notes: 'Llevar bloqueador biodegradable para los cenotes.',
    archived: false,
    createdAt: now,
  };
  recurring.push(
    rec({ id: `${DEMO_PREFIX}rec_predial`, name: 'Predial', template: { kind: 'expense', amountCents: 230000, currency: 'MXN', accountId: `${DEMO_PREFIX}bbva`, categoryId: 'taxes', description: 'Predial', tags: [] }, frequency: 'once', nextDate: addDays(today, 10), remindDaysBefore: 3 }),
    rec({ id: `${DEMO_PREFIX}rec_verif`, name: 'Verificación del auto', template: { kind: 'expense', amountCents: 68000, currency: 'MXN', accountId: `${DEMO_PREFIX}cash`, categoryId: 'car', description: 'Verificación', tags: [] }, frequency: 'once', nextDate: addDays(today, -3), remindDaysBefore: 2 }),
  );

  // Lista de deseos: uno esperando, uno listo para decidir y dos que decidió no comprar.
  const wish = (id: string, name: string, priceCents: number, addedDaysAgo: number, wait: number, status: Wish['status'] = 'waiting', impulse = false): Wish => ({
    id: `${DEMO_PREFIX}wish_${id}`,
    name,
    priceCents,
    addedOn: addDays(today, -addedDaysAgo),
    readyOn: addDays(today, -addedDaysAgo + wait),
    status,
    decidedOn: status === 'waiting' ? undefined : addDays(today, -addedDaysAgo + (impulse ? 0 : wait)),
    impulse,
    createdAt: now,
  });
  // Un cobro de Netflix más viejo: así siempre hay historial para ver que subió.
  tx({ kind: 'expense', amountCents: 29900, date: addMonths(addDays(start, 7), -1), description: 'Netflix', merchant: 'Netflix', categoryId: 'subscriptions', accountId: `${DEMO_PREFIX}nu` });

  // Por persona o cosa (#firulais) y garantías con ticket.
  for (let m = 0; m <= 2; m++) {
    const d = addDays(start, 9 + m * 30);
    if (d <= today) tx({ kind: 'expense', amountCents: 68000, date: d, description: 'Croquetas', merchant: 'Petco', categoryId: 'pets', tags: ['firulais'] });
  }
  tx({ kind: 'expense', amountCents: 45000, date: addDays(start, 20), description: 'Veterinario', categoryId: 'pets', tags: ['firulais'] });
  tx({ kind: 'expense', amountCents: 189900, date: addDays(today, -12), description: 'Licuadora', merchant: 'Liverpool', categoryId: 'home', accountId: `${DEMO_PREFIX}nu`, warrantyUntil: addMonths(addDays(today, -12), 12) });
  tx({ kind: 'expense', amountCents: 64900, date: addDays(start, 3), description: 'Plancha', merchant: 'Coppel', categoryId: 'home', warrantyUntil: addDays(today, 18) });

  const wishes: Wish[] = [
    wish('tenis', 'Tenis para correr', 189900, 1, 3),
    wish('bocina', 'Bocina bluetooth', 129900, 4, 3),
    wish('chamarra', 'Chamarra de piel', 249900, 20, 3, 'skipped'),
    wish('audifonos', 'Audífonos inalámbricos', 99900, 6, 0, 'skipped', true),
  ];

  // Recibos de nómina de cada quincena (el último trae horas extra y un descuento de Fonacot).
  const payslips: Payslip[] = quincenas.map((q, i) => {
    const last = i === quincenas.length - 1;
    const { day } = splitISO(q.date);
    const perceptions = [{ code: '001', label: 'Sueldo', cents: 1740000 }, ...(last ? [{ code: '019', label: 'Horas extra', cents: 45000 }] : [])];
    const deductions = [
      { code: '002', label: 'ISR (impuesto)', cents: 252000 },
      { code: '001', label: 'IMSS (seguro social)', cents: 38000 },
      ...(last ? [{ code: '011', label: 'Crédito Fonacot', cents: 45000 }] : []),
    ];
    const gross = perceptions.reduce((t, l) => t + l.cents, 0);
    return {
      id: `${DEMO_PREFIX}payslip_${q.date}`,
      employer: 'Empresa Ejemplo SA de CV',
      paidOn: q.date,
      periodStart: day <= 15 ? addDays(q.date, -14) : addDays(q.date, -(day - 16)),
      periodEnd: q.date,
      days: 15,
      grossCents: gross,
      otherPaymentsCents: 0,
      isrCents: 252000,
      imssCents: 38000,
      otherDeductionsCents: last ? 45000 : 0,
      netCents: quincena,
      perceptions,
      deductions,
      otherPayments: [],
      txId: q.id,
      createdAt: now,
    };
  });

  // Reparte tu quincena: cada pago se divide en conceptos (va al final para no mover los demás datos).
  const lastMidMonth = [...quincenas].reverse().find((q) => splitISO(q.date).day === 15)?.date;
  const paySplits: PaySplit[] = quincenas.map((q, i) => {
    const splitId = `${DEMO_PREFIX}paysplit_${q.date}`;
    const saving = savingsMoves[i]!;
    saving.autoSave = 'paysplit';
    saving.paySplitId = splitId;
    const forMom = tx({ kind: 'expense', amountCents: 150000, date: q.date, description: 'Para mi mamá', categoryId: 'family_support', tags: ['mamá'], paySplitId: splitId });
    const trip = tx({ kind: 'transfer', amountCents: 50000, date: q.date, description: 'Viajes', toAccountId: null, goalId: `${DEMO_PREFIX}goal_oaxaca`, autoSave: 'paysplit', paySplitId: splitId });
    const line = (item: PaySplitItem, amountCents: number, txId?: string): PaySplitLine => ({
      itemId: item.id,
      name: item.name,
      kind: item.kind,
      amountCents,
      categoryId: item.categoryId,
      accountId: item.accountId,
      goalId: item.goalId,
      ...(txId ? { txId } : {}),
      ...(item.mode === 'rest' ? { rest: true } : {}),
    });
    const [save, mom, rest, gas, travel] = DEMO_PAY_SPLIT_PLAN;
    const lines: PaySplitLine[] = [line(save, 150000, saving.id), line(mom, 150000, forMom.id), line(gas, gas.amountCents), line(travel, 50000, trip.id)];
    // Una vez abonó a la tarjeta (un "otro" de esa quincena).
    if (q.date === lastMidMonth) {
      const card = tx({ kind: 'debt_payment', amountCents: 100000, date: q.date, description: 'Abono a la tarjeta', toAccountId: `${DEMO_PREFIX}nu`, paySplitId: splitId });
      lines.push({ name: 'Abono a la tarjeta', kind: 'card', amountCents: 100000, categoryId: null, accountId: `${DEMO_PREFIX}nu`, goalId: null, txId: card.id });
    }
    const used = lines.reduce((sum, l) => sum + l.amountCents, 0);
    lines.splice(2, 0, line(rest, quincena - used));
    return { id: splitId, date: q.date, incomeCents: quincena, incomeTxId: q.id, accountId: `${DEMO_PREFIX}bbva`, lines, createdAt: now };
  });

  // ¿Quién debe qué?: el viaje que viene (ya se está pagando), uno que ya pasó y lo de un hijo.
  const me = { id: 'yo', name: 'Yo', isMe: true, weight: 1 };
  const sam = { id: 'sam', name: 'Sam', isMe: false, weight: 1 };
  const nu = `${DEMO_PREFIX}nu`;
  const pot = (p: Pick<CardPot, 'id' | 'name' | 'kind' | 'members'> & Partial<CardPot>): CardPot => ({ accountId: nu, openingCents: 0, archived: false, createdAt: now, ...p });
  const cardPots: CardPot[] = [
    pot({ id: `${DEMO_PREFIX}pot_playa`, name: trip.name, kind: 'project', members: [me, sam], tripId }),
    pot({ id: `${DEMO_PREFIX}pot_pasado`, name: 'Viaje a Guadalajara (ya pasó)', kind: 'project', members: [me, sam], openingCents: 360000 }),
    pot({ id: `${DEMO_PREFIX}pot_leo`, name: 'Leo', kind: 'person', members: [{ id: 'leo', name: 'Leo', isMe: false, weight: 1 }], openingCents: 85000 }),
  ];
  Object.assign(flight, assignToPot(flight, cardPots[0]!));
  tx({ kind: 'loan_collected', amountCents: 150000, date: addDays(today, -6), description: 'Abono de Sam: Viaje a Guadalajara', accountId: nu, person: 'Sam', cardPotId: cardPots[1]!.id, cardPotMemberId: 'sam' });

  // Mis hojas: una remodelación, la casa entre varios y dos escenarios.
  const sheet = (tplId: string, extra: Partial<Tracker>, rows: Array<Record<string, string | number | boolean>>): Tracker => {
    const id = `${DEMO_PREFIX}sheet_${tplId}`;
    let n = 0;
    const base = trackerFromTemplate(TRACKER_TEMPLATES.find((x) => x.id === tplId)!, { id, now, rowId: () => `${id}_s${n++}` });
    return { ...base, ...extra, rows: rows.map((v, i) => ({ id: `${id}_${i}`, v })) };
  };
  const trackers: Tracker[] = [
    sheet('payments', { name: 'Pantalla de la sala', goalCents: 1200000, people: ['Yo', 'Sam'], pinned: true }, [
      { date: addDays(today, -45), amount: 300000, who: 'Yo' },
      { date: addDays(today, -30), amount: 250000, who: 'Sam' },
      { date: addDays(today, -14), amount: 200000, who: 'Yo' },
    ]),
    sheet('house', { name: 'Casa: gastos del mes', people: ['Yo', 'Sam', 'Leo'] }, [
      { what: 'Luz', amount: 64000, who: 'Yo', date: addDays(today, -9) },
      { what: 'Gas', amount: 52000, who: 'Sam', date: addDays(today, -6) },
      { what: 'Internet', amount: 49900 },
    ]),
    sheet('scenarios', { name: '¿Me cambio de depa?', columns: [{ id: 'what', name: 'Concepto', type: 'text' }, { id: 'flow', name: 'Entra o sale', type: 'flow' }, { id: 'a', name: 'El de ahora', type: 'money' }, { id: 'b', name: 'El nuevo', type: 'money' }] }, [
      { what: 'Sueldo', flow: 'in', a: 2900000, b: 2900000 },
      { what: 'Renta', flow: 'out', a: 750000, b: 550000 },
      { what: 'Pasajes', flow: 'out', a: 60000, b: 180000 },
      { what: 'Despensa', flow: 'out', a: 420000, b: 420000 },
    ]),
  ];

  return {
    trackers,
    cardPots,
    paySplits,
    payslips,
    wishes,
    trips: [trip],
    accounts,
    transactions: txs,
    installmentPlans: [plan],
    loans: [loan],
    splits: [split],
    tandas: [tanda],
    investments: [cetes, afore],
    goals,
    debts,
    recurring,
    budgets,
  };
}
