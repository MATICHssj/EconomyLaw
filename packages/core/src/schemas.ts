import { z } from 'zod';

// Sin "eval": así la app funciona con una política de seguridad estricta (CSP)
// y el navegador no reporta bloqueos. Validar es apenas un poco más lento.
z.config({ jitless: true });
import { PERSONAS } from './personas';

/**
 * Modelo de datos de Fina (igual en Firestore y en el modo local).
 * Montos: SIEMPRE centavos enteros. Fechas: 'YYYY-MM-DD'. Timestamps: ISO 8601.
 */

const cents = z.number().int();
const positiveCents = z.number().int().nonnegative();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const LEVELS = ['basic', 'organized', 'expert'] as const;
export type Level = (typeof LEVELS)[number];

/**
 * Cómo repartes tu dinero: topes por categoría, porcentajes (50/30/20, 70/20/10,
 * los tuyos…) o base cero. Antes los porcentajes se guardaban como '503020'.
 */
export const BUDGET_METHODS = ['category', 'split', 'zero'] as const;
export type BudgetMethod = (typeof BUDGET_METHODS)[number];
const budgetMethod = z.preprocess(
  (v) => (v === '503020' ? 'split' : v),
  z.enum(BUDGET_METHODS),
);

/** Qué tipo de dinero junta cada grupo del reparto. */
export const SPLIT_KINDS = ['needs', 'wants', 'savings', 'debts', 'other'] as const;
export type SplitKind = (typeof SPLIT_KINDS)[number];

export const SplitGroupSchema = z.object({
  id: z.string().min(1).max(20),
  /** Nombre que tú le pones: "Necesidades", "Para vivir", "Mi negocio"… */
  label: z.string().min(1).max(30),
  pct: z.number().int().min(0).max(100),
  kind: z.enum(SPLIT_KINDS),
  /** Categorías que tú mandaste a este grupo (si no, va según el tipo de la categoría). */
  categoryIds: z.array(z.string()).max(80).default([]),
});
export type SplitGroup = z.infer<typeof SplitGroupSchema>;

export const BudgetSplitSchema = z.object({
  /** '50-30-20', '70-20-10'… o 'custom' si lo armaste tú. */
  preset: z.string().max(20).default('custom'),
  groups: z.array(SplitGroupSchema).min(1).max(6),
});
export type BudgetSplit = z.infer<typeof BudgetSplitSchema>;

export const TX_KINDS = [
  'expense',
  'income',
  'transfer',
  'debt_payment',
  'loan_given',
  'loan_received',
  'loan_collected',
  'loan_repaid',
  'investment',
  'tanda',
] as const;
export type TxKind = (typeof TX_KINDS)[number];

export const TX_SOURCES = [
  'app',
  'whatsapp',
  'voice',
  'receipt',
  'email',
  'import',
  'notification',
  'recurring',
  'shortcut',
  'demo',
] as const;
export type TxSource = (typeof TX_SOURCES)[number];

export const ACCOUNT_TYPES = [
  'cash',
  'debit',
  'credit',
  'savings',
  'investment',
  'wallet',
  'voucher',
  'loan',
] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** Cada cuánto te pregunta la app, al abrirla, cuánto tienes en tus cuentas. */
export const BALANCE_CHECK_OPTIONS = ['daily', 'weekly', 'biweekly', 'monthly', 'never'] as const;
export type BalanceCheckEvery = (typeof BALANCE_CHECK_OPTIONS)[number];

/** De dónde te llega dinero: sueldo, comisiones, negocio, lo que te dan… */
export const INCOME_KINDS = [
  'salary',
  'commission',
  'business',
  'freelance',
  'allowance',
  'scholarship',
  'pension',
  'rent',
  'other',
] as const;
export type IncomeKind = (typeof INCOME_KINDS)[number];

/** Cada cuándo cae dinero (ver PaydaySchedule en dates.ts). */
export const PayScheduleSchema = z.object({
  type: z.enum(['weekly', 'biweekly', 'monthly', 'every', 'irregular']),
  days: z.array(z.number().int()).max(7),
  every: z.number().int().min(1).max(365).optional(),
  unit: z.enum(['days', 'months']).optional(),
  anchor: z.string().optional(),
  weekend: z.enum(['before', 'after']).optional(),
});

export const IncomeSourceSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(40),
  kind: z.enum(INCOME_KINDS),
  /** Cada cuándo cae. "irregular" = cuando se puede (ventas, comisiones, trabajos). */
  schedule: PayScheduleSchema.default({ type: 'irregular', days: [] }),
  /** "Esta vez cae otro día" (o cuándo esperas el siguiente, si no tiene fecha fija). */
  nextDate: z.string().optional(),
  /** Lo que cae cada vez; si es irregular, lo de un mes normal. */
  amountCents: positiveCents.default(0),
  /** El monto cambia (comisiones, ventas, propinas, trabajos). */
  variable: z.boolean().default(false),
  /** En un mes flojo, lo mínimo que te cae (para planear con lo seguro). */
  minMonthlyCents: positiveCents.optional(),
  /** Cuenta donde normalmente cae. */
  accountId: z.string().nullable().default(null),
  /** Etiqueta para separar los gastos de este negocio (p. ej. "tortas" → #tortas). */
  tag: z.string().max(30).optional(),
  active: z.boolean().default(true),
});
export type IncomeSource = z.infer<typeof IncomeSourceSchema>;

