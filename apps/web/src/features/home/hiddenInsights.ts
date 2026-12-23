import { create } from 'zustand';
import type { Insight } from './insights';

/** Avisos de Inicio que ocultaste por unos días ({ id: fecha hasta la que se oculta }), solo en este dispositivo. */
const KEY = 'fina:insights-hidden';

/** Cuántos avisos se ven en Inicio antes de "Ver más". */
export const ALERTS_SHOWN = 2;
/** Días que se oculta un aviso al tocar la X. */
export const HIDE_DAYS = 7;

type Hidden = Record<string, string>;

function load(): Hidden {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(
      Object.entries(v).filter(
        (e): e is [string, string] => typeof e[1] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e[1]),
      ),
    );
  } catch {
    return {};
  }
}

function persist(hidden: Hidden) {
  try {
    localStorage.setItem(KEY, JSON.stringify(hidden));
  } catch {
    /* sin almacenamiento */
  }
}

export const useHiddenInsights = create<{
  hidden: Hidden;
  hide(id: string, until: string, today: string): void;
  unhide(id: string): void;
}>((set, get) => ({
  hidden: load(),
  hide(id, until, today) {
    // De paso limpia los que ya vencieron para que la lista no crezca.
    const kept = Object.entries(get().hidden).filter(([k, d]) => k !== id && d > today);
    const hidden = Object.fromEntries([...kept.slice(-100), [id, until]]);
    set({ hidden });
    persist(hidden);
  },
  unhide(id) {
    const hidden = { ...get().hidden };
    delete hidden[id];
    set({ hidden });
    persist(hidden);
  },
}));

/** Quita los avisos que ocultaste y que todavía no vuelven (se ven otra vez desde la fecha guardada). */
export function visibleInsights(insights: Insight[], hidden: Hidden, today: string): Insight[] {
  return insights.filter((i) => {
    const until = hidden[i.id];
    return !until || until <= today;
  });
}
