import { LESSONS } from './lessons';

/** Pantallas demasiado generales para tener "su" lección. */
const SKIP = new Set(['/', '/ajustes', '/aprende']);
let byPath: Map<string, { id: string; title: string }> | null = null;

/** La lección que explica esta pantalla (la primera que lleva a ella). */
export function lessonForPath(path: string): { id: string; title: string } | null {
  if (!byPath) {
    byPath = new Map();
    for (const l of LESSONS) {
      const to = l.tryIt?.to.split(/[?#]/)[0];
      if (to && !SKIP.has(to) && !byPath.has(to)) byPath.set(to, { id: l.id, title: l.title });
    }
  }
  return byPath.get(path) ?? null;
}
