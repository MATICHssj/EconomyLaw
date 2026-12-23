import {
  ALWAYS_ON,
  FEATURES,
  FEATURE_HINTS,
  LEVEL_INFO,
  LEVELS,
  featureOn,
  featuresOfLevel,
  overrideSummary,
  withOverride,
  type FeatureId,
  type Level,
} from '@fina/core';
import { useData } from '@/stores/data';
import { Badge, Button, Toggle } from '@/components/ui';

/**
 * Prende o apaga cada función, sin importar tu nivel. El nivel solo decide
 * cómo empiezas; tus datos nunca se borran al apagar algo.
 */
export function FeatureToggles() {
  const level: Level = useData((s) => s.profile?.level ?? 'basic');
  const overrides = useData((s) => s.settings.featureOverrides);
  const updateSettings = useData((s) => s.updateSettings);
  const { added, removed } = overrideSummary(level, overrides);
  const set = (f: FeatureId, on: boolean) =>
    void updateSettings({ featureOverrides: withOverride(level, overrides, f, on) });

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-surface-2 p-3 text-sm">
        {added.length || removed.length ? (
          <>
            <p className="text-ink">
              Vas en <b>{LEVEL_INFO[level].label}</b>
              {added.length > 0 && (
                <>
                  {' '}
                  y prendiste <b>{added.length}</b> {added.length === 1 ? 'función' : 'funciones'} de
                  otro nivel
                </>
              )}
              {removed.length > 0 && (
                <>
                  {added.length ? ', y ' : ' y '}apagaste <b>{removed.length}</b>
                </>
              )}
              .
            </p>
            <Button
              size="sm"
              variant="ghost"
              className="mt-1 -ml-3"
              onClick={() => void updateSettings({ featureOverrides: {} })}
            >
              Volver a lo de mi nivel
            </Button>
          </>
        ) : (
          <p className="text-muted">
            Tienes justo lo de tu nivel <b className="text-ink">{LEVEL_INFO[level].label}</b>. Prende
            o apaga lo que quieras: al apagar algo no se borra nada.
          </p>
        )}
      </div>
      {LEVELS.map((l) => {
        const list = featuresOfLevel(l).filter((f) => !ALWAYS_ON.includes(f));
        const onCount = list.filter((f) => featureOn(level, f, overrides)).length;
        return (
          <details
            key={l}
            className="group rounded-2xl border border-line"
            open={l === level || undefined}
          >
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-3">
              <span className="font-semibold text-ink">De {LEVEL_INFO[l].label}</span>
              <Badge tone={onCount === list.length ? 'good' : 'neutral'}>
                {onCount} de {list.length} prendidas
              </Badge>
            </summary>
            <div className="divide-y divide-line px-3 pb-2">
              {list.map((f) => (
                <div key={f} className="py-1.5">
                  <Toggle
                    label={FEATURES[f].label}
                    description={FEATURE_HINTS[f]}
                    checked={featureOn(level, f, overrides)}
                    onChange={(v) => set(f, v)}
                  />
                </div>
              ))}
            </div>
          </details>
        );
      })}
    </div>
  );
}
