import { CatIcon, CATEGORY_ICON_GROUPS, IconPicker } from '@/components/icons';
import { useEffect, useState } from 'react';
import { CornerDownRight, Plus } from 'lucide-react';
import { newId, normalizeText, type Category, type Rule } from '@fina/core';
import { applyChanges, saveDoc, type Change } from '@/lib/actions';
import { getDocs, useData } from '@/stores/data';
import {
  Button,
  Card,
  Input,
  PageHeader,
  Segmented,
  Select,
  Sheet,
  Tip,
  Toggle,
} from '@/components/ui';

function blankCategory(type: Category['type'], parent?: Category): Category {
  return {
    id: newId(),
    name: '',
    emoji: parent?.emoji?.startsWith('i:') ? parent.emoji : 'i:tag',
    color: parent?.color ?? COLORS[0]!,
    parentId: parent?.id ?? null,
    type,
    group: parent?.group ?? (type === 'income' ? 'income' : 'wants'),
    archived: false,
    system: false,
    order: (parent?.order ?? 100) + 0.5,
  };
}

/** Palabras con las que se reconoce una categoría al escribir (se guardan como reglas). */
function keywordRules(categoryId: string): Rule[] {
  return getDocs('rules').filter(
    (r) => !r.learned && r.set.categoryId === categoryId && r.match.contains,
  );
}

const COLORS = [
  '#ea580c',
  '#d97706',
  '#16a34a',
  '#0891b2',
  '#2563eb',
  '#7c3aed',
  '#db2777',
  '#dc2626',
  '#475569',
  '#0d9488',
];

