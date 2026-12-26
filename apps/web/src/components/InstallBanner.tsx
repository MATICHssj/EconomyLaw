import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { Download, X } from 'lucide-react';
import { config } from '@/config';
import { isCapacitor, isStandalone, platform } from '@/lib/pwa';

const SNOOZE = 'fina:install-snooze';
const DAY = 86_400_000;

function snoozed(): boolean {
  try {
    return Date.now() < Number(localStorage.getItem(SNOOZE) ?? 0);
  } catch {
    return false;
  }
}

/** ¿Fina ya está instalada aquí (app de Android o agregada a inicio)? */
export const isInstalled = () => isStandalone() || isCapacitor();

/** Celular en el navegador: invita a instalar la app (se oculta 30 días con la X). */
export function InstallBanner() {
  const loc = useLocation();
  const p = platform();
  const [hidden, setHidden] = useState(() => isInstalled() || p === 'desktop' || snoozed());
  if (hidden || loc.pathname === '/instalar') return null;
  return (
    <div className="flex items-center gap-3 border-b border-line bg-surface px-4 py-2">
      <Download className="h-5 w-5 shrink-0 text-accent-600" strokeWidth={1.75} aria-hidden />
      <p className="min-w-0 flex-1 text-sm text-ink">
        {p === 'android'
          ? config.androidApp
            ? 'Instala la app de Android: con su ícono y sin depender de Chrome.'
            : 'Instala Fina en tu teléfono: con su ícono y funciona sin internet.'
          : 'Agrega Fina a tu iPhone: con su ícono y funciona sin internet.'}
      </p>
      <Link
        to="/instalar"
        className="shrink-0 rounded-lg bg-accent-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-accent-700"
      >
        Instalar
      </Link>
      <button
        type="button"
        aria-label="Ocultar aviso de instalar"
        onClick={() => {
          try {
            localStorage.setItem(SNOOZE, String(Date.now() + 30 * DAY));
          } catch {
            /* sin almacenamiento */
          }
          setHidden(true);
        }}
        className="-mr-2 shrink-0 rounded-full p-2 text-muted hover:bg-surface-2"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
