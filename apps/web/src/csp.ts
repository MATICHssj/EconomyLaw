/**
 * Política de seguridad de contenido (CSP) de la versión web.
 *
 * Dice al navegador de dónde puede cargar cosas la página: así, aunque alguien
 * lograra meter texto malicioso, el navegador no ejecuta scripts de otros sitios
 * ni manda tus datos a servidores desconocidos.
 *
 * - GitHub Pages: va como <meta> en index.html (WEB_CSP=1 al compilar).
 * - Firebase Hosting: el mismo texto va como encabezado en firebase/firebase.json
 *   (una prueba revisa que no se separen).
 * - App de Android: NO lleva <meta> (Capacitor necesita su propio script).
 */
export const CSP_DIRECTIVES: Record<string, string[]> = {
  'default-src': ["'self'"],
  'script-src': ["'self'", 'https://apis.google.com', 'https://www.gstatic.com'],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': [
    "'self'",
    'data:',
    'blob:',
    'https://*.googleusercontent.com',
    'https://firebasestorage.googleapis.com',
  ],
  'font-src': ["'self'", 'data:'],
  'connect-src': [
    "'self'",
    'https://*.googleapis.com',
    'https://apis.google.com',
    'https://*.firebaseio.com',
    'wss://*.firebaseio.com',
    'https://*.firebaseapp.com',
    'https://*.web.app',
    'https://*.workers.dev',
    'https://open.er-api.com',
    'https://api.github.com',
  ],
  'frame-src': [
    "'self'",
    'https://*.firebaseapp.com',
    'https://*.web.app',
    'https://accounts.google.com',
    'https://apis.google.com',
  ],
  'worker-src': ["'self'"],
  'manifest-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'upgrade-insecure-requests': [],
};

/** Texto de la política. `extraConnect`: p. ej. el dominio propio del Worker. */
export function cspString(opts: { extraConnect?: string[]; header?: boolean } = {}): string {
  const d: Record<string, string[]> = {
    ...CSP_DIRECTIVES,
    'connect-src': [...CSP_DIRECTIVES['connect-src']!],
  };
  for (const o of opts.extraConnect ?? [])
    if (!d['connect-src']!.includes(o)) d['connect-src']!.push(o);
  // Solo como encabezado (en <meta> el navegador lo ignora): nadie puede meter Fina en un marco.
  if (opts.header) d['frame-ancestors'] = ["'none'"];
  return Object.entries(d)
    .map(([k, v]) => (v.length ? `${k} ${v.join(' ')}` : k))
    .join('; ');
}

/** Origen (https://dominio) del Worker si es un dominio propio y no *.workers.dev. */
export function workerOrigin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.hostname.endsWith('.workers.dev')) return null;
    return u.origin;
  } catch {
    return null;
  }
}
