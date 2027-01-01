import { featureOn, type FeatureId } from './features';
import type { HomeSectionId } from './home';
import { HOME_SECTIONS } from './home';
import type { Level, Settings } from './schemas';

// ——————————————————— Tu Fina a tu modo ———————————————————

/** Números que puedes poner en Inicio. */
export const METRICS = {
  available: 'Lo que tengo',
  perDay: 'Disponible al día',
  spentToday: 'Utilizado hoy',
  spentWeek: 'Utilizado en 7 días',
  spentMonth: 'Utilizado este mes',
  earnedMonth: 'Me entró este mes',
  cards: 'Debo en tarjetas',
  othersOwe: 'Me deben de mis tarjetas',
  dueSoon: 'Por pagar en 30 días',
  invested: 'Invertido',
  saved: 'En mis metas',
  netWorth: 'Tengo menos debo',
} as const;
/** Las palabras del resumen de Inicio. */
export const HOME_WORDS = { have: 'Tienes hoy', in: 'Te entró', out: 'Utilizado', owe: 'Debes' } as const;
export type MetricId = keyof typeof METRICS;
export const isMetric = (id: string): id is MetricId => Object.hasOwn(METRICS, id);

/** Lo que puede ir en los dos lugares libres de la barra. */
export const NAV_CHOICES: Array<{ to: string; label: string; icon: string; feature?: FeatureId }> = [
  { to: '/movimientos', label: 'Movimientos', icon: 'i:layers' },
  { to: '/pagos', label: 'Pagos', icon: 'i:calendarClock', feature: 'payments' },
  { to: '/presupuesto', label: 'Presupuesto', icon: 'i:piggy', feature: 'budgets' },
  { to: '/tarjetas', label: 'Tarjetas', icon: 'i:card', feature: 'creditCards' },
  { to: '/tarjetas/quien-debe', label: 'Quién debe', icon: 'i:people', feature: 'creditCards' },
  { to: '/hojas', label: 'Mis hojas', icon: 'i:note', feature: 'trackers' },
  { to: '/bancos', label: 'Bancos', icon: 'i:bank' },
  { to: '/reparto', label: 'Reparto', icon: 'i:chartPie', feature: 'paySplit' },
  { to: '/inversiones', label: 'Inversiones', icon: 'i:chartLine', feature: 'investments' },
  { to: '/metas', label: 'Metas', icon: 'i:target', feature: 'goals' },
  { to: '/viajes', label: 'Viajes', icon: 'i:luggage', feature: 'trips' },
  { to: '/calendario', label: 'Agenda', icon: 'i:calendar', feature: 'calendar' },
  { to: '/reportes', label: 'Reportes', icon: 'i:chartColumn', feature: 'reports' },
];

export type StyleId = 'original' | 'sheet' | 'cards' | 'couple' | 'invest' | 'business' | 'calm' | 'different';

export interface AppStyle {
  id: StyleId;
  label: string;
  hint: string;
  icon: string;
  /** Lo que va arriba en Inicio, en orden; lo demás queda debajo. */
  top: HomeSectionId[];
  hide: HomeSectionId[];
  nav: string[];
  shortcuts: string[];
  metrics: MetricId[];
  periodView: Settings['periodView'];
  density: Settings['density'];
  features: FeatureId[];
  /** Cómo se llama cada sección en este estilo. */
  labels?: Record<string, string>;
  /** Qué partes de las tarjetas se ven. */
  cardParts?: string[];
}

const style = (s: Partial<AppStyle> & Pick<AppStyle, 'id' | 'label' | 'hint' | 'icon'>): AppStyle => ({
  top: [],
  hide: [],
  nav: [],
  shortcuts: [],
  metrics: [],
  periodView: 'month',
  density: 'cozy',
  features: [],
  ...s,
});

