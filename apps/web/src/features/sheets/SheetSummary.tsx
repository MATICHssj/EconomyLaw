import { useMemo } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ChevronRight } from 'lucide-react';
import { summarizeTracker, type Tracker, type TrackerSummary } from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import { Card, Money, ProgressBar, cx } from '@/components/ui';
import { useSheets } from '@/lib/sheets';

const toneCls = (tone?: 'good' | 'bad') =>
  tone === 'good' ? 'text-income' : tone === 'bad' ? 'text-rose-600' : 'text-ink';

export function MainNumber({ s, className }: { s: TrackerSummary; className?: string }) {
  return s.main.text !== undefined ? (
    <span className={cx('text-ink', className)}>{s.main.text}</span>
  ) : (
    <Money cents={s.main.cents ?? 0} className={cx(toneCls(s.main.tone), className)} />
  );
}

/** Las cuentas de la hoja, hasta arriba. */
export function SheetSummary({ sheet }: { sheet: Tracker }) {
  const s = useMemo(() => summarizeTracker(sheet), [sheet]);
  return (
    <Card className="space-y-3">
      <div>
        <p className="text-sm text-muted">{s.main.label}</p>
        <p className="text-3xl font-bold tracking-tight" data-testid="sheet-total">
          <MainNumber s={s} />
        </p>
      </div>
      {s.progress !== undefined && <ProgressBar value={s.progress} label={`${s.progress} %`} />}
      {s.lines.length > 0 && (
        <dl className="space-y-1 text-sm">
          {s.lines.map((l) => (
            <div key={l.label} className="flex justify-between gap-3">
              <dt className="text-muted">{l.label}</dt>
              <dd>
                <Money cents={l.cents} className={cx('font-semibold', toneCls(l.tone))} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {s.settle.length > 0 && (
        <div className="rounded-xl bg-surface-2 p-3 text-sm">
          <p className="mb-1 font-semibold text-ink">Para quedar a mano</p>
          {s.settle.map((x) => (
            <p key={`${x.from}-${x.to}`} className="flex items-center gap-1.5 text-ink">
              {x.from} <ArrowRight className="h-4 w-4 text-muted" aria-label="le da a" /> {x.to}
              <Money cents={x.cents} className="ml-auto font-semibold" />
            </p>
          ))}
        </div>
      )}
      {s.groups.length > 0 && (
        <div className={cx('grid gap-3', s.groups.length > 1 && 'grid-cols-2')}>
          {s.groups.map((g) => (
            <div key={g.title} className="rounded-xl border border-line p-3 text-sm">
              <p className="mb-1 font-semibold text-ink">{g.title}</p>
              {g.items.map((i) => (
                <div key={i.label} className="py-0.5">
                  <div className="flex justify-between gap-2">
                    <span className="min-w-0 truncate text-muted">{i.label}</span>
                    <Money cents={i.cents} className="font-semibold text-ink" />
                  </div>
                  {i.hint && <Hint text={i.hint} />}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/** Los montos dentro del texto también respetan el modo discreto. */
function Hint({ text }: { text: string }) {
  const parts = text.split(/(\$[\d,.]+)/);
  return (
    <p className="text-xs text-muted">
      {parts.map((p, i) =>
        p.startsWith('$') ? (
          <Money key={i} cents={Math.round(Number(p.replace(/[$,]/g, '')) * 100)} />
        ) : (
          p
        ),
      )}
    </p>
  );
}

/** Una hoja en la lista o en Inicio, con su número. */
export function SheetRow({ sheet }: { sheet: Tracker }) {
  const s = useMemo(() => summarizeTracker(sheet), [sheet]);
  return (
    <Link
      to={`/hojas/${sheet.id}`}
      className="flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-surface-2"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
        <EmojiIcon emoji={sheet.icon} className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium text-ink">{sheet.name}</span>
        {s.progress !== undefined ? (
          <ProgressBar value={s.progress} className="mt-1.5 max-w-40" label={`${s.progress} %`} />
        ) : (
          <span className="block text-sm text-muted">{s.main.label}</span>
        )}
      </span>
      <span className="shrink-0 text-right">
        <MainNumber s={s} className="block font-bold" />
        {s.progress !== undefined && (
          <span className="block text-xs text-muted">{s.main.label}</span>
        )}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
    </Link>
  );
}

/** Inicio: las hojas que fijaste. */
export function PinnedSheets() {
  const pinned = useSheets().filter((t) => t.pinned && !t.archived);
  if (!pinned.length) return null;
  return (
    <Card className="!p-2">
      <div className="flex items-center justify-between px-2 pt-2 pb-1">
        <h2 className="font-semibold text-ink">Mis hojas</h2>
        <Link to="/hojas" className="text-sm font-semibold text-accent-600">
          Ver todas
        </Link>
      </div>
      {pinned.map((t) => (
        <SheetRow key={t.id} sheet={t} />
      ))}
    </Card>
  );
}
