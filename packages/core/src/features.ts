import type { Level } from './schemas';

/**
 * Funciones de la app y en qué nivel aparecen. El nivel SOLO muestra u oculta:
 * los datos son los mismos y subir de nivel nunca pierde información.
 * `pro` queda listo para una futura versión de pago (hoy todo es gratis).
 */
export const FEATURES = {
  quickCapture: { level: 'basic', label: 'Captura rápida', pro: false },
  whatsapp: { level: 'basic', label: 'WhatsApp', pro: false },
  autoCategories: { level: 'basic', label: 'Categorías automáticas', pro: false },
  weeklySummary: { level: 'basic', label: 'Resumen semanal', pro: false },
  antExpenses: { level: 'basic', label: 'Gastos hormiga', pro: false },
  academy: { level: 'basic', label: 'Aprende', pro: false },
  assistant: { level: 'basic', label: 'Pregúntale a Fina', pro: false },
  accounts: { level: 'organized', label: 'Cuentas', pro: false },
  customCategories: { level: 'organized', label: 'Categorías personalizadas', pro: false },
  budgets: { level: 'organized', label: 'Presupuestos', pro: false },
  recurring: { level: 'organized', label: 'Recurrentes', pro: false },
  subscriptions: { level: 'organized', label: 'Detector de suscripciones', pro: false },
  goals: { level: 'organized', label: 'Metas de ahorro', pro: false },
  creditCards: { level: 'basic', label: 'Tus tarjetas', pro: false },
  installments: { level: 'organized', label: 'Meses sin intereses', pro: false },
  reports: { level: 'organized', label: 'Reportes', pro: false },
  import: { level: 'organized', label: 'Importar estados de cuenta', pro: false },
  export: { level: 'basic', label: 'Exportar', pro: false },
  calendar: { level: 'basic', label: 'Agenda de pagos', pro: false },
  zeroBudget: { level: 'expert', label: 'Presupuesto base cero', pro: false },
  debts: { level: 'expert', label: 'Deudas', pro: false },
  loans: { level: 'expert', label: 'Préstamos', pro: false },
  splits: { level: 'expert', label: 'Gastos compartidos', pro: false },
  tandas: { level: 'expert', label: 'Tandas', pro: false },
  investments: { level: 'expert', label: 'Inversiones', pro: false },
  netWorth: { level: 'expert', label: 'Patrimonio', pro: false },
  projection: { level: 'expert', label: 'Proyección', pro: false },
  rules: { level: 'expert', label: 'Reglas automáticas', pro: false },
  reconciliation: { level: 'expert', label: 'Conciliación', pro: false },
  multiCurrency: { level: 'expert', label: 'Multimoneda', pro: false },
  sat: { level: 'expert', label: 'Impuestos y CFDI', pro: true },
  household: { level: 'basic', label: 'Modo pareja / familia', pro: true },
  emergencyFund: { level: 'organized', label: 'Fondo de emergencia', pro: false },
  health: { level: 'organized', label: 'Salud financiera', pro: false },
  trips: { level: 'basic', label: 'Viajes', pro: false },
  payments: { level: 'basic', label: 'Pagos pendientes', pro: false },
  financing: { level: 'basic', label: 'Compras a plazos', pro: false },
  income: { level: 'basic', label: 'Tus ingresos', pro: false },
  wishlist: { level: 'basic', label: 'Lista de deseos', pro: false },
  autoSave: { level: 'organized', label: 'Ahorro automático', pro: false },
  chargeAlerts: { level: 'basic', label: 'Aviso de cobros raros', pro: false },
  warranties: { level: 'basic', label: 'Garantías y tickets', pro: false },
  tags: { level: 'basic', label: 'Gastos por persona o cosa', pro: false },
  payroll: { level: 'basic', label: 'Recibo de nómina', pro: false },
  trackers: { level: 'basic', label: 'Mis hojas', pro: false },
  paySplit: { level: 'basic', label: 'Reparte tu quincena', pro: false },
} as const satisfies Record<string, { level: Level; label: string; pro: boolean }>;

export type FeatureId = keyof typeof FEATURES;

const RANK: Record<Level, number> = { basic: 0, organized: 1, expert: 2 };

export function levelAtLeast(level: Level, min: Level): boolean {
  return RANK[level] >= RANK[min];
}

export function isFeatureVisible(level: Level, feature: FeatureId): boolean {
  return levelAtLeast(level, FEATURES[feature].level);
}

/** Interruptor general de la versión Pro (apagado: todo gratis). */
export const PRO_ENFORCED = false;

export function canUse(feature: FeatureId, plan: 'free' | 'pro' = 'free'): boolean {
  if (!PRO_ENFORCED) return true;
  return !FEATURES[feature].pro || plan === 'pro';
}

