import { useMemo, useState } from 'react';
import type { Category } from '@fina/core';
import { useData } from '@/stores/data';
import { cx } from '@/components/ui';
import { CatIcon } from '@/components/icons';

/** Cuadrícula de categorías con ícono (más rápido que una lista desplegable). */
export function CategoryPicker({
  value,
  onChange,
  type = 'expense',
}: {
  value: string | null;
  onChange: (id: string) => void;
  type?: Category['type'];
}) {
  const categories = useData((s) => s.data.categories);
  const transactions = useData((s) => s.data.transactions);
  const [all, setAll] = useState(false);
  // Las que más usas, primero (así tus subcategorías no se pierden al final).
  const usage = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of transactions.slice(-600))
      if (t.categoryId) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + 1);
    return m;
  }, [transactions]);
  const list = categories
    .filter((c) => c.type === type && !c.archived && c.id !== 'adjustment')
    .sort(
      (a, b) =>
        (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0) ||
        Number(!!a.parentId && !usage.has(a.id)) - Number(!!b.parentId && !usage.has(b.id)) ||
        a.order - b.order ||
        a.name.localeCompare(b.name),
    );
  // La elegida siempre a la vista.
  const selectedHidden = value && !all && list.findIndex((c) => c.id === value) >= 15;
  if (selectedHidden) {
    const i = list.findIndex((c) => c.id === value);
    list.unshift(...list.splice(i, 1));
  }
  const shown = all ? list : list.slice(0, 15);
  return (
    <div>
      <div
        className="grid grid-cols-4 gap-2 sm:grid-cols-5"
        role="radiogroup"
        aria-label="Categoría"
      >
        {shown.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={value === c.id}
            onClick={() => onChange(c.id)}
            className={cx(
              'flex flex-col items-center gap-1 rounded-xl border p-2 text-center text-[0.7rem] leading-tight font-medium transition',
              value === c.id
                ? 'border-accent-500 bg-accent-50 text-accent-800 dark:bg-accent-950 dark:text-accent-100'
                : 'border-line text-ink hover:bg-surface-2',
            )}
          >
            <CatIcon category={c} size="sm" />
            <span className="line-clamp-2">{c.name}</span>
          </button>
        ))}
      </div>
      {list.length > 15 && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="mt-2 text-sm font-semibold text-accent-600"
        >
          {all ? 'Ver menos' : `Ver todas (${list.length})`}
        </button>
      )}
    </div>
  );
}
