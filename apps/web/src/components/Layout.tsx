import { useEffect, useMemo, type ReactNode } from 'react';
import { NAV_CHOICES } from '@fina/core';
import { NavLink, useLocation, useNavigate } from 'react-router';
import {
  CalendarClock,
  Download,
  Home,
  LayoutGrid,
  ListOrdered,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react';
import { useFeatures } from '@/lib/features';
import { SECTIONS, useLabels } from '@/lib/destinations';
import { hasCloud } from '@/config';
import { useSession } from '@/stores/session';
import { useData } from '@/stores/data';
import { EmojiIcon, iconFromValue } from './icons';
import { useUI } from '@/stores/ui';
import { cx } from './ui';
import { Logo } from './Logo';
import { InstallBanner, isInstalled } from './InstallBanner';
import { QuickCaptureBar } from '@/features/capture/QuickCaptureBar';
import { SwipeTabs } from './SwipeTabs';
import { CoupleSharePublisher } from '@/lib/coupleShare';
import { useScrollManagement } from '@/lib/navigation';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Home;
}

/** En computadora hay lugar para tener tus cuentas a un clic, sin pasar por Más. */
const DESK = [
  '/cuentas',
  '/tarjetas',
  '/debes',
  '/pagos',
  '/presupuesto',
  '/mes-a-mes',
  '/comparar',
  '/hojas',
  '/metas',
  '/inversiones',
  '/reportes',
  '/pegar',
  '/importar',
];
const TILES = new Map(SECTIONS.flatMap((s) => s.tiles).map((t) => [t.to, t]));

/** Pantallas con tablas o columnas: aprovechan todo el ancho. */
const WIDE = /^\/($|movimientos$|mes-a-mes$|hojas\/)/;

/** Atajos de teclado en computadora: N anota, / busca en tus movimientos y Ctrl+K en todo. */
function useShortcuts() {
  const nav = useNavigate();
  const openCapture = useUI((s) => s.openCapture);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const ui = useUI.getState();
        if (ui.paletteOpen) ui.setPalette(false);
        else if (!ui.locked && !document.querySelector('[role="dialog"]')) ui.setPalette(true);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (el.closest?.('input, textarea, select, [contenteditable]')) return;
      if (document.querySelector('[role="dialog"]') || useUI.getState().locked) return;
      if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        openCapture();
      } else if (e.key === '/') {
        e.preventDefault();
        void nav('/movimientos');
        setTimeout(() => document.getElementById('buscar-movimientos')?.focus(), 80);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [nav, openCapture]);
}

function useNavItems(): NavItem[] {
  const on = useFeatures();
  // Aprende vive en Más; en su lugar, la agenda: qué toca pagar y cuándo (útil desde el primer día).
  const third: NavItem = on('calendar')
    ? { to: '/calendario', label: 'Agenda', icon: CalendarClock }
    : { to: '/pagos', label: 'Pagos', icon: CalendarClock };
  const chosen = useData((s) => s.settings.nav);
  const named = useLabels();
  // Los dos lugares libres: los que elegiste (si siguen prendidos) y luego los de siempre.
  const mine: NavItem[] = chosen.flatMap((to) => {
    const c = NAV_CHOICES.find((x) => x.to === to);
    if (!c || (c.feature && !on(c.feature))) return [];
    const icon = to === '/movimientos' ? ListOrdered : (iconFromValue(c.icon) ?? LayoutGrid);
    return [{ to, label: c.label, icon }];
  });
  const usual: NavItem[] = [{ to: '/movimientos', label: 'Movimientos', icon: ListOrdered }, third];
  const middle = [...mine, ...usual.filter((u) => !mine.some((m) => m.to === u.to))]
    .slice(0, 2)
    .map((x) => ({ ...x, label: named(x.to, x.label) }));
  return [
    { to: '/', label: 'Inicio', icon: Home },
    ...middle,
    { to: '/mas', label: 'Más', icon: LayoutGrid },
  ];
}

