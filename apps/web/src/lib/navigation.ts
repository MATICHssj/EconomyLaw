import { useEffect, useRef } from 'react';
import { useLocation, useNavigationType } from 'react-router';

const VISITS_KEY = 'fina:visits';
/** Pantallas que ya están en la barra de abajo: no cuentan como "lo que más usas". */
const TAB_PATHS = new Set(['/', '/movimientos', '/presupuesto', '/pagos', '/mas']);

/** Cuántas veces abriste cada pantalla (solo en este teléfono). */
export function getVisits(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(VISITS_KEY) ?? '{}') as unknown;
    return v && typeof v === 'object' ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function recordVisit(path: string) {
  if (TAB_PATHS.has(path)) return;
  try {
    const v = getVisits();
    v[path] = (v[path] ?? 0) + 1;
    localStorage.setItem(VISITS_KEY, JSON.stringify(v));
  } catch {
    /* sin almacenamiento */
  }
}

/** Busca un elemento por id unos instantes (las pantallas cargan poco a poco). */
function scrollToId(id: string): () => void {
  let tries = 0;
  const t = window.setInterval(() => {
    const el = document.getElementById(id);
    if (el || ++tries > 30) {
      window.clearInterval(t);
      el?.scrollIntoView({ block: 'start' });
    }
  }, 50);
  return () => window.clearInterval(t);
}

/**
 * Al abrir otra pantalla empiezas arriba; al regresar, vuelves a donde estabas;
 * con "#seccion" te lleva directo a esa parte.
 */
export function useScrollManagement() {
  const loc = useLocation();
  const nav = useNavigationType();
  const positions = useRef(new Map<string, number>());
  const key = useRef(loc.key);
  key.current = loc.key;

  useEffect(() => {
    const save = () => positions.current.set(key.current, window.scrollY);
    window.addEventListener('scroll', save, { passive: true });
    return () => window.removeEventListener('scroll', save);
  }, []);

  useEffect(() => {
    recordVisit(loc.pathname);
    if (loc.hash.length > 1) return scrollToId(decodeURIComponent(loc.hash.slice(1)));
    const saved = positions.current.get(loc.key);
    if (nav === 'POP' && saved != null) {
      // Espera a que la pantalla tenga su alto para regresar a donde estabas.
      let tries = 0;
      const t = window.setInterval(() => {
        if (document.documentElement.scrollHeight >= saved + window.innerHeight || ++tries > 20) {
          window.clearInterval(t);
          window.scrollTo(0, saved);
        }
      }, 50);
      return () => window.clearInterval(t);
    }
    window.scrollTo(0, 0);
    // Solo al cambiar de pantalla o de sección (no al escribir en un buscador).
  }, [loc.pathname, loc.hash]); // eslint-disable-line react-hooks/exhaustive-deps
}