export default function CategoriesPage() {
  const categories = useData((s) => s.data.categories);
  const [type, setType] = useState<Category['type']>('expense');
  const [editing, setEditing] = useState<Category | null>(null);
  const all = categories.filter((c) => c.type === type && c.id !== 'adjustment');
  const parents = all
    .filter((c) => !c.parentId || !all.some((p) => p.id === c.parentId))
    .sort((a, b) => Number(a.archived) - Number(b.archived) || a.order - b.order);
  const childrenOf = (id: string) =>
    all.filter((c) => c.parentId === id).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-4">
      <PageHeader
        title="Categorías"
        subtitle="Cambia íconos y colores, y crea subcategorías (p. ej. Deporte → Fútbol de Mateo)."
        back
        actions={
          <Button size="sm" onClick={() => setEditing(blankCategory(type))}>
            <Plus className="h-4 w-4" /> Nueva
          </Button>
        }
      />
      <Segmented
        value={type}
        onChange={setType}
        options={[
          { value: 'expense', label: 'Gastos' },
          { value: 'income', label: 'Ingresos' },
        ]}
      />
      <Card className="p-2">
        {parents.map((c) => (
          <div key={c.id}>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setEditing(c)}
                className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-surface-2"
              >
                <CatIcon category={c} />
                <span className="min-w-0 flex-1">
                  <span className={c.archived ? 'text-muted line-through' : 'font-medium text-ink'}>
                    {c.name}
                  </span>
                  <span className="block text-xs text-muted">
                    {
                      {
                        needs: 'Necesidad',
                        wants: 'Gusto',
                        savings: 'Ahorro',
                        income: '',
                        none: '',
                      }[c.group]
                    }
                  </span>
                </span>
              </button>
              {!c.archived && (
                <button
                  type="button"
                  aria-label={`Agregar subcategoría a ${c.name}`}
                  onClick={() => setEditing(blankCategory(type, c))}
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-accent-700 hover:bg-accent-50 dark:text-accent-300 dark:hover:bg-accent-950/40"
                >
                  + Sub
                </button>
              )}
            </div>
            {childrenOf(c.id).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => setEditing(sub)}
                className="ml-6 flex w-[calc(100%-1.5rem)] items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-surface-2"
              >
                <CornerDownRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                <CatIcon category={sub} size="sm" />
                <span
                  className={sub.archived ? 'text-sm text-muted line-through' : 'text-sm text-ink'}
                >
                  {sub.name}
                </span>
              </button>
            ))}
          </div>
        ))}
      </Card>
      <Tip>
        Ejemplo: en <b>Deporte y gym</b> toca <b>+ Sub</b> y crea “Fútbol de Mateo” con el ícono de
        pelota. Ponle la palabra “futbol” y cuando escribas “futbol 300” se irá ahí solo.
      </Tip>
      <CategorySheet value={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function CategorySheet({ value, onClose }: { value: Category | null; onClose: () => void }) {
  const [d, setD] = useState<Category | null>(value);
  const [keywords, setKeywords] = useState('');
  const categories = useData((s) => s.data.categories);
  useEffect(() => {
    setD(value);
    setKeywords(
      value
        ? keywordRules(value.id)
            .map((r) => r.match.contains)
            .join(', ')
        : '',
    );
  }, [value]);
  if (!d) return null;

  async function save(cat: Category) {
    await saveDoc('categories', cat, 'Categoría guardada');
    // Palabras clave → reglas (agregar las nuevas, quitar las que ya no están).
    const wanted = new Set(
      keywords
        .split(',')
        .map((k) => normalizeText(k))
        .filter((k) => k.length >= 3),
    );
    const current = keywordRules(cat.id);
    const changes: Change[] = [];
    for (const r of current)
      if (!wanted.has(normalizeText(r.match.contains ?? '')))
        changes.push({ space: 'personal', col: 'rules', before: r, after: null });
    const have = new Set(current.map((r) => normalizeText(r.match.contains ?? '')));
    for (const k of wanted)
      if (!have.has(k))
        changes.push({
          space: 'personal',
          col: 'rules',
          before: null,
          after: {
            id: newId(),
            match: { contains: k },
            set: { categoryId: cat.id },
            priority: 20,
            learned: false,
            hits: 0,
            createdAt: new Date().toISOString(),
          },
        });
    if (changes.length) await applyChanges(changes);
  }
  return (
    <Sheet
      open={!!value}
      onClose={onClose}
      title={d.name ? 'Editar categoría' : 'Nueva categoría'}
      footer={
        <Button
          block
          disabled={!d.name}
          onClick={() => {
            void save({ ...d, name: d.name.trim() });
            onClose();
          }}
        >
          Guardar
        </Button>
      }
    >
      <div className="space-y-4">
        <div>
          <Input
            label="Nombre"
            value={d.name}
            onChange={(e) => setD({ ...d, name: e.target.value })}
            placeholder={d.parentId ? 'Ej. Fútbol de Mateo' : 'Ej. Colegiatura'}
            maxLength={40}
            autoFocus={!d.name}
          />
        </div>
        <Input
          label="Palabras para reconocerla (opcional)"
          value={keywords}
          onChange={(e) => setKeywords(e.target.value)}
          placeholder="Ej. futbol, uniforme, liga"
          hint="Separadas por coma. Si escribes una de ellas al anotar, el gasto se va a esta categoría."
        />
        <IconPicker
          value={d.emoji}
          onChange={(v) => setD({ ...d, emoji: v })}
          groups={CATEGORY_ICON_GROUPS}
        />
        <div>
          <p className="mb-1.5 text-sm font-medium text-ink">Color</p>
          <div className="flex flex-wrap gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`Color ${c}`}
                onClick={() => setD({ ...d, color: c })}
                className="h-9 w-9 rounded-full ring-offset-2 ring-offset-surface"
                style={{
                  background: c,
                  boxShadow: d.color === c ? `0 0 0 3px ${c}55` : undefined,
                  outline: d.color === c ? '2px solid var(--ink)' : undefined,
                }}
              />
            ))}
          </div>
        </div>
        {d.type === 'expense' && (
          <Select
            label="Tipo (para repartir por porcentajes)"
            value={d.group}
            onChange={(e) => setD({ ...d, group: e.target.value as Category['group'] })}
            options={[
              { value: 'needs', label: 'Necesidad' },
              { value: 'wants', label: 'Gusto' },
              { value: 'savings', label: 'Ahorro / deudas' },
            ]}
          />
        )}
        <Select
          label="Subcategoría de (opcional)"
          value={d.parentId ?? ''}
          onChange={(e) => setD({ ...d, parentId: e.target.value || null })}
          options={[
            { value: '', label: 'Ninguna' },
            ...categories
              .filter((c) => c.type === d.type && c.id !== d.id && !c.parentId)
              .map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
        {!d.system && (
          <Toggle
            label="Archivada"
            description="Se oculta al elegir categoría, pero se conserva el historial."
            checked={d.archived}
            onChange={(v) => setD({ ...d, archived: v })}
          />
        )}
      </div>
    </Sheet>
  );
}