export const ProfileSchema = z.object({
  name: z.string().max(80).default(''),
  email: z.string().optional(),
  level: z.enum(LEVELS).default('basic'),
  currency: z.string().default('MXN'),
  locale: z.string().default('es-MX'),
  payday: PayScheduleSchema.default({ type: 'biweekly', days: [15, 30] }),
  /** Ingreso mensual aproximado (para 50/30/20, salud financiera y pareja). */
  monthlyIncomeCents: positiveCents.optional(),
  /** Tipo de persona: estudiante, trabajo con sueldo, por su cuenta… */
  persona: z.enum(PERSONAS).optional(),
  /** Puedes ser varias cosas a la vez: estudiante y trabajador, sueldo y negocio… */
  personas: z.array(z.enum(PERSONAS)).max(6).default([]),
  /** Tus fuentes de ingreso (varios sueldos, negocios, comisiones…). */
  incomeSources: z.array(IncomeSourceSchema).max(15).default([]),
  onboarded: z.boolean().default(false),
  householdId: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type Profile = z.infer<typeof ProfileSchema>;

/** A dónde se manda lo que apartas: una meta (con su cuenta) o una cuenta de ahorro. */
const SaveTargetSchema = z.object({
  accountId: z.string().nullable().default(null),
  goalId: z.string().nullable().default(null),
});
export type SaveTarget = z.infer<typeof SaveTargetSchema>;

export const ROUND_UP_STEPS = [10, 20, 50, 100] as const;

export const SavingSettingsSchema = z.object({
  /** Págate primero: al caer un ingreso, se aparta solo un porcentaje. */
  payFirst: SaveTargetSchema.extend({
    enabled: z.boolean().default(false),
    pct: z.number().int().min(1).max(80).default(10),
    /** Solo ingresos de este monto o más (para no apartar de cada venta chiquita). */
    minIncomeCents: z.number().int().min(0).default(100_000),
    /** Desde cuándo está prendido (no aparta de ingresos viejos). */
    since: isoDate.optional(),
  }).default({ enabled: false, pct: 10, minIncomeCents: 100_000, accountId: null, goalId: null }),
  /** Alcancía de redondeo: cada gasto se redondea y la diferencia se junta. */
  roundUp: SaveTargetSchema.extend({
    enabled: z.boolean().default(false),
    /** Redondear al siguiente múltiplo de estos pesos. */
    step: z.number().int().min(1).max(1000).default(10),
    since: isoDate.optional(),
  }).default({ enabled: false, step: 10, accountId: null, goalId: null }),
  /** Al empezar el mes: proponer mandar lo que sobró a tu ahorro. */
  leftover: z.boolean().default(true),
  /** Días de espera antes de comprar algo de tu lista de deseos. */
  wishWaitDays: z.number().int().min(0).max(90).default(3),
  /** Horas que trabajas a la semana (para decir cuántas horas cuesta algo). */
  workHoursPerWeek: z.number().int().min(1).max(100).default(48),
});
export type SavingSettings = z.infer<typeof SavingSettingsSchema>;

// ——————————————————— Reparto de la quincena ———————————————————

/**
 * Qué haces con cada parte de tu pago:
 * - spend: se queda disponible (si eliges categoría, te digo cuánto te queda),
 * - save: lo apartas o inviertes (cuenta de ahorro/inversión o una meta),
 * - card: abono a tu tarjeta,
 * - give: se lo das a alguien o lo pagas (lo de tu mamá, la renta…).
 */
export const PAY_SPLIT_KINDS = ['spend', 'save', 'card', 'give'] as const;
export type PaySplitKind = (typeof PAY_SPLIT_KINDS)[number];

const paySplitTarget = {
  categoryId: z.string().max(60).nullable().default(null),
  accountId: z.string().max(60).nullable().default(null),
  goalId: z.string().max(60).nullable().default(null),
};

/** Un concepto de tu reparto: "Ahorro 10 %", "Mi mamá $1,500", "Gastos: lo que sobre". */
export const PaySplitItemSchema = z.object({
  id: z.string().max(40),
  name: z.string().min(1).max(40),
  kind: z.enum(PAY_SPLIT_KINDS),
  /** Monto fijo, porcentaje del pago o "lo que sobre" (solo uno). */
  mode: z.enum(['fixed', 'pct', 'rest']),
  amountCents: positiveCents.default(0),
  pct: z.number().min(0).max(100).default(0),
  ...paySplitTarget,
});
export type PaySplitItem = z.infer<typeof PaySplitItemSchema>;

/** Tu forma de repartir cada pago, en conceptos. */
export const PaySplitPlanSchema = z.object({
  items: z.array(PaySplitItemSchema).max(20).default([]),
  /** Lo puso el ejemplo (se quita al borrar los datos de ejemplo). */
  demo: z.boolean().optional(),
});
export type PaySplitPlan = z.infer<typeof PaySplitPlanSchema>;

/** Qué totales tuyos ve tu pareja (nunca tus movimientos). */
export const CoupleShareSchema = z.object({
  earned: z.boolean().default(false),
  spent: z.boolean().default(false),
  have: z.boolean().default(false),
  cards: z.boolean().default(false),
});
export type CoupleShare = z.infer<typeof CoupleShareSchema>;

/** Filtros de Movimientos con nombre. `period` se recalcula solo ("este mes"). */
export const SavedViewSchema = z.object({
  id: z.string().max(40),
  name: z.string().min(1).max(30),
  q: z.string().max(80).default(''),
  kind: z.enum(['all', 'expense', 'income', 'other', 'review']).default('all'),
  accountId: z.string().max(60).default(''),
  categoryId: z.string().max(60).default(''),
  period: z.string().max(20).default(''),
  from: z.string().max(10).default(''),
  to: z.string().max(10).default(''),
});
export type SavedView = z.infer<typeof SavedViewSchema>;

export const SettingsSchema = z.object({
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  accent: z.enum(['indigo', 'violet', 'blue', 'emerald', 'teal', 'rose', 'orange', 'graphite']).default('indigo'),
  fontScale: z.enum(['sm', 'md', 'lg', 'xl']).default('md'),
  /** Íconos de línea sencillos (por defecto) o emojis. */
  iconStyle: z.enum(['simple', 'emoji']).default('simple'),
  privacyMode: z.boolean().default(false),
  pinEnabled: z.boolean().default(false),
  notifications: z
    .object({
      cardDue: z.boolean().default(true),
      cardDueDaysBefore: z.number().int().default(2),
      recurring: z.boolean().default(true),
      budgetAlerts: z.boolean().default(true),
      weeklySummary: z.boolean().default(true),
      emailImports: z.boolean().default(true),
    })
    .default({
      cardDue: true,
      cardDueDaysBefore: 2,
      recurring: true,
      budgetAlerts: true,
      weeklySummary: true,
      emailImports: true,
    }),
  quietHours: z.object({ from: z.string(), to: z.string() }).default({ from: '22:00', to: '08:00' }),
  defaultAccountId: z.string().nullable().default(null),
  budgetMethod: budgetMethod.default('category'),
  /** Tu forma de repartir por porcentajes. Sin esto se usa 50/30/20. */
  budgetSplit: BudgetSplitSchema.optional(),
  /**
   * Funciones que prendiste o apagaste a mano, aunque no sean de tu nivel.
   * El nivel es solo el punto de partida.
   */
  featureOverrides: z.record(z.string(), z.boolean()).default({}),
  assistantEnabled: z.boolean().default(true),
  /** "Ponte al corriente": cada cuánto revisar saldos al abrir la app. */
  balanceCheckEvery: z.enum(BALANCE_CHECK_OPTIONS).default('weekly'),
  /** Último día en que revisaste tus saldos ('YYYY-MM-DD'). */
  balanceCheckedAt: isoDate.optional(),
  /** Crear recordatorios solos para lo que se repite (suscripciones, servicios…). */
  autoReminders: z.boolean().default(true),
  /** Ver lo que te entró y utilizaste por mes o por quincena (en Inicio y reportes). */
  periodView: z.enum(['month', 'quincena']).default('month'),
  /** Inicio a tu gusto: orden y partes ocultas. */
  home: z
    .object({
      order: z.array(z.string().max(30)).max(30).default([]),
      hidden: z.array(z.string().max(30)).max(30).default([]),
    })
    .default({ order: [], hidden: [] }),
  /** Tu Fina a tu modo: el último estilo que elegiste (solo para marcarlo). */
  style: z.string().max(30).optional(),
  /** Los dos lugares libres de la barra (rutas). Vacío = como viene. */
  nav: z.array(z.string().max(60)).max(2).default([]),
  /** La pantalla que sale al abrir Fina. */
  startPage: z.string().max(60).default('/'),
  /** Atajos y números que pusiste en Inicio. */
  shortcuts: z.array(z.string().max(60)).max(8).default([]),
  metrics: z.array(z.string().max(30)).max(6).default([]),
  /** Cómo le dices tú a cada sección: { '/reparto': 'Mis sobres' }. */
  labels: z.record(z.string().max(60), z.string().max(30)).default({}),
  /** Cómo llevas tus tarjetas: qué partes ves y en qué orden. Vacío = como viene. */
  cardParts: z.array(z.string().max(20)).max(10).default([]),
  /** Tus vistas guardadas en Movimientos. */
  savedViews: z.array(SavedViewSchema).max(12).default([]),
  /** Más espacio o más cosas en la pantalla. */
  density: z.enum(['cozy', 'compact']).default('cozy'),
  /** Modo sencillo: letras grandes y solo lo esencial. */
  simpleMode: z.boolean().default(false),
  /** Ahorro automático: págate primero, alcancía de redondeo y lista de deseos. */
  saving: SavingSettingsSchema.default(SavingSettingsSchema.parse({})),
  /** Reparte tu quincena: tus conceptos (ahorro, lo de mamá, gastos, inversión…). */
  paySplit: PaySplitPlanSchema.optional(),
  /** En pareja con dos cuentas: qué totales tuyos ve tu pareja. Todo empieza apagado. */
  coupleShare: CoupleShareSchema.default(CoupleShareSchema.parse({})),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const CreditInfoSchema = z.object({
  limitCents: positiveCents.default(0),
  /** Día de corte (1..31) */
  cutoffDay: z.number().int().min(1).max(31),
  /** Día límite de pago (1..31). Normalmente ~20 días después del corte. */
  dueDay: z.number().int().min(1).max(31),
  /** Tasa anual (CAT aproximado), p. ej. 0.65 = 65 % */
  annualRate: z.number().min(0).max(5).default(0.6),
  /** Porcentaje del pago mínimo sobre el saldo (Banxico: típicamente 1.5 % del saldo + intereses). */
  minPaymentRate: z.number().min(0).max(1).default(0.05),
});
export type CreditInfo = z.infer<typeof CreditInfoSchema>;

export const PendingMoveSchema = z.object({
  id: z.string(),
  /** Quién lo tiene. Vacío = tú. */
  who: z.string().max(40).optional(),
  cents: positiveCents,
  note: z.string().max(80).optional(),
  date: isoDate,
});
export type PendingMove = z.infer<typeof PendingMoveSchema>;

export const AccountSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(60),
  type: z.enum(ACCOUNT_TYPES),
  institution: z.string().optional(),
  currency: z.string().default('MXN'),
  openingBalanceCents: cents.default(0),
  color: z.string().default('#64748b'),
  icon: z.string().default('💳'),
  archived: z.boolean().default(false),
  aliases: z.array(z.string()).default([]),
  credit: CreditInfoSchema.optional(),
  /** Rendimiento anual que te paga la cuenta (0.12 = 12 %): Nu, Mercado Pago, CETES… */
  yieldRate: z.number().min(0).max(1).optional(),
  /** Datos visibles de la tarjeta física. Nunca se guarda el número completo. */
  card: z
    .object({
      brand: z.enum(['visa', 'mastercard', 'amex', 'carnet', 'other']).default('other'),
      last4: z.string().regex(/^\d{4}$/).optional(),
      /** 'YYYY-MM' */
      expiry: z.string().regex(/^\d{4}-\d{2}$/).optional(),
      /** Se agregó acercándola al teléfono (NFC). */
      nfc: z.boolean().default(false),
    })
    .optional(),
  /** Modo pareja: de quién es la cuenta (uid) o 'both' si es de los dos. Si falta, es tuya. */
  ownerUid: z.string().optional(),
  /** Para qué la usas: "súper y gasolina", "solo viajes"… */
  purpose: z.string().max(80).optional(),
  /** Tarjetas: cuenta donde vas apartando el dinero para pagarla. */
  setAsideAccountId: z.string().optional(),
  /** Tarjetas: dinero que sí está, pero falta pasarlo ("Sam pone 300 de gasolina"). */
  pendingMoves: z.array(PendingMoveSchema).max(60).optional(),
  createdAt: z.string(),
});
export type Account = z.infer<typeof AccountSchema>;

export const TransactionSchema = z.object({
  id: z.string(),
  kind: z.enum(TX_KINDS),
  amountCents: positiveCents,
  currency: z.string().default('MXN'),
  fxRate: z.number().positive().optional(),
  /** Monto convertido a la moneda base (MXN). */
  amountMxnCents: positiveCents,
  accountId: z.string().nullable(),
  toAccountId: z.string().nullable().optional(),
  categoryId: z.string().nullable(),
  tags: z.array(z.string()).default([]),
  description: z.string().max(200),
  merchant: z.string().optional(),
  date: isoDate,
  createdAt: z.string(),
  updatedAt: z.string(),
  source: z.enum(TX_SOURCES).default('app'),
  rawText: z.string().max(500).optional(),
  status: z.enum(['cleared', 'pending', 'review']).default('cleared'),
  reconciled: z.boolean().default(false),
  /** En gastos compartidos: tu parte real del gasto (lo demás es por cobrar). */
  myShareCents: positiveCents.optional(),
  person: z.string().optional(),
  splitId: z.string().optional(),
  installmentPlanId: z.string().optional(),
  /** De qué fuente de ingreso vino (sueldo, negocio, comisiones…). */
  incomeSourceId: z.string().optional(),
  recurringId: z.string().optional(),
  loanId: z.string().optional(),
  goalId: z.string().optional(),
  debtId: z.string().optional(),
  tandaId: z.string().optional(),
  investmentId: z.string().optional(),
  /** Viaje al que pertenece el gasto. */
  tripId: z.string().optional(),
  /** Apartado automático: págate primero, redondeo, lo que sobró o lo que no utilizaste. */
  autoSave: z.enum(['payfirst', 'roundup', 'leftover', 'notspent', 'paysplit']).optional(),
  /** Salió de un reparto de quincena (ahorro, abono a tarjeta, lo de mamá…). */
  paySplitId: z.string().optional(),
  /** "¿Quién debe qué?": parte de la tarjeta a la que pertenece esta compra o este abono. */
  cardPotId: z.string().optional(),
  /** En un abono: quién lo hizo (id de la persona dentro de la parte). */
  cardPotMemberId: z.string().optional(),
  /** Ingreso del que ya se apartó (págate primero). No se vuelve a apartar aunque deshagas. */
  paidFirst: z.boolean().optional(),
  /** Garantía: hasta qué día dura. */
  warrantyUntil: isoDate.optional(),
  /** Llegó del banco y parece el mismo gasto que anotaste a mano (id del tuyo). Pendiente de confirmar. */
  duplicateOf: z.string().optional(),
  /** Modo pareja: quién pagó (uid). Si falta, quien lo anotó. */
  paidBy: z.string().optional(),
  /** Modo pareja: el gasto es solo de esta persona (uid); si falta, es de los dos. */
  sharedFor: z.string().optional(),
  attachments: z.array(z.string()).default([]),
  dedupeHash: z.string().optional(),
  /** uid de quien lo registró (modo pareja). */
  createdBy: z.string().optional(),
  /** Marcado como deducible (SAT). */
  deductible: z.string().optional(),
  note: z.string().max(500).optional(),
});
export type Transaction = z.infer<typeof TransactionSchema>;

export const CategorySchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(40),
  emoji: z.string().default('📦'),
  color: z.string().default('#64748b'),
  parentId: z.string().nullable().optional(),
  type: z.enum(['expense', 'income']),
  group: z.enum(['needs', 'wants', 'savings', 'income', 'none']).default('none'),
  archived: z.boolean().default(false),
  /** Categoría del sistema (no se puede borrar). */
  system: z.boolean().default(false),
  order: z.number().default(0),
});
export type Category = z.infer<typeof CategorySchema>;

