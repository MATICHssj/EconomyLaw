import { X } from 'lucide-react';
import { HOME_WORDS, METRICS, placeHomeFirst, type MetricId } from '@fina/core';
import { Chip, Input, Select } from '@/components/ui';
import { DESTINATIONS, useLabels } from '@/lib/destinations';
import { useFeatures } from '@/lib/features';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';

/** Elegir los números de Inicio. Los primeros que pones suben hasta arriba. */
export function NumbersPicker() {
  const { metrics, home } = useData((s) => s.settings);
  const update = useData((s) => s.updateSettings);
  const named = useLabels();
  return (
    <>
      <p className="text-sm text-muted">Hasta 6. Salen en el orden en que los toques.</p>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(METRICS) as MetricId[]).map((id) => {
          const active = metrics.includes(id);
          return (
            <Chip
              key={id}
              active={active}
              onClick={() => {
                if (active) void update({ metrics: metrics.filter((m) => m !== id) });
                else if (metrics.length < 6)
                  void update({
                    metrics: [...metrics, id],
                    ...(metrics.length ? {} : { home: placeHomeFirst(home, 'metrics') }),
                  });
                else toast('Ya tienes 6. Quita uno para poner otro.');
              }}
            >
              {named(`metric:${id}`, METRICS[id])}
            </Chip>
          );
        })}
      </div>
    </>
  );
}

/** Elegir los atajos de Inicio. */
export function ShortcutsPicker() {
  const { shortcuts, home } = useData((s) => s.settings);
  const update = useData((s) => s.updateSettings);
  const on = useFeatures();
  const named = useLabels();
  const label = (to: string) => named(to, DESTINATIONS.find((d) => d.to === to)?.label ?? to);
  return (
    <>
      <p className="text-sm text-muted">Hasta 8 pantallas a un toque.</p>
      {shortcuts.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {shortcuts.map((to) => (
            <button
              key={to}
              type="button"
              aria-label={`Quitar atajo ${label(to)}`}
              onClick={() => void update({ shortcuts: shortcuts.filter((x) => x !== to) })}
              className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1.5 text-sm font-medium text-ink"
            >
              {label(to)} <X className="h-3.5 w-3.5 text-muted" />
            </button>
          ))}
        </div>
      )}
      {shortcuts.length < 8 && (
        <Select
          label="Agregar atajo"
          value=""
          onChange={(e) =>
            e.target.value &&
            void update({
              shortcuts: [...shortcuts, e.target.value],
              ...(shortcuts.length ? {} : { home: placeHomeFirst(home, 'shortcuts') }),
            })
          }
          options={[
            { value: '', label: 'Elige una pantalla…' },
            ...DESTINATIONS.filter(
              (d) => (!d.feature || on(d.feature)) && !shortcuts.includes(d.to),
            ).map((d) => ({ value: d.to, label: named(d.to, d.label) })),
          ]}
        />
      )}
    </>
  );
}

/** Tus palabras para el resumen de Inicio. Vacío = como viene. */
export function HomeWordsEditor() {
  const labels = useData((s) => s.settings.labels);
  const update = useData((s) => s.updateSettings);
  return (
    <>
      <p className="text-sm text-muted">Ponle tus palabras. Si lo dejas vacío, queda como viene.</p>
      {Object.entries(HOME_WORDS).map(([k, word]) => {
        const key = `home:${k}`;
        return (
          <Input
            key={k}
            label={word}
            defaultValue={labels[key] ?? ''}
            placeholder={word}
            maxLength={30}
            onKeyDown={(e) => {
              // Cerrar con el teclado también guarda.
              if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
            }}
            onBlur={(e) => {
              const name = e.target.value.trim();
              const now = useData.getState().settings.labels;
              if (name === (now[key] ?? '')) return;
              const { [key]: _old, ...rest } = now;
              void update({ labels: name ? { ...rest, [key]: name } : rest });
            }}
          />
        );
      })}
    </>
  );
}
