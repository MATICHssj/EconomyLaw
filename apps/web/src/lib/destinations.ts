import { NAV_CHOICES, type FeatureId } from '@fina/core';
import { useFeatures } from '@/lib/features';
import { useData } from '@/stores/data';

export interface Tile {
  to: string;
  emoji: string;
  label: string;
  feature?: FeatureId;
  /** Otras palabras con las que se puede buscar. */
  keywords?: string;
}

export const SECTIONS: Array<{ title: string; tiles: Tile[] }> = [
  {
    title: 'Tu dinero',
    tiles: [
      { to: '/pagos', emoji: 'i:calendarClock', label: 'Pagos pendientes', feature: 'payments' },
      { to: '/ingresos', emoji: 'i:salary', label: 'Tus ingresos', feature: 'income' },
      {
        to: '/reparto',
        emoji: 'i:chartPie',
        label: 'Reparte tu quincena',
        feature: 'paySplit',
        keywords:
          'repartir dividir conceptos sobres quincena pago mamá ahorro inversión viajes otros',
      },
      {
        to: '/nomina',
        emoji: 'i:payslip',
        label: 'Recibo de nómina',
        feature: 'payroll',
        keywords: 'xml cfdi isr imss sueldo descuentos aguinaldo',
      },
      {
        to: '/debes',
        emoji: 'i:card',
        label: 'Lo que debes (meses y plazos)',
        feature: 'financing',
      },
      {
        to: '/hojas',
        emoji: 'i:note',
        label: 'Mis hojas',
        feature: 'trackers',
        keywords:
          'excel tabla lista hoja pagos remodelación casa entre varios compras hospedaje venta ganancia invitados hábitos cooperación escenarios con renta sin renta me deben debo',
      },
      { to: '/viajes', emoji: 'i:luggage', label: 'Viajes', feature: 'trips' },
      { to: '/cuentas', emoji: '🏦', label: 'Cuentas', feature: 'accounts' },
      {
        to: '/bancos',
        emoji: 'i:transfer',
        label: 'Tus bancos y traspasos',
        feature: 'accounts',
        keywords:
          'bancos apps panel dash traspasos mover dinero transferencias entre cuentas retiro cajero',
      },
      { to: '/tarjetas', emoji: '💳', label: 'Tus tarjetas y MSI', feature: 'creditCards' },
      {
        to: '/tarjetas/quien-debe',
        emoji: 'i:people',
        label: '¿Quién debe qué en tus tarjetas?',
        feature: 'creditCards',
        keywords:
          'repartir tarjeta saldo pareja hijo familia abono viaje proyecto diferidos cuadrar',
      },
      {
        to: '/plazos',
        emoji: 'i:car',
        label: 'Compras a plazos (auto, casa…)',
        feature: 'financing',
      },
      { to: '/presupuesto', emoji: '🐷', label: 'Presupuesto', feature: 'budgets' },
      {
        to: '/recurrentes',
        emoji: '🔁',
        label: 'Recurrentes y suscripciones',
        feature: 'recurring',
      },
      { to: '/metas', emoji: '🎯', label: 'Metas de ahorro', feature: 'goals' },
      {
        to: '/ahorro',
        emoji: 'i:piggy',
        label: 'Ahorro automático',
        feature: 'autoSave',
        keywords: 'págate primero alcancía redondeo sobró sobrante',
      },
      {
        to: '/deseos',
        emoji: 'i:gift',
        label: 'Lista de deseos',
        feature: 'wishlist',
        keywords: 'lo que no gasté esperar antojo compras',
      },
      {
        to: '/cobros',
        emoji: 'i:alert',
        label: 'Cobros raros',
        feature: 'chargeAlerts',
        keywords: 'cobro doble fraude cargo desconocido subió precio aclaración',
      },
      {
        to: '/quincenas',
        emoji: 'i:calendar',
        label: 'Por quincena',
        keywords: 'quincena semana nómina pago a pago 15 días',
      },
      {
        to: '/etiquetas',
        emoji: 'i:tag',
        label: 'Por persona o cosa',
        feature: 'tags',
        keywords: 'etiquetas coche perro mamá hijo #',
      },
      {
        to: '/garantias',
        emoji: 'i:receipt',
        label: 'Garantías y tickets',
        feature: 'warranties',
        keywords: 'ticket factura foto garantía',
      },
      {
        to: '/mes-a-mes',
        emoji: 'i:chartColumn',
        label: 'Mes a mes',
        feature: 'reports',
        keywords: 'tabla excel año meses categorías comparar computadora',
      },
      {
        to: '/comparar',
        emoji: 'i:chartColumn',
        label: 'Comparar meses',
        feature: 'reports',
        keywords: 'comparar qué cambió subió bajó diferencia mes contra mes',
      },
      {
        to: '/tu-anio',
        emoji: 'i:chartColumn',
        label: 'Tu año en números',
        feature: 'reports',
        keywords: 'resumen anual año cierre 2026 2027 comparar meses promedio',
      },
      {
        to: '/pegar',
        emoji: 'i:note',
        label: 'Pegar varios',
        keywords: 'copiar pegar excel notas chat lista muchos movimientos juntos masivo',
      },
      {
        to: '/completar',
        emoji: 'i:check',
        label: 'Completar lo que falta',
        keywords: 'sin categoría por revisar clasificar pendientes datos',
      },
      { to: '/reportes', emoji: '📊', label: 'Reportes', feature: 'reports' },
      {
        to: '/calendario',
        emoji: '🗓️',
        label: 'Agenda',
        feature: 'calendar',
        keywords: 'calendario recordatorio pendiente pagar fecha día',
      },
      { to: '/salud', emoji: '❤️', label: 'Salud financiera', feature: 'health' },
    ],
  },
  {
    title: 'Control total',
    tiles: [
      { to: '/deudas', emoji: '⛓️', label: 'Salir de deudas', feature: 'debts' },
      { to: '/personas', emoji: '🤝', label: 'Préstamos y compartidos', feature: 'loans' },
      { to: '/tandas', emoji: '🫙', label: 'Tandas', feature: 'tandas' },
      { to: '/inversiones', emoji: '📈', label: 'Inversiones', feature: 'investments' },
      { to: '/patrimonio', emoji: '🏛️', label: 'Patrimonio', feature: 'netWorth' },
      { to: '/proyeccion', emoji: '🔮', label: 'Proyección', feature: 'projection' },
      { to: '/sat', emoji: '🧾', label: 'SAT y deducibles', feature: 'sat' },
      { to: '/reglas', emoji: '⚙️', label: 'Reglas automáticas', feature: 'rules' },
    ],
  },
  {
    title: 'Conecta',
    tiles: [
      { to: '/whatsapp', emoji: '💬', label: 'WhatsApp', feature: 'whatsapp' },
      {
        to: '/hogar',
        emoji: '💑',
        label: 'Pareja / familia',
        feature: 'household',
        keywords:
          'pareja familia hogar casa compartir compartimos cada quien lo suyo esposa esposo novia novio',
      },
      {
        to: '/hogar/juntos',
        emoji: 'i:people',
        label: 'Yo, mi pareja y los dos',
        feature: 'household',
        keywords: 'cuánto gasta cada uno juntos combinar panorama pareja',
      },
      {
        to: '/importar',
        emoji: '📥',
        label: 'Importar banco o tu Excel',
        feature: 'import',
        keywords: 'estado de cuenta excel hoja control gastos csv',
      },
      { to: '/asistente', emoji: '✨', label: 'Pregúntale a Fina', feature: 'assistant' },
    ],
  },
  {
    title: 'Herramientas',
    tiles: [
      { to: '/herramientas/gasolina', emoji: 'i:gas', label: 'Gasolina: ¿cuánto me dura?' },
      { to: '/herramientas/dividir', emoji: 'i:people', label: 'Dividir la cuenta' },
      { to: '/herramientas/aguinaldo', emoji: 'i:gift', label: 'Mi aguinaldo' },
      { to: '/herramientas/msi', emoji: 'i:card', label: '¿MSI o de contado?' },
      {
        to: '/herramientas/me-lo-compro',
        emoji: 'i:bag',
        label: '¿Me lo compro?',
        keywords: 'me alcanza comprar antojo',
      },
      {
        to: '/herramientas/invertir',
        emoji: 'i:chartLine',
        label: '¿Cuánto junto si invierto?',
        keywords: 'interés simple compuesto calculadora inversión retiro mensualidad rendimiento',
      },
      {
        to: '/herramientas/plazo',
        emoji: 'i:coins',
        label: 'Inversión a plazo: ¿cuánto me queda?',
        keywords: 'pagaré cetes plazo fijo días tasa retención isr impuesto rendimiento neto',
      },
      {
        to: '/herramientas/afore',
        emoji: 'i:sprout',
        label: 'Mi retiro (Afore)',
        keywords: 'pensión jubilación retiro afore',
      },
    ],
  },
  {
    title: 'Aprende y configura',
    tiles: [
      { to: '/aprende', emoji: '🎓', label: 'Aprende', feature: 'academy' },
      { to: '/niveles', emoji: 'i:layers', label: 'Niveles y funciones' },
      {
        to: '/a-tu-modo',
        emoji: 'i:sparkles',
        label: 'Fina a tu modo',
        keywords:
          'personalizar estilo tema color barra botones nombres atajos números compacto excel pareja tarjetas negocio',
      },
      {
        to: '/inicio-a-tu-gusto',
        emoji: 'i:sliders',
        label: 'Inicio a tu gusto',
        keywords: 'modo sencillo letras grandes acomodar ordenar ocultar widget',
      },
      { to: '/categorias', emoji: '🏷️', label: 'Categorías e íconos' },
      { to: '/ajustes', emoji: '⚙️', label: 'Ajustes' },
      { to: '/instalar', emoji: '📲', label: 'Instalar la app' },
    ],
  },
];