export const RuleSchema = z.object({
  id: z.string(),
  match: z.object({
    contains: z.string().optional(),
    merchant: z.string().optional(),
    regex: z.string().optional(),
  }),
  set: z.object({
    categoryId: z.string().optional(),
    accountId: z.string().optional(),
    tags: z.array(z.string()).optional(),
  }),
  priority: z.number().default(0),
  learned: z.boolean().default(false),
  hits: z.number().default(0),
  createdAt: z.string(),
});
export type Rule = z.infer<typeof RuleSchema>;

export const BudgetLineSchema = z.object({
  assignedCents: positiveCents.default(0),
  rollover: z.boolean().default(false),
});
export type BudgetLine = z.infer<typeof BudgetLineSchema>;

/** id = 'YYYY-MM' */
export const BudgetSchema = z.object({
  id: z.string(),
  method: budgetMethod.default('category'),
  lines: z.record(z.string(), BudgetLineSchema).default({}),
  /** Para repartir por porcentajes: ingreso base del mes. */
  incomeCents: positiveCents.optional(),
  /** Base cero: dinero aún sin asignar (calculado, se guarda como referencia). */
  toAssignCents: cents.optional(),
  /** Creado por "Cargar datos de ejemplo". */
  demo: z.boolean().optional(),
});
export type Budget = z.infer<typeof BudgetSchema>;

