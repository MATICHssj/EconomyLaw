import { isCapacitor } from './pwa';

/** "Chrome en Android", "Safari en iPhone", "la app de Fina en Android" (para avisos de seguridad). */
export function deviceLabel(ua = navigator.userAgent, app = isCapacitor()): string {
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Macintosh|Mac OS X/.test(ua)
            ? 'Mac'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'otro sistema';
  if (app) return `la app de Fina en ${os}`;
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /OPR\//.test(ua)
      ? 'Opera'
      : /Firefox\/|FxiOS/.test(ua)
        ? 'Firefox'
        : /Chrome\/|CriOS/.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'un navegador';
  return `${browser} en ${os}`;
}