export function Layout({ children }: { children: ReactNode }) {
  const items = useNavItems();
  const tabKey = items.map((i) => i.to).join('|');
  const tabPaths = useMemo(() => tabKey.split('|'), [tabKey]);
  const openCapture = useUI((s) => s.openCapture);
  const swUpdate = useUI((s) => s.swUpdate);
  const loc = useLocation();
  useScrollManagement();
  useShortcuts();
  const on = useFeatures();
  const named = useLabels();
  const user = useSession((s) => s.user);
  const mode = useSession((s) => s.mode);
  const desk = DESK.flatMap((to) => {
    const t = TILES.get(to);
    return t && (!t.feature || on(t.feature)) && !items.some((i) => i.to === to) ? [t] : [];
  });
  const showDesktopCapture = loc.pathname !== '/';

  return (
    <div className="min-h-dvh lg:flex">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        Saltar al contenido
      </a>
      {/* Barra lateral (escritorio) */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col overflow-y-auto border-r border-line bg-surface px-4 py-5 lg:flex print:hidden">
        <div className="mb-6 px-2">
          <Logo />
        </div>
        <button
          type="button"
          onClick={() => openCapture()}
          className="mb-5 flex items-center justify-center gap-2 rounded-xl bg-accent-600 px-4 py-3 font-semibold text-white shadow-sm shadow-accent-600/30 transition hover:bg-accent-700"
        >
          <Plus className="h-5 w-5" /> Anotar
          <kbd aria-hidden className="rounded bg-white/20 px-1.5 text-xs font-medium">
            N
          </kbd>
        </button>
        <button
          type="button"
          onClick={() => useUI.getState().setPalette(true)}
          className="mb-3 flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm text-muted transition hover:border-accent-300 hover:text-ink"
        >
          <Search className="h-4 w-4" aria-hidden />
          <span className="flex-1 text-left">Buscar</span>
          <kbd aria-hidden className="text-xs">
            Ctrl K
          </kbd>
        </button>
        <nav aria-label="Principal" className="space-y-1">
          {items.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              end={it.to === '/' || it.to === '/tarjetas'}
              className={({ isActive }) =>
                cx(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium transition',
                  isActive
                    ? 'bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200'
                    : 'text-muted hover:bg-surface-2 hover:text-ink',
                )
              }
            >
              <it.icon className="h-5 w-5" /> {it.label}
            </NavLink>
          ))}
        </nav>
        {desk.length > 0 && (
          <nav aria-label="Tus finanzas" className="mt-5 mb-4 space-y-0.5">
            <p className="px-3 pb-1 text-xs font-semibold tracking-wide text-muted uppercase">
              Tus finanzas
            </p>
            {desk.map((t) => (
              <NavLink
                key={t.to}
                to={t.to}
                end={t.to === '/tarjetas'}
                className={({ isActive }) =>
                  cx(
                    'flex items-center gap-3 rounded-xl px-3 py-1.5 text-sm font-medium transition',
                    isActive
                      ? 'bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200'
                      : 'text-muted hover:bg-surface-2 hover:text-ink',
                  )
                }
              >
                <EmojiIcon emoji={t.emoji} className="h-4 w-4 shrink-0" />
                <span className="truncate">{named(t.to, t.label)}</span>
              </NavLink>
            ))}
          </nav>
        )}
        {hasCloud() && (
          <NavLink
            to="/ajustes"
            className="mt-auto mb-2 truncate rounded-xl px-3 py-2 text-sm font-medium text-muted hover:bg-surface-2 hover:text-ink"
          >
            {mode === 'firebase' ? user?.email || 'Tu cuenta' : 'Iniciar sesión'}
          </NavLink>
        )}
        {!isInstalled() && (
          <NavLink
            to="/instalar"
            className={cx(
              !hasCloud() && 'mt-auto',
              'mb-3 flex items-center gap-3 rounded-xl px-3 py-2.5 font-medium text-muted transition hover:bg-surface-2 hover:text-ink',
            )}
          >
            <Download className="h-5 w-5" /> Instalar la app
          </NavLink>
        )}
        <div className={cx('px-2 text-xs text-muted', isInstalled() && !hasCloud() && 'mt-auto')}>
          Hecho en México 🇲🇽 · Tus datos son tuyos
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <CoupleSharePublisher />
        <div data-no-print>
          <InstallBanner />
        </div>
        {swUpdate && (
          <div className="flex items-center justify-center gap-3 bg-accent-600 px-4 py-2 text-sm text-white">
            Hay una versión nueva de la app.
            <button
              type="button"
              onClick={swUpdate}
              className="inline-flex items-center gap-1 rounded-lg bg-white/20 px-2 py-1 font-semibold"
            >
              <RefreshCw className="h-4 w-4" /> Actualizar
            </button>
          </div>
        )}
        <main
          id="main"
          className={cx(
            'mx-auto w-full max-w-3xl px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:px-8 lg:pt-6 lg:pb-10',
            WIDE.test(loc.pathname) ? 'lg:max-w-[90rem]' : 'lg:max-w-5xl',
          )}
        >
          {showDesktopCapture && (
            <div className="mb-4 hidden lg:block print:hidden">
              <QuickCaptureBar />
            </div>
          )}
          <SwipeTabs paths={tabPaths}>{children}</SwipeTabs>
        </main>
      </div>

      {/* Barra inferior (móvil) */}
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden print:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 items-end px-2">
          {items.slice(0, 2).map((it) => (
            <TabLink key={it.to} item={it} />
          ))}
          <div className="flex justify-center">
            <button
              type="button"
              aria-label="Anotar un gasto o ingreso"
              onClick={() => openCapture()}
              className="-mt-6 flex h-15 w-15 items-center justify-center rounded-full bg-accent-600 text-white shadow-lg shadow-accent-600/40 ring-4 ring-bg transition active:scale-95"
              style={{ height: '3.75rem', width: '3.75rem' }}
            >
              <Plus className="h-7 w-7" strokeWidth={2.5} />
            </button>
          </div>
          {items.slice(2).map((it) => (
            <TabLink key={it.to} item={it} />
          ))}
        </div>
      </nav>
    </div>
  );
}

function TabLink({ item }: { item: NavItem }) {
  return (
    <NavLink
      to={item.to}
      end={item.to === '/' || item.to === '/tarjetas'}
      className={({ isActive }) =>
        cx(
          'flex flex-col items-center gap-0.5 py-2 text-[0.7rem] font-medium transition',
          isActive ? 'text-accent-600 dark:text-accent-300' : 'text-muted',
        )
      }
    >
      <item.icon className="h-6 w-6" />
      <span className="max-w-full truncate px-0.5">{item.label}</span>
    </NavLink>
  );
}