export const FREQUENCIES = ['once', 'weekly', 'fortnightly', 'biweekly', 'monthly', 'bimonthly', 'yearly'] as const;
export type Frequency = (typeof FREQUENCIES)[number];

export const RecurringSchema = z.object({
  id: z.string(),
  name: z.string().max(60),
  template: z.object({
    kind: z.enum(TX_KINDS),
    amountCents: positiveCents,
    currency: z.string().default('MXN'),
    accountId: z.string().nullable(),
    toAccountId: z.string().nullable().optional(),
    categoryId: z.string().nullable(),
    description: z.string(),
    merchant: z.string().optional(),
    tags: z.array(z.string()).default([]),
  }),
  frequency: z.enum(FREQUENCIES),
  nextDate: isoDate,
  remindDaysBefore: z.number().int().min(0).max(30).default(2),
  /** Registrar automáticamente cuando llegue la fecha. */
  autoCreate: z.boolean().default(false),
  active: z.boolean().default(true),
  isSubscription: z.boolean().default(false),
  /** El monto cambia cada vez (luz, agua, gas): se estima con lo de las últimas veces. */
  variable: z.boolean().default(false),
  /** Lo que pagaste las últimas veces (para estimar el siguiente). */
  history: z.array(positiveCents).max(6).default([]),
  /**
   * Cómo se paga: "auto" se cobra solo (domiciliado o cargo a tarjeta),
   * "manual" lo pagas tú (transferencia, app, ventanilla), "informal" en
   * efectivo o a una persona (renta al casero, la señora de la limpieza…).
   */
  payMethod: z.enum(['auto', 'manual', 'informal']).default('manual'),
  /** A quién le pagas (pagos informales). */
  payee: z.string().max(60).optional(),
  createdAt: z.string(),
});
export type Recurring = z.infer<typeof RecurringSchema>;

