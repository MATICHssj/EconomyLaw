import { useState } from 'react';
import { useLocation } from 'react-router';
import { NAV_CHOICES, placeHomeFirst } from '@fina/core';
import { Button, Input, LinkButton, Sheet, Toggle } from '@/components/ui';
import { DESTINATIONS, screenName, useLabels, useNavNow } from '@/lib/destinations';
import { useData } from '@/stores/data';
import { toast, useUI } from '@/stores/ui';

/** El lápiz de cada pantalla: su nombre, si abre primero y dónde la tienes a la mano. */
export function ScreenSheet() {
  const open = useUI((s) => s.screenSheet);
  const close = () => useUI.setState({ screenSheet: false });
  const { pathname } = useLocation();
  return (
    <Sheet open={open} onClose={close} title="Personalizar esta pantalla" focusFirstField={false}>
      {open && <Body key={pathname} to={pathname} onDone={close} />}
    </Sheet>
  );
}

function Body({ to, onDone }: { to: string; onDone: () => void }) {
  const { labels, shortcuts, startPage, home } = useData((s) => s.settings);
  const update = useData((s) => s.updateSettings);
  const named = useLabels();
  const original = screenName(to) ?? '';
  const [name, setName] = useState(labels[to] ?? '');
  const nav = useNavNow();
  const inNav = nav.now.includes(to);

  async function done() {
    const mine = name.trim();
    if (mine !== (labels[to] ?? '')) {
      const { [to]: _old, ...rest } = labels;
      await update({ labels: mine ? { ...rest, [to]: mine } : rest });
      toast(mine ? `Listo: ahora se llama “${mine}”` : 'Volvió a su nombre', 'success');
    }
    onDone();
  }

  return (
    <div className="space-y-4">
      <Input
        label="¿Cómo le dices tú?"
        value={name}
        maxLength={30}
        placeholder={original}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && void done()}
      />
      <Toggle
        label="Abrir Fina aquí"
        description="Es lo primero que ves al abrir la app."
        checked={startPage === to}
        onChange={(v) => void update({ startPage: v ? to : '/' })}
      />
      {DESTINATIONS.some((d) => d.to === to) && (
        <Toggle
          label="Ponerla en Inicio"
          description="Como atajo, hasta arriba."
          checked={shortcuts.includes(to)}
          onChange={(v) => {
            if (v && shortcuts.length >= 8) return toast('Ya tienes 8 atajos. Quita uno primero.');
            void update(
              v
                ? { shortcuts: [to, ...shortcuts], home: placeHomeFirst(home, 'shortcuts') }
                : { shortcuts: shortcuts.filter((x) => x !== to) },
            );
          }}
        />
      )}
      {NAV_CHOICES.some((c) => c.to === to) && (
        <Toggle
          label="Ponerla en la barra de abajo"
          description={
            inNav
              ? 'Ya está a la mano en todas las pantallas.'
              : `Toma el lugar de “${named(nav.now[1] ?? '', screenName(nav.now[1] ?? '') ?? '')}”.`
          }
          checked={inNav}
          onChange={(v) =>
            void update({
              nav: v
                ? [nav.now[0]!, to]
                : [
                    ...nav.now.filter((x) => x !== to),
                    nav.choices.find((c) => !nav.now.includes(c))!,
                  ],
            })
          }
        />
      )}
      <Button block onClick={() => void done()}>
        Listo
      </Button>
      <LinkButton to="/a-tu-modo" variant="ghost" className="w-full" onClick={onDone}>
        Cambiar colores, letra y estilo
      </LinkButton>
    </div>
  );
}
