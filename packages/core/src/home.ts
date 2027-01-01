// ——————————————————— Inicio a tu gusto ———————————————————

/** Las partes de Inicio que puedes mover u ocultar. */
export const HOME_SECTIONS = [
  'numbers',
  'capture',
  'shortcuts',
  'metrics',
  'savings',
  'perDay',
  'alerts',
  'nextStep',
  'couple',
  'trip',
  'sheets',
  'topCategories',
  'ant',
  'recent',
  'assistant',
] as const;

export type HomeSectionId = (typeof HOME_SECTIONS)[number];

export const HOME_SECTION_INFO: Record<HomeSectionId, { label: string; hint: string }> = {
  numbers: { label: 'Tu dinero hoy', hint: 'Cuánto tienes, te entró, utilizaste y debes.' },
  capture: { label: 'Anotar rápido', hint: 'La barra para escribir “galleta 30”.' },
  shortcuts: { label: 'Tus atajos', hint: 'Las pantallas que tú elijas, a un toque.' },
  metrics: { label: 'Tus números', hint: 'Los números que tú elijas ver siempre.' },
  sheets: { label: 'Mis hojas', hint: 'Las hojas que fijaste, con su total.' },
  savings: { label: 'Ahorro', hint: 'Reparte tu quincena, lo que te sobró, deseos y alcancía.' },
  perDay: { label: 'Disponible al día', hint: 'Lo que te alcanza por día hasta tu siguiente pago.' },
  alerts: { label: 'Avisos', hint: 'Pagos por vencer, cobros raros, duplicados y respaldo.' },
  nextStep: { label: 'Tu siguiente paso', hint: 'La siguiente misión para aprender a usar la app.' },
  couple: { label: 'Pareja o familia', hint: 'Cómo van con el dinero compartido.' },
  trip: { label: 'Viaje', hint: 'Tu viaje en curso o el próximo.' },
  topCategories: { label: '¿En qué se te va?', hint: 'Tus categorías con más gasto del mes.' },
  ant: { label: 'Gastos hormiga', hint: 'Las compras chiquitas que suman.' },
  recent: { label: 'Últimos movimientos', hint: 'Lo último que anotaste.' },
  assistant: { label: 'Pregúntale a Fina', hint: 'Un atajo al asistente.' },
};

/** Las que no se pueden ocultar (sin ellas Inicio no sirve). */
export const HOME_REQUIRED: ReadonlyArray<HomeSectionId> = ['numbers', 'capture'];

export interface HomeLayout {
  order: string[];
  hidden: string[];
}

const isSection = (id: string): id is HomeSectionId => (HOME_SECTIONS as readonly string[]).includes(id);

/**
 * El orden final de Inicio: primero lo que acomodaste, luego lo nuevo que no
 * conocías (en su lugar de siempre). Sin repetidos ni ids viejos.
 */
export function homeSections(layout: HomeLayout | undefined): Array<{ id: HomeSectionId; hidden: boolean }> {
  const order: HomeSectionId[] = [];
  for (const id of layout?.order ?? []) if (isSection(id) && !order.includes(id)) order.push(id);
  for (const id of HOME_SECTIONS) {
    if (order.includes(id)) continue;
    // Lo nuevo va justo después de la sección que tiene antes por defecto.
    const prev = HOME_SECTIONS[HOME_SECTIONS.indexOf(id) - 1];
    const at = prev ? order.indexOf(prev) : -1;
    order.splice(at + 1, 0, id);
  }
  const hidden = new Set((layout?.hidden ?? []).filter(isSection));
  return order.map((id) => ({ id, hidden: hidden.has(id) && !HOME_REQUIRED.includes(id) }));
}

/** Mueve una sección un lugar arriba (-1) o abajo (+1). */
export function moveHomeSection(layout: HomeLayout | undefined, id: HomeSectionId, dir: -1 | 1): HomeLayout {
  const list = homeSections(layout);
  const i = list.findIndex((s) => s.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return { order: list.map((s) => s.id), hidden: layout?.hidden ?? [] };
  [list[i], list[j]] = [list[j]!, list[i]!];
  return { order: list.map((s) => s.id), hidden: layout?.hidden ?? [] };
}

/** Como moveHomeSection, pero se brinca las ocultas: cada toque cambia algo que se ve. */
export function moveVisibleHomeSection(layout: HomeLayout | undefined, id: HomeSectionId, dir: -1 | 1): HomeLayout {
  const list = homeSections(layout);
  const shown = list.filter((s) => !s.hidden);
  const other = shown[shown.findIndex((s) => s.id === id) + dir];
  const order = list.map((s) => s.id);
  if (!other || !shown.some((s) => s.id === id)) return { order, hidden: layout?.hidden ?? [] };
  const rest = order.filter((x) => x !== id);
  rest.splice(rest.indexOf(other.id) + (dir === 1 ? 1 : 0), 0, id);
  return { order: rest, hidden: layout?.hidden ?? [] };
}

/** Pone una sección hasta arriba y a la vista: lo que personalizas es lo primero que ves. */
export function placeHomeFirst(layout: HomeLayout | undefined, id: HomeSectionId): HomeLayout {
  const order = homeSections(layout).map((s) => s.id);
  return { order: [id, ...order.filter((x) => x !== id)], hidden: (layout?.hidden ?? []).filter((h) => h !== id) };
}

/** Muestra u oculta una sección. */
export function toggleHomeSection(layout: HomeLayout | undefined, id: HomeSectionId, show: boolean): HomeLayout {
  const hidden = (layout?.hidden ?? []).filter((h) => h !== id);
  if (!show && !HOME_REQUIRED.includes(id)) hidden.push(id);
  return { order: layout?.order ?? [], hidden };
}
