import { useSyncExternalStore } from 'react';

/** true en pantallas de computadora: ahí Fina usa tablas y columnas. */
export function useWide(px = 1024): boolean {
  const query = `(min-width: ${px}px)`;
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia(query);
      m.addEventListener('change', cb);
      return () => m.removeEventListener('change', cb);
    },
    () => matchMedia(query).matches,
  );
}
