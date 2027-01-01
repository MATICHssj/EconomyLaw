import { useState } from 'react';
import { Bookmark, X } from 'lucide-react';
import { newId, type SavedView } from '@fina/core';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';
import { Button, Chip, IconButton, Input, Sheet } from '@/components/ui';

export type ViewFilters = Omit<SavedView, 'id' | 'name'>;

const same = (v: SavedView, f: ViewFilters) =>
  v.q === f.q &&
  v.kind === f.kind &&
  v.accountId === f.accountId &&
  v.categoryId === f.categoryId &&
  v.period === f.period &&
  (!!v.period || (v.from === f.from && v.to === f.to));

/** Tus vistas: filtros con nombre para volver a ellos con un toque. */
export function SavedViews({
  current,
  active,
  onPick,
}: {
  current: ViewFilters;
  /** Hay algún filtro puesto que valga la pena guardar. */
  active: boolean;
  onPick: (v: ViewFilters | null) => void;
}) {
  const views = useData((s) => s.settings.savedViews);
  const update = useData((s) => s.updateSettings);
  const [name, setName] = useState<string | null>(null);
  const on = views.find((v) => same(v, current));
  if (!views.length && !active) return null;

  async function save() {
    const n = name?.trim();
    if (!n) return;
    setName(null);
    // Avisar hasta que ya quedó en el teléfono: si no, al recargar se podía perder.
    await update({ savedViews: [...views, { ...current, id: newId(), name: n }] });
    toast(`Vista “${n}” guardada`, 'success');
  }

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Mis vistas">
      {views.map((v) => (
        <Chip key={v.id} active={v === on} onClick={() => onPick(v === on ? null : v)}>
          <Bookmark className="mr-1 inline h-3.5 w-3.5" aria-hidden />
          {v.name}
        </Chip>
      ))}
      {on && (
        <IconButton
          label={`Borrar la vista ${on.name}`}
          onClick={() => {
            void update({ savedViews: views.filter((v) => v !== on) });
            toast(`Vista “${on.name}” borrada`, 'success', [
              { label: 'Deshacer', onClick: () => void update({ savedViews: views }) },
            ]);
          }}
        >
          <X className="h-4 w-4" />
        </IconButton>
      )}
      {active && !on && views.length < 12 && (
        <Button size="sm" variant="ghost" onClick={() => setName('')}>
          <Bookmark className="h-4 w-4" /> Guardar esta vista
        </Button>
      )}
      <Sheet
        open={name !== null}
        onClose={() => setName(null)}
        title="Guardar esta vista"
        footer={
          <Button block disabled={!name?.trim()} onClick={() => void save()}>
            Guardar
          </Button>
        }
      >
        <Input
          label="¿Cómo se llama?"
          value={name ?? ''}
          maxLength={30}
          placeholder="Comidas del mes"
          hint="Guarda la búsqueda y los filtros que tienes puestos."
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void save()}
        />
      </Sheet>
    </div>
  );
}