export const LEVEL_INFO: Record<Level, { label: string; tagline: string; description: string }> = {
  basic: {
    label: 'Básico',
    tagline: 'Solo quiero saber en qué se me va.',
    description: 'Anota gastos en una línea y ve cuánto llevas en el mes. Sin cuentas ni presupuestos que configurar.',
  },
  organized: {
    label: 'Organizado',
    tagline: 'Quiero presupuestos y no pasarme.',
    description: 'Cuentas, tarjetas con fecha de corte, MSI, presupuestos, metas, recurrentes y reportes.',
  },
  expert: {
    label: 'Experto',
    tagline: 'Quiero control total.',
    description: 'Base cero/sobres, deudas, tandas, inversiones, patrimonio, proyección, reglas y SAT.',
  },
};

/** Explicación larga de cada nivel (pantalla "¿Qué incluye cada nivel?"). */
export const LEVEL_DETAILS: Record<
  Level,
  {
    forWho: string;
    time: string;
    youGet: string[];
    examples: string[];
    budget: string;
    up?: string;
    down?: string;
  }
> = {
  basic: {
    forWho:
      'Para empezar: si nunca has llevado tus cuentas o lo dejaste a medias. Estudiantes, primer trabajo o quien solo quiere ver en qué se le va el dinero.',
    time: 'Un minuto al día: anotas lo que pagas en una línea, por ejemplo “uber 85”.',
    youGet: [
      'Anotar en una línea, con formulario, por voz o por WhatsApp',
      'Cuánto llevas utilizado en el mes y en qué',
      'Gastos hormiga y resumen de la semana',
      'Pagos pendientes, tus tarjetas, compras a plazos, tus ingresos y tu recibo de nómina',
      'Reparte tu quincena en conceptos: ahorro, lo de mamá, tus gastos, inversión, viajes y otros',
      'Mis hojas: tablas a tu medida (pagos de un viaje, casa entre varios, tu ventita…)',
      'Lista de deseos con espera y lo que no utilizaste',
      'Viajes y lecciones cortas en Aprende',
    ],
    examples: [
      'Ana, estudiante: anota pasajes y antojos y descubre que el café se lleva $600 al mes.',
      'Luis, primer trabajo: quiere saber a dónde se va la quincena sin configurar nada.',
    ],
    budget: 'No necesitas presupuesto. Si quieres uno, préndelo abajo en “Funciones a tu gusto”.',
    up: 'Sube a Organizado cuando ya anotes casi todo por un par de semanas y quieras ponerte límites.',
  },
  organized: {
    forWho:
      'Si ya sabes en qué se te va y quieres ponerte límites: tienes sueldo, tarjeta de crédito o gastos fijos cada mes.',
    time: 'Cinco minutos a la semana: revisas tu presupuesto y lo que toca pagar.',
    youGet: [
      'Cuentas y tarjetas con fecha de corte, fecha de pago y meses sin intereses',
      'Presupuesto con topes por categoría o por porcentajes (50/30/20 o el tuyo)',
      'Recurrentes y suscripciones',
      'Metas de ahorro, fondo de emergencia y ahorro automático (págate primero, redondeo)',
      'Reportes, salud financiera e importar estados de cuenta',
    ],
    examples: [
      'Carla, con sueldo y tarjeta: sabe cuánto tiene disponible en la tarjeta sin pasarse del pago.',
      'Jorge y su familia: le ponen tope al súper y a las salidas, y apartan para las vacaciones.',
    ],
    budget: 'Eliges cómo repartir: topes por categoría o porcentajes (50/30/20, 70/20/10, págate primero o los tuyos).',
    up: 'Sube a Experto si tienes deudas que quieres liquidar, tandas, inversiones o un negocio.',
    down: 'Baja a Básico si sientes que es demasiado; no pierdes nada.',
  },
  expert: {
    forWho:
      'Si quieres control total: deudas que quieres liquidar, inversiones, tandas, préstamos a otros, negocio o impuestos.',
    time: 'Unos 15 minutos a la semana: cuadras tus cuentas y revisas tu plan.',
    youGet: [
      'Presupuesto base cero (sobres): cada peso con un trabajo',
      'Plan para salir de deudas y ver en qué mes quedas libre',
      'Préstamos a personas, gastos compartidos y tandas',
      'Inversiones, patrimonio y proyección a futuro',
      'Reglas automáticas, conciliación, varias monedas y SAT',
    ],
    examples: [
      'Marco, con negocio: separa los gastos del negocio, ve su patrimonio y sus deducibles.',
      'Sofía, con tres tarjetas: arma su plan para salir de deudas y ve en qué mes queda libre.',
    ],
    budget: 'Todas las formas de repartir, incluida base cero (sobres).',
    down: 'Baja a Organizado si no usas estas herramientas; tus datos se quedan.',
  },
};