export const GoalSchema = z.object({
  id: z.string(),
  name: z.string().max(60),
  emoji: z.string().default('🎯'),
  targetCents: positiveCents,
  targetDate: isoDate.nullable().optional(),
  savedCents: positiveCents.default(0),
  accountId: z.string().nullable().optional(),
  type: z.enum(['normal', 'emergency']).default('normal'),
  /** Fondo de emergencia: meses de gastos que se quieren cubrir. */
  monthsTarget: z.number().optional(),
  createdAt: z.string(),
  archived: z.boolean().default(false),
});
export type Goal = z.infer<typeof GoalSchema>;

export const FINANCING_ITEMS = ['car', 'moto', 'house', 'computer', 'phone', 'furniture', 'store', 'other'] as const;
export type FinancingItem = (typeof FINANCING_ITEMS)[number];
export const LOAN_FREQUENCIES = ['monthly', 'biweekly', 'weekly'] as const;
export type LoanFrequency = (typeof LOAN_FREQUENCIES)[number];

/** Compra a plazos (auto, casa, compu…): enganche, plazo, tasa, seguro y abonos a capital. */
export const FinancingPlanSchema = z.object({
  item: z.enum(FINANCING_ITEMS).default('other'),
  priceCents: positiveCents,
  downPaymentCents: positiveCents.default(0),
  financedCents: positiveCents,
  months: z.number().int().min(1).max(360),
  frequency: z.enum(LOAN_FREQUENCIES).default('monthly'),
  annualRate: z.number().min(0).max(5),
  /** En México los intereses de créditos de consumo causan IVA (las hipotecas no). */
  ivaOnInterest: z.boolean().default(false),
  firstPaymentDate: isoDate,
  insuranceCents: positiveCents.default(0),
  openingFeePct: z.number().min(0).max(20).default(0),
  /** Pagos ya hechos (incluye los que hiciste antes de registrarlo). */
  paidCount: z.number().int().min(0).default(0),
  extraPayments: z.array(z.object({ date: isoDate, amountCents: positiveCents })).max(120).default([]),
  payFromAccountId: z.string().nullable().default(null),
  /** Domiciliado: se registra solo en su fecha. */
  autopay: z.boolean().default(false),
  lender: z.string().max(60).optional(),
});
export type FinancingPlan = z.infer<typeof FinancingPlanSchema>;

export const DebtSchema = z.object({
  id: z.string(),
  name: z.string().max(60),
  kind: z.enum(['credit_card', 'personal', 'car', 'mortgage', 'student', 'family', 'other']).default('other'),
  balanceCents: positiveCents,
  annualRate: z.number().min(0).max(5),
  minPaymentCents: positiveCents,
  accountId: z.string().nullable().optional(),
  /** Si es una compra a plazos: su plan de pagos. */
  plan: FinancingPlanSchema.optional(),
  createdAt: z.string(),
  archived: z.boolean().default(false),
});
export type Debt = z.infer<typeof DebtSchema>;

export const InstallmentPlanSchema = z.object({
  id: z.string(),
  description: z.string().max(100),
  totalCents: positiveCents,
  months: z.number().int().min(1).max(60),
  /** Meses ya cobrados antes de registrar el plan en Fina. */
  paidMonths: z.number().int().min(0).default(0),
  accountId: z.string().nullable(),
  /** Fecha de la compra. */
  startDate: isoDate,
  categoryId: z.string().nullable().optional(),
  /** 0 = MSI. Si tiene intereses, tasa anual. */
  annualRate: z.number().min(0).default(0),
  transactionId: z.string().optional(),
  createdAt: z.string(),
});
export type InstallmentPlan = z.infer<typeof InstallmentPlanSchema>;