export const APP_STYLES: AppStyle[] = [
  style({ id: 'original', label: 'Como viene', hint: 'Un poco de todo, según tu nivel.', icon: 'i:layers' }),
  style({
    id: 'sheet',
    label: 'Como mi Excel',
    hint: 'Por quincena, compacto, con tus hojas y tus bancos a la mano.',
    icon: 'i:note',
    top: ['numbers', 'capture', 'sheets', 'metrics', 'shortcuts', 'recent'],
    hide: ['nextStep', 'ant', 'assistant'],
    nav: ['/movimientos', '/hojas'],
    shortcuts: ['/bancos', '/tarjetas/quien-debe', '/quincenas', '/importar'],
    metrics: ['available', 'cards', 'invested', 'netWorth'],
    periodView: 'quincena',
    density: 'compact',
    features: ['trackers', 'investments', 'netWorth', 'accounts', 'import'],
  }),
  style({
    id: 'cards',
    label: 'Mis tarjetas primero',
    hint: 'Cuánto debes, cuándo pagas y de quién es cada compra.',
    icon: 'i:card',
    top: ['numbers', 'capture', 'metrics', 'shortcuts', 'alerts'],
    hide: ['ant'],
    nav: ['/tarjetas', '/calendario'],
    shortcuts: ['/tarjetas/quien-debe', '/debes', '/movimientos', '/pagos'],
    metrics: ['cards', 'othersOwe', 'dueSoon', 'available'],
    features: ['creditCards', 'installments', 'payments', 'calendar'],
  }),
  style({
    id: 'couple',
    label: 'En pareja',
    hint: 'Lo de los dos arriba: quién pagó, quién debe y qué sigue.',
    icon: 'i:heart',
    top: ['numbers', 'capture', 'couple', 'shortcuts', 'sheets', 'trip'],
    hide: ['nextStep', 'ant'],
    nav: ['/movimientos', '/tarjetas/quien-debe'],
    shortcuts: ['/hogar/juntos', '/hogar', '/viajes', '/hojas'],
    metrics: ['cards', 'othersOwe'],
    features: ['household', 'trips', 'trackers', 'creditCards'],
  }),
  style({
    id: 'invest',
    label: 'Ahorrar e invertir',
    hint: 'Tus inversiones, metas y lo que apartas de cada pago.',
    icon: 'i:chartLine',
    top: ['numbers', 'metrics', 'capture', 'savings', 'shortcuts'],
    hide: ['ant'],
    nav: ['/inversiones', '/metas'],
    shortcuts: ['/reparto', '/patrimonio', '/herramientas/invertir', '/movimientos'],
    metrics: ['invested', 'saved', 'netWorth', 'available'],
    features: ['investments', 'goals', 'netWorth', 'paySplit', 'autoSave'],
  }),
  style({
    id: 'business',
    label: 'Mi negocito',
    hint: 'Lo que entra, lo que te deben y la ganancia de lo que vendes.',
    icon: 'i:store',
    top: ['numbers', 'capture', 'sheets', 'metrics', 'shortcuts'],
    hide: ['ant', 'nextStep'],
    nav: ['/movimientos', '/hojas'],
    shortcuts: ['/ingresos', '/personas', '/pagos', '/etiquetas'],
    metrics: ['earnedMonth', 'spentMonth', 'dueSoon', 'available'],
    features: ['trackers', 'income', 'loans', 'tags', 'payments'],
  }),
  style({
    id: 'calm',
    label: 'Solo lo esencial',
    hint: 'Anotar, cuánto queda por día y tus últimos movimientos.',
    icon: 'i:check',
    top: ['numbers', 'capture', 'perDay', 'recent'],
    hide: ['metrics', 'shortcuts', 'savings', 'nextStep', 'couple', 'trip', 'sheets', 'topCategories', 'ant', 'assistant'],
    nav: ['/movimientos', '/calendario'],
  }),
  style({
    id: 'different',
    label: 'Diferente',
    hint: 'Como en un Excel: por quincena, tus hojas y de quién es cada parte de las tarjetas.',
    icon: 'i:sliders',
    top: ['numbers', 'capture', 'metrics', 'shortcuts', 'sheets', 'alerts', 'perDay', 'recent', 'couple', 'trip', 'savings'],
    hide: ['nextStep', 'ant', 'assistant', 'topCategories'],
    nav: ['/movimientos', '/tarjetas/quien-debe'],
    shortcuts: ['/hojas', '/bancos', '/quincenas', '/mes-a-mes'],
    metrics: ['spentMonth', 'cards', 'othersOwe', 'dueSoon'],
    periodView: 'quincena',
    density: 'compact',
    features: ['trackers', 'creditCards', 'accounts', 'reports'],
    labels: { '/tarjetas/quien-debe': 'Pagos TDC', '/hojas': 'Mis Excel', '/mes-a-mes': 'Resumen del año' },
    cardParts: ['where', 'people', 'pots', 'cards'],
  }),
];

const DIFFERENT = APP_STYLES.find((s) => s.id === 'different')!;

/** "Diferente" es el nivel Experto acomodado a la manera de un Excel. */
export const DIFFERENT_LEVEL = {
  label: 'Diferente',
  tagline: 'Quiero llevarlo como en mi Excel.',
  description:
    'Por quincena, con tus hojas a la mano, el resumen del año y de quién es cada parte de tus tarjetas. Con las mismas funciones que Experto.',
};

export const isDifferent = (level: Level, style: string | undefined) => level === 'expert' && style === 'different';

/** Elegir un nivel, contando "Diferente". Al salir de él, Inicio vuelve a como viene. */
export function levelPatch(
  choice: Level | 'different',
  settings: Pick<Settings, 'featureOverrides'> & Partial<Pick<Settings, 'style' | 'labels'>>,
): { level: Level; settings: Partial<Settings> | null } {
  if (choice === 'different') {
    const on = (f: FeatureId) => featureOn('expert', f, settings.featureOverrides);
    return { level: 'expert', settings: applyStyle('different', settings, on) };
  }
  return { level: choice, settings: settings.style === 'different' ? applyStyle('original', settings, () => true) : null };
}

/** Lo que cambia en tus ajustes al elegir un estilo. Tus datos no se tocan. */
export function applyStyle(
  id: StyleId,
  settings: Pick<Settings, 'featureOverrides'> & Partial<Pick<Settings, 'style' | 'labels'>>,
  isOn: (feature: FeatureId) => boolean,
): Partial<Settings> {
  const s = APP_STYLES.find((x) => x.id === id) ?? APP_STYLES[0]!;
  const overrides = { ...settings.featureOverrides };
  for (const f of s.features) if (!isOn(f)) overrides[f] = true;
  // Los nombres de "Diferente" entran y salen con él; los que tú pusiste se quedan.
  const labels = { ...settings.labels };
  if (settings.style === 'different' && s.id !== 'different')
    for (const [to, name] of Object.entries(DIFFERENT.labels ?? {})) if (labels[to] === name) delete labels[to];
  for (const [to, name] of Object.entries(s.labels ?? {})) labels[to] ??= name;
  return {
    ...(s.labels || settings.style === 'different' ? { labels, cardParts: [...(s.cardParts ?? [])] } : {}),
    style: s.id,
    simpleMode: false,
    home: {
      order: s.top.length ? [...s.top, ...HOME_SECTIONS.filter((x) => !s.top.includes(x))] : [],
      hidden: [...s.hide],
    },
    nav: [...s.nav],
    shortcuts: [...s.shortcuts],
    metrics: [...s.metrics],
    periodView: s.periodView,
    density: s.density,
    featureOverrides: overrides,
  };
}
