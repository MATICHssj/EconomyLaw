import { useEffect } from 'react';
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { formatMoney, formatShortDate, untilNextIncome, untilNextMoney } from '@fina/core';
import { useFinance } from '@/lib/finance';
import { isCapacitor } from '@/lib/pwa';
import { useData } from '@/stores/data';
import { useUI } from '@/stores/ui';

/**
 * Widget de Android: muestra cuánto tienes disponible hoy y un botón para anotar.
 * La app le manda el texto ya listo; el widget solo lo pinta.
 */

interface FinaWidgetPlugin {
  update(o: WidgetContent): Promise<void>;
  /** Lo que se tocó en el widget al abrir la app ("capture") y se borra. */
  takeLaunchAction(): Promise<{ action: string | null }>;
  addListener(
    event: 'launchAction',
    cb: (d: { action: string }) => void,
  ): Promise<PluginListenerHandle>;
}

const Widget = registerPlugin<FinaWidgetPlugin>('FinaWidget');

export interface WidgetContent {
  title: string;
  amount: string;
  subtitle: string;
}

type Finance = ReturnType<typeof useFinance>;

/** El texto del widget (también sirve para probarlo sin teléfono). */
export function widgetContent(
  f: Pick<
    Finance,
    | 'hasAccounts'
    | 'txCount'
    | 'available'
    | 'nextPayday'
    | 'nextIncome'
    | 'incomeSourcesCount'
    | 'safe'
    | 'today'
  >,
  opts: {
    privacy: boolean;
    persona?: Parameters<typeof untilNextMoney>[0];
    payday?: Parameters<typeof untilNextMoney>[2];
  },
): WidgetContent {
  const money = (c: number) => (opts.privacy ? '$ ••••' : formatMoney(c));
  if (f.hasAccounts && f.available > 0 && f.nextPayday)
    return {
      title: 'Disponible hoy',
      amount: money(f.safe.perDayCents),
      subtitle: f.nextIncome
        ? untilNextIncome(f.nextIncome, f.incomeSourcesCount > 1)
        : untilNextMoney(opts.persona, f.nextPayday, opts.payday),
    };
  // Cuenta en $0 y sin movimientos: aún no sabemos cuánto tiene.
  if (f.hasAccounts && !(f.available === 0 && f.txCount === 0))
    return {
      title: 'Tienes',
      amount: money(f.available),
      subtitle: `Al ${formatShortDate(f.today)}`,
    };
  return { title: 'Fina', amount: 'Anota tu gasto', subtitle: 'Toca + para empezar' };
}

/** Al cerrar sesión: el widget deja de mostrar montos. */
export async function clearWidget(): Promise<void> {
  if (!isCapacitor()) return;
  await Widget.update({
    title: 'Fina',
    amount: 'Abre la app',
    subtitle: 'para ver cuánto tienes disponible',
  }).catch(() => {});
}

/** Mantiene el widget al día y abre "anotar" si lo tocaste desde ahí. */
export function useWidget() {
  const f = useFinance();
  // Con PIN o modo discreto, el widget no muestra montos (se ve sin desbloquear).
  const privacy = useData((s) => s.settings.privacyMode || s.settings.pinEnabled);
  const profile = useData((s) => s.profile);
  const ready = useData((s) => s.ready);
  const native = isCapacitor();

  const c = widgetContent(f, { privacy, persona: profile?.persona, payday: profile?.payday });
  useEffect(() => {
    if (!native || !ready) return;
    const t = setTimeout(() => void Widget.update(c).catch(() => {}), 800);
    return () => clearTimeout(t);
  }, [native, ready, c.title, c.amount, c.subtitle]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!native || !ready) return;
    const act = (action: string | null) => {
      if (action === 'capture') useUI.getState().openCapture();
    };
    void Widget.takeLaunchAction()
      .then((r) => act(r.action))
      .catch(() => {});
    let handle: PluginListenerHandle | undefined;
    void Widget.addListener('launchAction', (d) => act(d.action))
      .then((h) => (handle = h))
      .catch(() => {});
    return () => void handle?.remove();
  }, [native, ready]);
}
