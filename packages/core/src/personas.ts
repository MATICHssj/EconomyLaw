import { WEEKDAYS_ES, weekday, type ISODate, type PaydaySchedule } from './dates';
import type { Category, Level } from './schemas';

/**
 * Tipos de persona: cambian ejemplos, preguntas y categorías para que la app
 * hable el idioma de cada quien (a un estudiante "le dan su domingo", a un
 * trabajador "le cae la quincena").
 */
export const PERSONAS = ['student', 'employee', 'freelance', 'business', 'home', 'retired'] as const;
export type Persona = (typeof PERSONAS)[number];

export interface PersonaInfo {
  label: string;
  description: string;
  /** Ícono de línea ('i:nombre'). */
  icon: string;
  suggestedLevel: Level;
  payday: PaydaySchedule;
  /** Pregunta del paso "¿Cuándo te pagan?". */
  paydayQuestion: string;
  /** Etiqueta del ingreso mensual. */
  incomeLabel: string;
  /** Cómo le dices a tu próximo ingreso: "hasta tu pago", "hasta que te vuelvan a dar"… */
  nextMoney: string;
  /** Ejemplos para anotar (los primeros se muestran en la captura). */
  examples: string[];
  /** Lecciones de Aprende recomendadas. */
  lessons: string[];
}

export const PERSONA_INFO: Record<Persona, PersonaInfo> = {
  student: {
    label: 'Estudiante',
    description: 'Me dan dinero (domingo, beca) o trabajo medio tiempo.',
    icon: 'i:school',
    suggestedLevel: 'basic',
    payday: { type: 'weekly', days: [1] },
    paydayQuestion: '¿Cada cuándo te dan tu dinero?',
    incomeLabel: '¿Cuánto te dan al mes, más o menos? (domingo, beca o trabajo)',
    nextMoney: 'hasta que te vuelvan a dar',
    examples: ['lonche 45', 'copias 12', 'camión 11', 'me dieron 500 de domingo', 'beca 1900', 'tenis 900 #meta'],
    lessons: ['domingo-rinde', 'meta-estudiante', 'primera-cuenta', 'hormiga', 'fraudes'],
  },
  employee: {
    label: 'Trabajo con sueldo',
    description: 'Me pagan por quincena, semana o mes.',
    icon: 'i:salary',
    suggestedLevel: 'organized',
    payday: { type: 'biweekly', days: [15, 30] },
    paydayQuestion: '¿Cuándo te pagan?',
    incomeLabel: '¿Cuánto ganas al mes, más o menos? (opcional)',
    nextMoney: 'hasta tu pago',
    examples: ['galleta 30', 'uber 85', '+15000 quincena', 'súper 1,250', 'netflix 299 cada mes'],
    lessons: ['503020', 'emergencia', 'plazos', 'tarjeta-rendimiento', 'aguinaldo', 'ptu'],
  },
  freelance: {
    label: 'Trabajo por mi cuenta',
    description: 'Freelance, oficio o comisiones: gano distinto cada mes.',
    icon: 'i:laptop',
    suggestedLevel: 'organized',
    payday: { type: 'irregular', days: [] },
    paydayQuestion: '¿Cada cuándo cobras?',
    incomeLabel: '¿Cuánto ganas en un mes normal, más o menos? (opcional)',
    nextMoney: 'hasta tu próximo cobro',
    examples: ['+8000 proyecto web', 'material 650', 'gasolina 500', 'internet 499 cada mes', 'cliente me pagó 3500'],
    lessons: ['ingreso-variable', 'emergencia', 'sat', 'apartados'],
  },
  business: {
    label: 'Tengo un negocio',
    description: 'Tienda, puesto, local o venta en línea.',
    icon: 'i:store',
    suggestedLevel: 'organized',
    payday: { type: 'irregular', days: [] },
    paydayQuestion: '¿Cada cuándo sacas dinero del negocio para ti?',
    incomeLabel: '¿Cuánto sacas al mes para ti, más o menos? (opcional)',
    nextMoney: 'hasta tu próximo ingreso',
    examples: ['vendí 1,200', 'mercancía 3500 #negocio', 'renta del local 6000', 'comida 120', 'luz 380'],
    lessons: ['negocio-separado', 'ingreso-variable', 'plazos', 'sat', 'comisiones'],
  },
  home: {
    label: 'Me dedico al hogar',
    description: 'Me dan para el gasto de la casa.',
    icon: 'i:house',
    suggestedLevel: 'basic',
    payday: { type: 'weekly', days: [5] },
    paydayQuestion: '¿Cada cuándo te dan para el gasto?',
    incomeLabel: '¿Cuánto te dan al mes para el gasto, más o menos? (opcional)',
    nextMoney: 'hasta que te vuelvan a dar',
    examples: ['me dieron 2000 para el gasto', 'mercado 450', 'tortillas 28', 'gas 520', 'uniforme 380'],
    lessons: ['gasto-casa', 'hormiga', 'emergencia', 'tandas'],
  },
  retired: {
    label: 'Jubilado o pensionado',
    description: 'Cobro mi pensión cada mes o cada dos meses.',
    icon: 'i:calendarClock',
    suggestedLevel: 'basic',
    payday: { type: 'monthly', days: [1] },
    paydayQuestion: '¿Cuándo cobras tu pensión?',
    incomeLabel: '¿Cuánto es tu pensión al mes, más o menos? (opcional)',
    nextMoney: 'hasta tu próxima pensión',
    examples: ['+9500 pensión', 'farmacia 340', 'súper 800', 'luz 290', 'regalo nieto 300'],
    lessons: ['pension-alcance', 'fraudes', 'emergencia'],
  },
};

