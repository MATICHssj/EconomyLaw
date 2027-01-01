import { useState, type ReactNode } from 'react';
import { ArrowUpToLine, ChevronDown, ChevronUp, Plus, X } from 'lucide-react';
import {
  HOME_REQUIRED,
  HOME_SECTION_INFO,
  homeSections,
  moveVisibleHomeSection,
  placeHomeFirst,
  toggleHomeSection,
  type HomeSectionId,
  type Settings,
} from '@fina/core';
import { Button, Chip, IconButton, LinkButton, Sheet } from '@/components/ui';
import { HomeWordsEditor, NumbersPicker, ShortcutsPicker } from '@/features/style/Pickers';
import { useData } from '@/stores/data';

const PICKERS: Partial<Record<HomeSectionId, { title: string; body: () => ReactNode }>> = {
  numbers: { title: 'Cómo le dices a cada número', body: () => <HomeWordsEditor /> },
  metrics: { title: 'Tus números', body: () => <NumbersPicker /> },
  shortcuts: { title: 'Tus atajos', body: () => <ShortcutsPicker /> },
};

/** Acomodar Inicio viéndolo: mover, quitar, agregar y cambiar cada parte ahí mismo. */
export function HomeEditor({
  sections,
  onDone,
}: {
  sections: Record<HomeSectionId, ReactNode>;
  onDone: () => void;
}) {
  const settings = useData((s) => s.settings);
  const update = useData((s) => s.updateSettings);
  const [before] = useState<Partial<Settings>>(() => ({
    home: settings.home,
    metrics: settings.metrics,
    shortcuts: settings.shortcuts,
    labels: settings.labels,
  }));
  const [picking, setPicking] = useState<HomeSectionId | null>(null);
  const list = homeSections(settings.home);
  const shown = list.filter((s) => !s.hidden);
  const hidden = list.filter((s) => s.hidden);
  const save = (home: Settings['home']) => void update({ home });
  const picker = picking && PICKERS[picking];

  return (
    <section aria-label="Personalizar Inicio" className="space-y-4">
      <div className="sticky top-0 z-20 space-y-2 rounded-2xl border border-accent-300 bg-surface p-3 shadow-sm">
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 text-sm font-medium text-ink">
            Mueve, quita o cambia lo que quieras.
          </p>
          <Button size="sm" variant="ghost" onClick={() => void update(before)}>
            Deshacer
          </Button>
          <Button size="sm" onClick={onDone}>
            Listo
          </Button>
        </div>
      </div>

      {hidden.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-muted">Agregar (sale hasta arriba):</p>
          <div className="flex flex-wrap gap-2">
            {hidden.map(({ id }) => (
              <Chip
                key={id}
                onClick={() => {
                  save(placeHomeFirst(settings.home, id));
                  if (PICKERS[id]) setPicking(id);
                }}
              >
                <Plus className="mr-1 inline h-3.5 w-3.5" aria-hidden />
                {HOME_SECTION_INFO[id].label}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <ol className="space-y-4">
        {shown.map(({ id }, i) => {
          const info = HOME_SECTION_INFO[id];
          return (
            <li key={id} className="rounded-3xl border border-dashed border-accent-400 p-2">
              <div className="mb-2 flex items-center">
                <p className="min-w-0 flex-1 truncate pl-2 text-sm font-semibold text-ink">
                  {info.label}
                </p>
                {PICKERS[id] && (
                  <Button size="sm" variant="soft" onClick={() => setPicking(id)}>
                    Cambiar
                  </Button>
                )}
                {id === 'sheets' && (
                  <LinkButton size="sm" variant="soft" to="/hojas">
                    Cambiar
                  </LinkButton>
                )}
                <IconButton
                  label={`Poner primero ${info.label}`}
                  disabled={i === 0}
                  onClick={() => save(placeHomeFirst(settings.home, id))}
                  className="disabled:opacity-30"
                >
                  <ArrowUpToLine className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={`Subir ${info.label}`}
                  disabled={i === 0}
                  onClick={() => save(moveVisibleHomeSection(settings.home, id, -1))}
                  className="disabled:opacity-30"
                >
                  <ChevronUp className="h-5 w-5" />
                </IconButton>
                <IconButton
                  label={`Bajar ${info.label}`}
                  disabled={i === shown.length - 1}
                  onClick={() => save(moveVisibleHomeSection(settings.home, id, 1))}
                  className="disabled:opacity-30"
                >
                  <ChevronDown className="h-5 w-5" />
                </IconButton>
                {!HOME_REQUIRED.includes(id) && (
                  <IconButton
                    label={`Quitar ${info.label}`}
                    onClick={() => save(toggleHomeSection(settings.home, id, false))}
                  >
                    <X className="h-4 w-4" />
                  </IconButton>
                )}
              </div>
              {/* Se ve como queda, pero sin abrir nada por accidente. */}
              <div inert className="peer max-h-56 space-y-3 overflow-hidden opacity-80">
                {sections[id]}
              </div>
              <p className="hidden px-2 pb-1 text-sm text-muted peer-empty:block">
                {info.hint} Aparece cuando haya algo que mostrar.
              </p>
            </li>
          );
        })}
      </ol>
      <Button block onClick={onDone}>
        Listo
      </Button>
      <Sheet
        open={!!picker}
        onClose={() => setPicking(null)}
        title={picker ? picker.title : ''}
        focusFirstField={false}
        footer={
          <Button block onClick={() => setPicking(null)}>
            Listo
          </Button>
        }
      >
        <div className="space-y-3">{picker?.body()}</div>
      </Sheet>
    </section>
  );
}
