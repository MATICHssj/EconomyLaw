import { ArrowUp } from 'lucide-react';
import { CARD_PARTS, CARD_WAYS, cardPartsOf, cardWayOf, type CardPart } from '@fina/core';
import { cx, IconButton } from '@/components/ui';
import { useData } from '@/stores/data';

/** Cada quien lleva sus tarjetas a su modo: elige una forma o combina las partes que quiera. */
export function CardWays() {
  const saved = useData((s) => s.settings.cardParts);
  const update = useData((s) => s.updateSettings);
  const parts = cardPartsOf(saved);
  const way = cardWayOf(parts);
  const save = (next: CardPart[]) => void update({ cardParts: next });
  const off = (Object.keys(CARD_PARTS) as CardPart[]).filter((id) => !parts.includes(id));
  return (
    <div className="space-y-4">
      <div className="space-y-2" role="radiogroup" aria-label="Forma de llevar tus tarjetas">
        {CARD_WAYS.map((w) => (
          <button
            key={w.id}
            type="button"
            role="radio"
            aria-checked={way === w.id}
            onClick={() => save(w.parts)}
            className={cx(
              'block w-full rounded-2xl border p-3 text-left transition',
              way === w.id
                ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/40'
                : 'border-line hover:border-accent-300',
            )}
          >
            <span className="block font-semibold text-ink">{w.label}</span>
            <span className="block text-sm text-muted">{w.hint}</span>
          </button>
        ))}
      </div>
      <div>
        <p className="font-semibold text-ink">{way ? 'O combina las partes' : 'Tu combinación'}</p>
        <p className="mb-1 text-sm text-muted">Quita, agrega o sube lo que quieras ver primero.</p>
        <ul className="divide-y divide-line">
          {[...parts, ...off].map((id, i) => {
            const on = i < parts.length;
            const { label, hint } = CARD_PARTS[id];
            return (
              <li key={id} className="flex items-center gap-2 py-2">
                <label className="flex min-w-0 flex-1 items-center gap-3">
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 accent-[var(--a-600)]"
                    checked={on}
                    disabled={on && parts.length === 1}
                    onChange={() => save(on ? parts.filter((x) => x !== id) : [...parts, id])}
                  />
                  <span className="min-w-0">
                    <span className="block font-medium text-ink">{label}</span>
                    <span className="block text-xs text-muted">{hint}</span>
                  </span>
                </label>
                {on && i > 0 && (
                  <IconButton
                    label={`Subir ${label}`}
                    onClick={() => {
                      const next = [...parts];
                      next.splice(i - 1, 0, ...next.splice(i, 1));
                      save(next);
                    }}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </IconButton>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
