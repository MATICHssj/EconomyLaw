import { useState } from 'react';
import { Check, Clock, UserRound } from 'lucide-react';
import {
  FEATURES,
  LEVELS,
  LEVEL_DETAILS,
  LEVEL_INFO,
  featuresOfLevel,
  type Level,
} from '@fina/core';
import { LEVEL_ICONS } from '@/components/icons';
import { Badge, Button, Segmented } from '@/components/ui';

/**
 * Explicación de cada nivel: para quién es, cuánto tiempo pide, qué trae,
 * ejemplos y cuándo subir o bajar.
 */
export function LevelGuide({
  current,
  initial,
  onUse,
}: {
  /** Tu nivel actual (para marcarlo). */
  current?: Level;
  initial?: Level;
  /** Si se pasa, muestra "Usar este nivel". */
  onUse?: (l: Level) => void;
}) {
  const [shown, setShown] = useState<Level>(initial ?? current ?? 'basic');
  const d = LEVEL_DETAILS[shown];
  const Icon = LEVEL_ICONS[shown];
  const prev = LEVELS.slice(0, LEVELS.indexOf(shown));
  return (
    <div className="space-y-4">
      <Segmented<Level>
        label="Nivel"
        value={shown}
        onChange={setShown}
        options={LEVELS.map((l) => ({ value: l, label: LEVEL_INFO[l].label }))}
      />
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
          <Icon className="h-6 w-6" strokeWidth={1.75} />
        </span>
        <div className="min-w-0">
          <p className="text-lg font-bold text-ink">
            {LEVEL_INFO[shown].label}{' '}
            {current === shown && <Badge tone="good">tu nivel</Badge>}
          </p>
          <p className="text-sm font-medium text-ink">“{LEVEL_INFO[shown].tagline}”</p>
        </div>
      </div>

      <div className="space-y-2 text-sm">
        <p className="flex gap-2 text-ink">
          <UserRound className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden />
          <span>
            <b>Para quién:</b> {d.forWho}
          </span>
        </p>
        <p className="flex gap-2 text-ink">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent-600" aria-hidden />
          <span>
            <b>Cuánto tiempo:</b> {d.time}
          </span>
        </p>
      </div>

      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink">Lo que trae</p>
        <ul className="space-y-1 text-sm">
          {d.youGet.map((x) => (
            <li key={x} className="flex gap-2 text-ink">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden /> {x}
            </li>
          ))}
        </ul>
        {prev.length > 0 && (
          <p className="mt-1.5 text-xs text-muted">
            Y todo lo de {prev.map((l) => LEVEL_INFO[l].label).join(' y ')}.
          </p>
        )}
      </div>

      <div>
        <p className="mb-1.5 text-sm font-semibold text-ink">Por ejemplo</p>
        <ul className="space-y-1.5">
          {d.examples.map((x) => (
            <li key={x} className="rounded-xl bg-surface-2 p-2.5 text-sm text-ink">
              {x}
            </li>
          ))}
        </ul>
      </div>

      <p className="text-sm text-ink">
        <b>Presupuesto:</b> {d.budget}
      </p>

      <details className="rounded-xl border border-line p-2.5 text-sm">
        <summary className="cursor-pointer font-semibold text-ink">
          Todas las funciones de {LEVEL_INFO[shown].label} ({featuresOfLevel(shown).length})
        </summary>
        <p className="mt-2 text-muted">
          {featuresOfLevel(shown)
            .map((f) => FEATURES[f].label)
            .join(' · ')}
        </p>
      </details>

      {(d.up || d.down) && (
        <div className="space-y-1 text-sm text-muted">
          {d.up && <p>{d.up}</p>}
          {d.down && <p>{d.down}</p>}
        </div>
      )}

      {onUse && current !== shown && (
        <Button block variant="soft" onClick={() => onUse(shown)}>
          Usar {LEVEL_INFO[shown].label}
        </Button>
      )}
    </div>
  );
}