export const LoanSchema = z.object({
  id: z.string(),
  person: z.string().max(60),
  direction: z.enum(['lent', 'borrowed']),
  amountCents: positiveCents,
  paidCents: positiveCents.default(0),
  dueDate: isoDate.nullable().optional(),
  note: z.string().optional(),
  createdAt: z.string(),
  closed: z.boolean().default(false),
});
export type Loan = z.infer<typeof LoanSchema>;

export const SplitSchema = z.object({
  id: z.string(),
  description: z.string(),
  totalCents: positiveCents,
  date: isoDate,
  transactionId: z.string().optional(),
  participants: z.array(
    z.object({
      name: z.string(),
      shareCents: positiveCents,
      paid: z.boolean().default(false),
      isMe: z.boolean().default(false),
    }),
  ),
  createdAt: z.string(),
});
export type Split = z.infer<typeof SplitSchema>;

export const TandaSchema = z.object({
  id: z.string(),
  name: z.string().max(60),
  contributionCents: positiveCents,
  participants: z.number().int().min(2).max(60),
  /** Tu número (1 = recibes primero). */
  myTurn: z.number().int().min(1),
  frequency: z.enum(['weekly', 'biweekly', 'monthly']),
  startDate: isoDate,
  organizer: z.string().optional(),
  received: z.boolean().default(false),
  createdAt: z.string(),
  archived: z.boolean().default(false),
});
export type Tanda = z.infer<typeof TandaSchema>;

export const INVESTMENT_TYPES = ['cetes', 'afore', 'fund', 'stock', 'crypto', 'pagare', 'ppr', 'other'] as const;

export const InvestmentSchema = z.object({
  id: z.string(),
  name: z.string().max(60),
  type: z.enum(INVESTMENT_TYPES),
  contributions: z.array(z.object({ date: isoDate, amountCents: positiveCents })).default([]),
  currentValueCents: positiveCents.default(0),
  /** Rendimiento anual esperado (para proyección). */
  expectedAnnualRate: z.number().optional(),
  updatedAt: z.string(),
  createdAt: z.string(),
  archived: z.boolean().default(false),
  /** Con cuánto cerró cada mes. */
  history: z
    .array(z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), valueCents: positiveCents }))
    .max(240)
    .optional(),
  /** A quién le quedaría si tú faltas (como lo tienes en tu banco). */
  beneficiaries: z.string().max(120).optional(),
  /** Modo pareja: de quién es (uid) o 'both'. Si falta, es tuya. */
  ownerUid: z.string().optional(),
});
export type Investment = z.infer<typeof InvestmentSchema>;

/** id = 'YYYY-MM' */
export const SnapshotSchema = z.object({
  id: z.string(),
  netWorthCents: cents,
  assetsCents: cents,
  liabilitiesCents: cents,
  createdAt: z.string(),
});
export type Snapshot = z.infer<typeof SnapshotSchema>;

export const CfdiSchema = z.object({
  id: z.string(), // UUID fiscal
  rfcEmisor: z.string(),
  nombre: z.string(),
  totalCents: positiveCents,
  fecha: isoDate,
  usoCfdi: z.string(),
  formaPago: z.string().optional(),
  metodoPago: z.string().optional(),
  deductible: z.string().nullable().optional(),
  txId: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type Cfdi = z.infer<typeof CfdiSchema>;

// ——————————————————— Recibos de nómina ———————————————————

/** Un renglón del recibo: percepción, deducción u otro pago (código del catálogo del SAT). */
export const PayslipLineSchema = z.object({
  code: z.string().max(10),
  label: z.string().max(100),
  cents: positiveCents,
});
export type PayslipLine = z.infer<typeof PayslipLineSchema>;

/**
 * Recibo de nómina (CFDI de nómina). El id es el UUID fiscal, así no se repite.
 * No guarda RFC, CURP ni número de seguro social.
 */
export const PayslipSchema = z.object({
  id: z.string(),
  employer: z.string().max(120),
  paidOn: isoDate,
  periodStart: isoDate.optional(),
  periodEnd: isoDate.optional(),
  days: z.number().nonnegative().optional(),
  /** Lo que ganaste antes de descuentos (percepciones). */
  grossCents: positiveCents,
  /** Otros pagos (p. ej. subsidio para el empleo). */
  otherPaymentsCents: positiveCents.default(0),
  isrCents: positiveCents.default(0),
  imssCents: positiveCents.default(0),
  otherDeductionsCents: positiveCents.default(0),
  /** Lo que te depositaron. */
  netCents: positiveCents,
  perceptions: z.array(PayslipLineSchema).max(30).default([]),
  deductions: z.array(PayslipLineSchema).max(30).default([]),
  otherPayments: z.array(PayslipLineSchema).max(10).default([]),
  /** El depósito con el que se juntó. */
  txId: z.string().nullable().optional(),
  createdAt: z.string(),
});
export type Payslip = z.infer<typeof PayslipSchema>;

/** Un renglón de un reparto ya hecho (con el movimiento que se creó, si hubo). */
export const PaySplitLineSchema = z.object({
  /** Concepto de tu reparto; sin esto fue un "otro" solo de esa vez. */
  itemId: z.string().max(40).optional(),
  name: z.string().min(1).max(40),
  kind: z.enum(PAY_SPLIT_KINDS),
  amountCents: positiveCents,
  ...paySplitTarget,
  txId: z.string().optional(),
  /** Fue "lo que sobra". */
  rest: z.boolean().optional(),
});
export type PaySplitLine = z.infer<typeof PaySplitLineSchema>;

/** Lo que hiciste con un pago: cuánto fue a cada concepto. */
export const PaySplitSchema = z.object({
  id: z.string(),
  date: isoDate,
  incomeCents: positiveCents,
  /** El ingreso que repartiste (para no volver a preguntar). */
  incomeTxId: z.string().optional(),
  accountId: z.string().nullable().default(null),
  lines: z.array(PaySplitLineSchema).max(30),
  createdAt: z.string(),
});
export type PaySplit = z.infer<typeof PaySplitSchema>;

// ——————————————————— ¿Quién debe qué? (partes de la tarjeta) ———————————————————

export const CardPotMemberSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(40),
  isMe: z.boolean().default(false),
  /** Si es alguien del hogar, su uid. */
  uid: z.string().optional(),
  /** Qué tanto le toca frente a los demás (1 y 1 = mitad y mitad; 2 y 1 = dos tercios y uno). */
  weight: z.number().min(0).max(100).default(1),
});
export type CardPotMember = z.infer<typeof CardPotMemberSchema>;