export const DESTINATIONS: Tile[] = SECTIONS.flatMap((s) => s.tiles);

/** Cómo le dices tú a esta pantalla (o su nombre normal). */
export function useLabels(): (to: string, fallback: string) => string {
  const labels = useData((s) => s.settings.labels);
  return (to, fallback) => labels[to] || fallback;
}

const CONFIG = SECTIONS.find((s) => s.title === 'Aprende y configura')?.tiles ?? [];

/** Nombre normal de una pantalla que se puede personalizar (las de ajustes no). */
export function screenName(to: string): string | undefined {
  if (CONFIG.some((t) => t.to === to)) return undefined;
  return (DESTINATIONS.find((d) => d.to === to) ?? NAV_CHOICES.find((c) => c.to === to))?.label;
}

/** ¿Esta pantalla existe y su función está prendida? */
export function screenReady(to: string, on: (f: FeatureId) => boolean): boolean {
  const d = DESTINATIONS.find((x) => x.to === to) ?? NAV_CHOICES.find((x) => x.to === to);
  return !!d && !!screenName(to) && (!d.feature || on(d.feature));
}

/** Los dos botones libres de la barra de abajo y todo lo que se puede poner ahí. */
export function useNavNow(): { now: string[]; choices: string[] } {
  const nav = useData((s) => s.settings.nav);
  const on = useFeatures();
  const choices = NAV_CHOICES.filter((c) => !c.feature || on(c.feature)).map((c) => c.to);
  const usual = ['/movimientos', on('calendar') ? '/calendario' : '/pagos'];
  const mine = nav.filter((to) => choices.includes(to));
  return { now: [...mine, ...usual.filter((u) => !mine.includes(u))].slice(0, 2), choices };
}