type ExtraCategory = Omit<Category, 'archived' | 'system' | 'order'>;

/** Categorías que se agregan según tu tipo de persona. */
export const PERSONA_CATEGORIES: Record<Persona, ExtraCategory[]> = {
  student: [
    { id: 'allowance', name: 'Dinero que me dan', emoji: '🤲', color: '#16a34a', type: 'income', group: 'income', parentId: null },
    { id: 'scholarship', name: 'Beca', emoji: '🎓', color: '#0d9488', type: 'income', group: 'income', parentId: null },
    { id: 'school_supplies', name: 'Útiles y copias', emoji: '✏️', color: '#7c3aed', type: 'expense', group: 'needs', parentId: 'education' },
    { id: 'school_food', name: 'Lonche y cafetería', emoji: '🥪', color: '#ea580c', type: 'expense', group: 'wants', parentId: 'food' },
  ],
  employee: [],
  freelance: [],
  business: [],
  home: [
    { id: 'allowance', name: 'Dinero que me dan', emoji: '🤲', color: '#16a34a', type: 'income', group: 'income', parentId: null },
  ],
  retired: [
    { id: 'pension', name: 'Pensión', emoji: '👵', color: '#059669', type: 'income', group: 'income', parentId: null },
  ],
};

/** "hasta tu pago del 15", "hasta que te vuelvan a dar el lunes", "hasta tu próxima pensión del 1". */
export function untilNextMoney(persona: Persona | undefined, next: ISODate, payday?: PaydaySchedule): string {
  const phrase = persona ? PERSONA_INFO[persona].nextMoney : 'hasta tu pago';
  if (payday?.type === 'weekly') return `${phrase} el ${WEEKDAYS_ES[weekday(next)]}`;
  return `${phrase} del ${Number(next.slice(8))}`;
}

/** Categorías de tu tipo de persona que aún no tienes. */
export function missingPersonaCategories(persona: Persona | undefined, existingIds: Iterable<string>): Category[] {
  if (!persona) return [];
  const have = new Set(existingIds);
  return PERSONA_CATEGORIES[persona]
    .filter((c) => !have.has(c.id))
    .map((c, i) => ({ ...c, archived: false, system: false, order: 100 + i }));
}