/**
 * Una parte de lo que se debe en las tarjetas: lo de una persona ("lo de mi hijo") o un
 * proyecto ("Viaje a Japón") que pagan entre varios. El banco solo da un saldo por tarjeta;
 * esto dice de quién es cada peso.
 */
export const CardPotSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(60),
  kind: z.enum(['person', 'project']).default('project'),
  /** Tarjeta principal. null = en varias o todavía sin elegir. */
  accountId: z.string().nullable().default(null),
  /** Lo que ya se debía de esto antes de anotarlo aquí (está dentro del saldo de la tarjeta). */
  openingCents: positiveCents.default(0),
  members: z.array(CardPotMemberSchema).min(1).max(10),
  /** Para cuándo quieren terminar de pagarlo. */
  dueDate: isoDate.optional(),
  tripId: z.string().optional(),
  note: z.string().max(300).optional(),
  archived: z.boolean().default(false),
  createdAt: z.string(),
});
export type CardPot = z.infer<typeof CardPotSchema>;

// ——————————————————— Viajes ———————————————————

export const TRIP_BUCKETS = [
  'flights',
  'lodging',
  'food',
  'local_transport',
  'activities',
  'shopping',
  'other',
] as const;
export type TripBucket = (typeof TRIP_BUCKETS)[number];

export const TRIP_ITEM_TYPES = ['flight', 'lodging', 'activity', 'food', 'transport', 'note'] as const;
export type TripItemType = (typeof TRIP_ITEM_TYPES)[number];

/** Un elemento del itinerario: vuelo, hotel, actividad, comida, traslado o nota. */
export const TripItemSchema = z.object({
  id: z.string(),
  /** Día del itinerario; null = sin fecha (pendiente por acomodar). */
  date: isoDate.nullable().default(null),
  /** 'HH:MM' */
  time: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  type: z.enum(TRIP_ITEM_TYPES).default('activity'),
  title: z.string().min(1).max(80),
  place: z.string().max(80).optional(),
  costCents: positiveCents.default(0),
  /** Ya está pagado (reservado). */
  paid: z.boolean().default(false),
  /** Movimiento con el que se registró el pago. */
  txId: z.string().optional(),
  note: z.string().max(300).optional(),
});
export type TripItem = z.infer<typeof TripItemSchema>;

export const TripFundingSchema = z.object({
  /** save = ahorrar antes; card = pagar con tarjeta después; mixed = parte y parte. */
  mode: z.enum(['save', 'card', 'mixed']).default('save'),
  /** Lo que ya tienes apartado para el viaje. */
  savedCents: positiveCents.default(0),
  /** Cuánto puedes apartar cada periodo (0 = que Fina lo calcule). */
  perPeriodCents: positiveCents.default(0),
  period: z.enum(['biweekly', 'monthly']).default('biweekly'),
  /** Tarjeta con la que se pagará la parte a crédito. */
  cardAccountId: z.string().nullable().default(null),
  /** Meses sin intereses (0 = sin MSI). */
  msiMonths: z.number().int().min(0).max(48).default(0),
  /** Sin MSI: cuánto abonarías al mes a la tarjeta. */
  payPerMonthCents: positiveCents.default(0),
  /** En modo mixto: porcentaje que se paga con tarjeta (0..100). */
  cardSharePct: z.number().int().min(0).max(100).default(50),
});
export type TripFunding = z.infer<typeof TripFundingSchema>;

export const TripSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(60),
  destination: z.string().max(80).default(''),
  icon: z.string().default('i:plane'),
  startDate: isoDate,
  endDate: isoDate,
  travelers: z.number().int().min(1).max(30).default(1),
  /** Moneda del destino (para convertir gastos). */
  currency: z.string().default('MXN'),
  /** Presupuesto por rubro (centavos MXN). */
  budget: z.record(z.string(), positiveCents).default({}),
  funding: TripFundingSchema.default(TripFundingSchema.parse({})),
  items: z.array(TripItemSchema).max(300).default([]),
  /** Los gastos hechos en las fechas del viaje se asignan solos. */
  autoAssign: z.boolean().default(true),
  /** Movimientos que el usuario dijo que NO son del viaje (para no volver a sugerirlos). */
  ignoredTxIds: z.array(z.string()).max(500).default([]),
  notes: z.string().max(1000).optional(),
  archived: z.boolean().default(false),
  createdAt: z.string(),
});
export type Trip = z.infer<typeof TripSchema>;

export const WISH_STATUSES = ['waiting', 'bought', 'skipped'] as const;
export type WishStatus = (typeof WISH_STATUSES)[number];

/**
 * Lista de deseos con espera: lo anotas, esperas unos días y luego decides.
 * Lo que decides no comprar cuenta en "Lo que no compré".
 */
