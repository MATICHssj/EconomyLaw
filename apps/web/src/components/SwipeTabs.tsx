import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router';

/**
 * Deslizar a los lados para pasar entre las secciones de la barra (Inicio,
 * Movimientos, Pagos/Presupuesto, Más). La pantalla sigue al dedo y, al
 * soltar, la sección nueva entra desde el lado correcto. También anima el
 * cambio cuando tocas la barra.
 *
 * No interfiere con: campos de texto, carruseles o filas que se deslizan solas
 * (p. ej. editar/borrar un movimiento), ni cuando hay una hoja abierta.
 */
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** ¿Hay algo entre el dedo y la pantalla que se desplaza de lado por su cuenta? */
function scrollsSideways(from: Element | null, stop: Element): boolean {
  for (let n = from; n && n !== stop; n = n.parentElement) {
    const ox = getComputedStyle(n).overflowX;
    if ((ox === 'auto' || ox === 'scroll') && n.scrollWidth > n.clientWidth + 1) return true;
  }
  return false;
}

export function SwipeTabs({ paths, children }: { paths: string[]; children: ReactNode }) {
  const nav = useNavigate();
  const { pathname } = useLocation();
  const ref = useRef<HTMLDivElement>(null);
  const prevPath = useRef(pathname);
  /** Dirección del último swipe (1 = a la siguiente, -1 = a la anterior). */
  const pendingDir = useRef(0);
  const exit = useRef<Animation | null>(null);
  const index = paths.indexOf(pathname);

  // Entrada animada de la sección nueva.
  useLayoutEffect(() => {
    const el = ref.current;
    const from = paths.indexOf(prevPath.current);
    const to = paths.indexOf(pathname);
    prevPath.current = pathname;
    exit.current?.cancel();
    exit.current = null;
    if (el) {
      el.style.transform = '';
      el.style.opacity = '';
    }
    const dir = pendingDir.current || (to > from ? 1 : -1);
    pendingDir.current = 0;
    if (!el || from < 0 || to < 0 || from === to || reducedMotion() || !el.animate) return;
    el.animate(
      [
        { transform: `translateX(${dir * 56}px)`, opacity: 0.15 },
        { transform: 'translateX(0)', opacity: 1 },
      ],
      { duration: 230, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  }, [pathname, paths]);

  useEffect(() => {
    const el = ref.current;
    if (!el || index < 0) return;
    let drag: {
      x: number;
      y: number;
      t: number;
      lock: 'h' | 'v' | null;
      rowLeft: boolean;
      dx: number;
    } | null = null;

    const reset = (animate: boolean) => {
      const from = el.style.transform;
      el.style.transform = '';
      el.style.opacity = '';
      if (animate && from && el.animate && !reducedMotion())
        el.animate([{ transform: from }, { transform: 'translateX(0)' }], {
          duration: 180,
          easing: 'ease-out',
        });
    };

    const onStart = (e: TouchEvent) => {
      drag = null;
      if (e.touches.length !== 1 || document.body.style.overflow === 'hidden') return;
      const target = e.target as Element | null;
      if (
        !target ||
        target.closest('select, input[type="range"], [contenteditable="true"], [data-no-swipe]')
      )
        return;
      // Un campo en el que estás escribiendo es tuyo (para mover el cursor); uno sin tocar, no.
      const field = target.closest('input, textarea');
      if (field && field === document.activeElement) return;
      if (scrollsSideways(target, el)) return;
      const row = target.closest<HTMLElement>('[data-swipe-row]');
      if (row?.dataset.swipeRow === 'open') return;
      const t = e.touches[0]!;
      drag = { x: t.clientX, y: t.clientY, t: Date.now(), lock: null, rowLeft: !!row, dx: 0 };
    };

    const onMove = (e: TouchEvent) => {
      if (!drag) return;
      const t = e.touches[0]!;
      const dx = t.clientX - drag.x;
      const dy = t.clientY - drag.y;
      if (!drag.lock) {
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4) drag.lock = 'h';
        else if (Math.abs(dy) > 10) drag.lock = 'v';
        else return;
      }
      if (drag.lock === 'v') return;
      // Hacia la izquierda sobre un movimiento: es para editar/borrar esa fila.
      if (dx < 0 && drag.rowLeft) {
        drag = null;
        reset(false);
        return;
      }
      drag.dx = dx;
      const hasTarget = paths[index + (dx < 0 ? 1 : -1)] !== undefined;
      // Sigue al dedo con suavidad; en la primera/última sección, solo un poco (resistencia).
      const visual = hasTarget ? dx * 0.55 : dx * 0.15;
      el.style.transform = `translateX(${visual}px)`;
      el.style.opacity = hasTarget ? String(1 - Math.min(0.35, Math.abs(dx) / 900)) : '';
    };

    const onEnd = () => {
      if (!drag || drag.lock !== 'h') {
        drag = null;
        return;
      }
      const { dx, t } = drag;
      drag = null;
      const dir = dx < 0 ? 1 : -1;
      const next = paths[index + dir];
      const speed = Math.abs(dx) / Math.max(1, Date.now() - t);
      const far = Math.abs(dx) > Math.min(120, el.clientWidth * 0.28);
      if (!next || !(far || (speed > 0.5 && Math.abs(dx) > 40))) {
        reset(true);
        return;
      }
      pendingDir.current = dir;
      if (reducedMotion() || !el.animate) {
        reset(false);
        nav(next);
        return;
      }
      // Sale la sección actual hacia el lado del dedo y entra la nueva.
      exit.current = el.animate(
        [
          { transform: el.style.transform || 'translateX(0)', opacity: el.style.opacity || 1 },
          { transform: `translateX(${-dir * el.clientWidth * 0.3}px)`, opacity: 0 },
        ],
        { duration: 130, easing: 'ease-in', fill: 'forwards' },
      );
      el.style.transform = '';
      el.style.opacity = '';
      void exit.current.finished.then(() => nav(next)).catch(() => {});
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: true });
    el.addEventListener('touchend', onEnd);
    el.addEventListener('touchcancel', () => {
      drag = null;
      reset(true);
    });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
    };
  }, [index, paths, nav]);

  return (
    <div ref={ref} style={index >= 0 ? { touchAction: 'pan-y pinch-zoom' } : undefined}>
      {children}
    </div>
  );
}
