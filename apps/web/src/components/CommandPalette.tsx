import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { ListOrdered, PenLine, Search, Settings, GraduationCap, Landmark } from 'lucide-react';
import { formatMoney, formatShortDate, normalizeText } from '@fina/core';
import { LESSONS } from '@/features/academy/lessons';
import { DESTINATIONS, useLabels } from '@/lib/destinations';
import { SETTINGS_SHORTCUTS } from '@/lib/settingsShortcuts';
import { getVisits } from '@/lib/navigation';
import { useFeatures } from '@/lib/features';
import { useData } from '@/stores/data';
import { useUI } from '@/stores/ui';
import { EmojiIcon } from './icons';
import { Sheet, cx } from './ui';
import type { ReactNode } from 'react';

interface Hit {
  id: string;
  icon: ReactNode;
  label: string;
  hint: string;
  run: () => void;
}

/** Buscador de todo: pantallas, movimientos, cuentas, ajustes y lecciones. */
export function CommandPalette() {
  const open = useUI((s) => s.paletteOpen);
  return open ? <Palette /> : null;
}

function Palette() {
  const close = () => useUI.getState().setPalette(false);
  const nav = useNavigate();
  const on = useFeatures();
  const named = useLabels();
  const txs = useData((s) => s.data.transactions);
  const accounts = useData((s) => s.data.accounts);
  const privacy = useData((s) => s.settings.privacyMode);
  const [q, setQ] = useState('');
  const [at, setAt] = useState(0);
  const newest = useMemo(() => [...txs].sort((a, b) => b.date.localeCompare(a.date)), [txs]);
  const nq = normalizeText(q).trim();
  const cls = 'h-4 w-4';

  const go = (to: string) => () => void nav(to);
  const screens = DESTINATIONS.filter((t) => !t.feature || on(t.feature));
  const visits = getVisits();
  const tile = (t: (typeof screens)[number]): Hit => ({
    id: t.to,
    icon: <EmojiIcon emoji={t.emoji} className={cls} />,
    label: named(t.to, t.label),
    hint: 'Pantalla',
    run: go(t.to),
  });
  const hits: Hit[] = !nq
    ? [...screens]
        .sort((a, b) => (visits[b.to] ?? 0) - (visits[a.to] ?? 0))
        .slice(0, 7)
        .map(tile)
    : [
        // El nombre pesa más que las palabras relacionadas.
        ...screens
          .map((t) => {
            const name = normalizeText(`${named(t.to, '')} ${t.label}`);
            const rank = name.includes(nq)
              ? 0
              : normalizeText(t.keywords ?? '').includes(nq)
                ? 1
                : 2;
            return { t, rank };
          })
          .filter((x) => x.rank < 2)
          .sort((a, b) => a.rank - b.rank)
          .slice(0, 6)
          .map((x) => tile(x.t)),
        ...accounts
          .filter((a) => !a.archived && normalizeText(a.name).includes(nq))
          .slice(0, 4)
          .map((a) => ({
            id: `a:${a.id}`,
            icon: <Landmark className={cls} />,
            label: a.name,
            hint: 'Cuenta',
            run: go(`/cuentas/${a.id}`),
          })),
        ...newest
          .filter((t) => normalizeText(`${t.description} ${t.merchant ?? ''}`).includes(nq))
          .slice(0, 5)
          .map((t) => ({
            id: `t:${t.id}`,
            icon: <ListOrdered className={cls} />,
            label: t.description,
            hint: `${formatShortDate(t.date)}${privacy ? '' : ` · ${formatMoney(t.amountCents, { currency: t.currency })}`}`,
            run: () => useUI.getState().editTx(t.id),
          })),
        ...SETTINGS_SHORTCUTS.filter((x) => normalizeText(`${x.label} ${x.keywords}`).includes(nq))
          .slice(0, 3)
          .map((x) => ({
            id: `s:${x.label}`,
            icon: <Settings className={cls} />,
            label: x.label,
            hint: 'Ajuste',
            run: go(x.to),
          })),
        ...LESSONS.filter((l) => normalizeText(l.title).includes(nq))
          .slice(0, 3)
          .map((l) => ({
            id: `l:${l.id}`,
            icon: <GraduationCap className={cls} />,
            label: l.title,
            hint: 'Lección',
            run: go(`/aprende/${l.id}`),
          })),
      ];
  if (/\d/.test(nq) && /[a-z]/.test(nq))
    hits.push({
      id: 'new',
      icon: <PenLine className={cls} />,
      label: `Anotar “${q.trim()}”`,
      hint: 'Movimiento nuevo',
      run: () => useUI.getState().openCapture(q.trim()),
    });
  const index = Math.min(at, Math.max(0, hits.length - 1));
  const pick = (h: Hit | undefined) => {
    if (!h) return;
    close();
    // Primero se cierra esta ventana, para que la siguiente se quede con el cursor.
    setTimeout(h.run, 0);
  };

  return (
    <Sheet open onClose={close} title="Buscar en Fina">
      <div className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 focus-within:border-accent-500">
        <Search className="h-4 w-4 text-muted" aria-hidden />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="palette-list"
          aria-activedescendant={hits[index] ? `palette-${index}` : undefined}
          aria-label="Buscar pantallas, movimientos, cuentas y ajustes"
          placeholder="Tarjetas, tacos, pin…"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              const n = hits.length || 1;
              setAt((index + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);
            } else if (e.key === 'Enter') {
              e.preventDefault();
              pick(hits[index]);
            }
          }}
          className="min-w-0 flex-1 bg-transparent py-3 text-ink outline-none"
        />
      </div>
      <ul id="palette-list" role="listbox" aria-label="Resultados" className="mt-2">
        {hits.map((h, i) => (
          <li key={h.id} id={`palette-${i}`} role="option" aria-selected={i === index}>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => pick(h)}
              onMouseMove={() => i !== index && setAt(i)}
              className={cx(
                'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left',
                i === index && 'bg-accent-50 dark:bg-accent-950/60',
              )}
            >
              <span className="text-muted">{h.icon}</span>
              <span className="min-w-0 flex-1 truncate font-medium text-ink">{h.label}</span>
              <span className="shrink-0 text-sm text-muted">{h.hint}</span>
            </button>
          </li>
        ))}
      </ul>
      {nq && !hits.length && (
        <p className="py-6 text-center text-muted">No encontré nada con “{q.trim()}”.</p>
      )}
    </Sheet>
  );
}