export const WishSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(60),
  priceCents: positiveCents,
  /** Liga a la tienda (opcional). */
  link: z.string().max(300).optional(),
  note: z.string().max(300).optional(),
  /** Desde cuándo lo quieres ('YYYY-MM-DD'). */
  addedOn: isoDate,
  /** A partir de este día ya puedes decidir. */
  readyOn: isoDate,
  status: z.enum(WISH_STATUSES).default('waiting'),
  /** Día en que lo compraste o decidiste no comprarlo. */
  decidedOn: isoDate.optional(),
  /** Nació en "¿Me lo compro?" y decidiste que mejor no (sin pasar por la espera). */
  impulse: z.boolean().default(false),
  createdAt: z.string(),
});
export type Wish = z.infer<typeof WishSchema>;

export const HouseholdSchema = z.object({
  id: z.string(),
  name: z.string().max(60),
  members: z.array(z.string()),
  memberNames: z.record(z.string(), z.string()).default({}),
  /**
   * Cómo se organizan con el dinero:
   * equal = mitad y mitad · income = según lo que gana cada quien · custom = sus porcentajes ·
   * one_provider = una persona pone el dinero · pooled = todo es de los dos ·
   * fund = fondo común con aportaciones al mes.
   * En todos, lo personal sigue siendo de cada quien; solo se reparte lo marcado "de los dos".
   */
  splitMode: z.enum(['equal', 'income', 'custom', 'one_provider', 'pooled', 'fund']).default('equal'),
  /** Pesos por uid: porcentajes ('custom') o ingresos ('income'). */
  weights: z.record(z.string(), z.number()).default({}),
  /** 'one_provider': quién pone el dinero. */
  providerUid: z.string().optional(),
  /** 'one_provider': apoyo mensual que le da a la otra persona (informativo). */
  allowanceCents: positiveCents.optional(),
  /** 'fund': cuánto acordó aportar cada quien al mes. */
  fundTargets: z.record(z.string(), positiveCents).default({}),
  /**
   * El día a día: lo normal es que cada quien pague lo suyo ('mine') o que compartan todo
   * ('both'). Solo es lo que viene marcado al anotar; cada gasto se puede cambiar.
   */
  usualWhose: z.enum(['mine', 'both']).optional(),
  /** Si un día cambia: "hoy compartimos todo" o "hoy cada quien lo suyo". */
  dayWhose: z.object({ date: isoDate, whose: z.enum(['mine', 'both']) }).optional(),
  /** Pareja en un solo teléfono (sin cuenta): el hogar vive solo en este dispositivo. */
  local: z.boolean().optional(),
  /** Sin cuenta pero cada quien en su teléfono: aquí solo está lo tuyo y lo que anotes de los dos. */
  perPhone: z.boolean().optional(),
  createdBy: z.string(),
  createdAt: z.string(),
  joinCode: z.string().optional(),
});
export type Household = z.infer<typeof HouseholdSchema>;
export type DayWhose = 'mine' | 'both';

// ——————————————————— Mis hojas ———————————————————

export const TRACKER_MODES = ['sum', 'remaining', 'pending', 'balance', 'profit', 'compare', 'shared', 'checks'] as const;
export type TrackerMode = (typeof TRACKER_MODES)[number];
export const TRACKER_COLUMN_TYPES = ['text', 'money', 'date', 'check', 'person', 'choice', 'flow'] as const;

export const TrackerColumnSchema = z.object({
  id: z.string().max(40),
  name: z.string().min(1).max(40),
  type: z.enum(TRACKER_COLUMN_TYPES),
  options: z.array(z.string().max(40)).max(30).optional(),
});
export type TrackerColumn = z.infer<typeof TrackerColumnSchema>;

export const TrackerRowSchema = z.object({
  id: z.string().max(40),
  /** Valor por columna. Los montos van en centavos; 'in' / 'out' en "Entra o sale". */
  v: z.record(z.string().max(40), z.union([z.string().max(200), z.number(), z.boolean()])),
});
export type TrackerRow = z.infer<typeof TrackerRowSchema>;

/** Una hoja hecha a tu medida: tus columnas, tus renglones y qué calcula. */
export const TrackerSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(60),
  icon: z.string().max(40).default('i:note'),
  mode: z.enum(TRACKER_MODES).default('sum'),
  template: z.string().max(30).optional(),
  goalCents: positiveCents.optional(),
  people: z.array(z.string().max(40)).max(12).default([]),
  columns: z.array(TrackerColumnSchema).min(1).max(14),
  rows: z.array(TrackerRowSchema).max(400).default([]),
  /** Se ve en Inicio. */
  pinned: z.boolean().default(false),
  archived: z.boolean().default(false),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Tracker = z.infer<typeof TrackerSchema>;

/** Mapa nombre de colección → tipo de documento. */
export interface CollectionMap {
  accounts: Account;
  transactions: Transaction;
  categories: Category;
  rules: Rule;
  budgets: Budget;
  recurring: Recurring;
  goals: Goal;
  debts: Debt;
  installmentPlans: InstallmentPlan;
  loans: Loan;
  splits: Split;
  tandas: Tanda;
  investments: Investment;
  snapshots: Snapshot;
  cfdi: Cfdi;
  trips: Trip;
  wishes: Wish;
  payslips: Payslip;
  paySplits: PaySplit;
  cardPots: CardPot;
  trackers: Tracker;
}
export type CollectionName = keyof CollectionMap;

export const COLLECTIONS: CollectionName[] = [
  'accounts',
  'transactions',
  'categories',
  'rules',
  'budgets',
  'recurring',
  'goals',
  'debts',
  'installmentPlans',
  'loans',
  'splits',
  'tandas',
  'investments',
  'snapshots',
  'cfdi',
  'trips',
  'wishes',
  'payslips',
  'paySplits',
  'cardPots',
  'trackers',
];

/** Colecciones que se pueden compartir en el espacio del hogar (modo pareja). */
export const HOUSEHOLD_COLLECTIONS: CollectionName[] = [
  'accounts',
  'transactions',
  'budgets',
  'recurring',
  'goals',
  'installmentPlans',
  'trips',
];
