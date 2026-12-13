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
    lessons: ['503020', 'formas-de-repartir', 'emergencia', 'plazos', 'tarjeta-rendimiento', 'aguinaldo', 'ptu'],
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
    lessons: ['gasto-casa', 'formas-de-repartir', 'hormiga', 'emergencia', 'tandas'],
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

/** Categorías que no vienen de entrada y se agregan cuando te sirven. */
export const EXTRA_CATEGORIES: Record<string, ExtraCategory> = {
  allowance: { id: 'allowance', name: 'Dinero que me dan', emoji: '🤲', color: '#16a34a', type: 'income', group: 'income', parentId: null },
  scholarship: { id: 'scholarship', name: 'Beca', emoji: '🎓', color: '#0d9488', type: 'income', group: 'income', parentId: null },
  pension: { id: 'pension', name: 'Pensión', emoji: '👵', color: '#059669', type: 'income', group: 'income', parentId: null },
  commissions: { id: 'commissions', name: 'Comisiones', emoji: '📈', color: '#0891b2', type: 'income', group: 'income', parentId: null },
  rent_income: { id: 'rent_income', name: 'Rentas que cobro', emoji: '🏘️', color: '#0d9488', type: 'income', group: 'income', parentId: null },
  school_supplies: { id: 'school_supplies', name: 'Útiles y copias', emoji: '✏️', color: '#7c3aed', type: 'expense', group: 'needs', parentId: 'education' },
  family_support: { id: 'family_support', name: 'Apoyo a mi familia', emoji: '👪', color: '#0e7490', type: 'expense', group: 'needs', parentId: null },
  school_food: { id: 'school_food', name: 'Lonche y cafetería', emoji: '🥪', color: '#ea580c', type: 'expense', group: 'wants', parentId: 'food' },
};

/** Categorías que se agregan según tu tipo de persona. */
export const PERSONA_CATEGORIES: Record<Persona, string[]> = {
  student: ['allowance', 'scholarship', 'school_supplies', 'school_food'],
  employee: [],
  freelance: [],
  business: [],
  home: ['allowance'],
  retired: ['pension'],
};

/** Las categorías extra (por id) que aún no tienes. */
export function missingExtraCategories(ids: Iterable<string>, existingIds: Iterable<string>): Category[] {
  const have = new Set(existingIds);
  const out: Category[] = [];
  for (const id of new Set(ids)) {
    const c = EXTRA_CATEGORIES[id];
    if (c && !have.has(id)) out.push({ ...c, archived: false, system: false, order: 100 + out.length });
  }
  return out;
}

/** "hasta tu pago del 15", "hasta que te vuelvan a dar el lunes", "hasta tu próxima pensión del 1". */
export function untilNextMoney(persona: Persona | undefined, next: ISODate, payday?: PaydaySchedule): string {
  const phrase = persona ? PERSONA_INFO[persona].nextMoney : 'hasta tu pago';
  if (payday?.type === 'weekly') return `${phrase} el ${WEEKDAYS_ES[weekday(next)]}`;
  return `${phrase} del ${Number(next.slice(8))}`;
}

/** Categorías de tus tipos de persona que aún no tienes (puedes ser varios a la vez). */
export function missingPersonaCategories(
  personas: Persona | Persona[] | undefined,
  existingIds: Iterable<string>,
): Category[] {
  const list = personas === undefined ? [] : Array.isArray(personas) ? personas : [personas];
  return missingExtraCategories(
    list.flatMap((p) => PERSONA_CATEGORIES[p]),
    existingIds,
  );
}

/** Tus tipos de persona (los de antes guardaban solo uno). */
export function profilePersonas(p: { persona?: Persona; personas?: Persona[] } | null | undefined): Persona[] {
  if (!p) return [];
  if (p.personas?.length) return p.personas;
  return p.persona ? [p.persona] : [];
}

/** Junta listas sin repetir, alternando (para mezclar ejemplos y lecciones de varios tipos). */
export function interleave<T>(lists: T[][]): T[] {
  const out: T[] = [];
  const max = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < max; i++) for (const l of lists) if (l[i] !== undefined && !out.includes(l[i]!)) out.push(l[i]!);
  return out;
}

/** Ejemplos para anotar de todos tus tipos de persona. */
export const examplesFor = (personas: Persona[]) => interleave(personas.map((p) => PERSONA_INFO[p].examples));
/** Lecciones recomendadas para todos tus tipos de persona. */
export const lessonsFor = (personas: Persona[]) => interleave(personas.map((p) => PERSONA_INFO[p].lessons));
/** Nivel sugerido: si alguno necesita más orden (negocio, sueldo), se sugiere Organizado. */
export const suggestedLevelFor = (personas: Persona[]): Level =>
  personas.some((p) => PERSONA_INFO[p].suggestedLevel === 'organized') ? 'organized' : 'basic';