/** Qué hace cada función, en una línea. */
export const FEATURE_HINTS: Record<FeatureId, string> = {
  quickCapture: 'Anotar gastos en una línea.',
  whatsapp: 'Anotar y preguntar por WhatsApp.',
  autoCategories: 'La categoría se pone sola.',
  weeklySummary: 'Cómo te fue en la semana.',
  antExpenses: 'Los gastos chiquitos que suman mucho.',
  academy: 'Lecciones cortas para tu dinero.',
  assistant: 'Pregúntale a Fina cuánto llevas o en qué se te va.',
  accounts: 'Efectivo, débito, ahorro e inversión por separado.',
  customCategories: 'Tus propias categorías e íconos.',
  budgets: 'Topes por categoría o porcentajes como 50/30/20.',
  recurring: 'Lo que pagas o te pagan cada mes.',
  subscriptions: 'Encuentra suscripciones que se repiten.',
  goals: 'Junta para algo: viaje, carro, colchón.',
  creditCards: 'Fecha de corte, pago y meses sin intereses.',
  installments: 'Lo que compraste a meses sin intereses.',
  reports: 'Gráficas por mes y por categoría.',
  import: 'Sube tu estado de cuenta del banco.',
  export: 'Descarga tus datos en Excel.',
  calendar: 'Escribe “pagar luz 500 el 15” y queda en tu calendario.',
  zeroBudget: 'Base cero: cada peso con un trabajo (sobres).',
  debts: 'Plan para salir de deudas.',
  loans: 'Lo que prestas o te prestan.',
  splits: 'Dividir gastos con otras personas.',
  tandas: 'Tus tandas: cuándo pagas y cuándo te toca.',
  investments: 'CETES, fondos, acciones y más.',
  netWorth: 'Lo que tienes menos lo que debes.',
  projection: 'Cómo vas a estar en los próximos meses.',
  rules: 'Reglas para categorizar solo.',
  reconciliation: 'Cuadrar tus cuentas con el banco.',
  multiCurrency: 'Dólares y otras monedas.',
  sat: 'Deducibles y facturas (CFDI).',
  household: 'Compartir con tu pareja o familia.',
  emergencyFund: 'Tu colchón para imprevistos.',
  health: 'Tu calificación de salud financiera.',
  trips: 'Gastos de un viaje, aparte.',
  payments: 'Lo que tienes que pagar pronto.',
  financing: 'Carro, casa o compu a plazos.',
  income: 'Tus sueldos, negocios y lo que te dan.',
  wishlist: 'Espera unos días antes de comprar y ve lo que no utilizaste.',
  autoSave: 'Págate primero, alcancía de redondeo y lo que te sobró del mes.',
  chargeAlerts: 'Te aviso si algo subió de precio, te cobraron doble o hay un cargo nuevo.',
  warranties: 'Foto del ticket y hasta cuándo dura la garantía.',
  tags: 'Cuánto se va en el coche, la mascota, mamá o cada hijo.',
  payroll: 'Sube el XML de tu recibo: qué te descuentan, qué cambió y tu año.',
  trackers: 'Tablas a tu medida, como en Excel, con las cuentas ya hechas.',
  paySplit: 'Divide cada pago en conceptos: ahorro, lo de mamá, tus gastos, inversión, viajes y otros.',
};

// ── Funciones a tu gusto ─────────────────────────────────────────────────────

/** Lo que prendiste o apagaste a mano: { budgets: true, tandas: false }. */
export type FeatureOverrides = Record<string, boolean>;

/** Siempre prendidas (sin esto la app no sirve). */
export const ALWAYS_ON: FeatureId[] = ['quickCapture'];

/**
 * ¿Está prendida esta función? Lo que tú elegiste gana; si no elegiste nada,
 * va según tu nivel.
 */
export function featureOn(level: Level, feature: FeatureId, overrides?: FeatureOverrides): boolean {
  if (ALWAYS_ON.includes(feature)) return true;
  const mine = overrides?.[feature];
  return typeof mine === 'boolean' ? mine : isFeatureVisible(level, feature);
}

/** Prende o apaga una función. Si queda igual que tu nivel, se borra el cambio. */
export function withOverride(
  level: Level,
  overrides: FeatureOverrides,
  feature: FeatureId,
  on: boolean,
): FeatureOverrides {
  const next = { ...overrides };
  if (on === isFeatureVisible(level, feature)) delete next[feature];
  else next[feature] = on;
  return next;
}

/** Qué prendiste de más y qué apagaste, comparado con tu nivel. */
export function overrideSummary(
  level: Level,
  overrides: FeatureOverrides,
): { added: FeatureId[]; removed: FeatureId[] } {
  const added: FeatureId[] = [];
  const removed: FeatureId[] = [];
  for (const f of Object.keys(FEATURES) as FeatureId[]) {
    const base = isFeatureVisible(level, f);
    const on = featureOn(level, f, overrides);
    if (on && !base) added.push(f);
    if (!on && base) removed.push(f);
  }
  return { added, removed };
}

/** Las funciones que trae cada nivel (solo las nuevas de ese nivel). */
export function featuresOfLevel(level: Level): FeatureId[] {
  return (Object.keys(FEATURES) as FeatureId[]).filter((f) => FEATURES[f].level === level);
}
