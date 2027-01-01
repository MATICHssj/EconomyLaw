import { useState, type ReactNode } from 'react';
import { ArrowRight, X } from 'lucide-react';
import {
  ACCENT_PALETTES,
  APP_STYLES,
  applyStyle,
  HOME_WORDS,
  METRICS,
  MONEY_PLACES,
  NAV_CHOICES,
  type AccentName,
  type MetricId,
  type Settings,
  type StyleId,
} from '@fina/core';
import { EmojiIcon } from '@/components/icons';
import {
  Button,
  Card,
  CardTitle,
  Chip,
  Input,
  LinkButton,
  PageHeader,
  Segmented,
  Select,
  cx,
} from '@/components/ui';
import { DESTINATIONS, SECTIONS, useLabels } from '@/lib/destinations';
import { CardWays } from '@/features/cardpots/CardWays';
import { useFeatures } from '@/lib/features';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';

const FONT_OPTIONS = [
  { value: 'sm', label: 'A' },
  { value: 'md', label: 'A+' },
  { value: 'lg', label: 'A++' },
  { value: 'xl', label: 'A+++' },
] as const;

/** Fina a tu modo: estilo, barra, atajos, números, colores y nombres. */
export default function StylePage() {
  const settings = useData((s) => s.settings);
  const update = useData((s) => s.updateSettings);
  const on = useFeatures();

  function choose(id: StyleId, label: string) {
    const patch = applyStyle(id, settings, on);
    // Solo se regresa lo que el estilo cambió.
    const before = Object.fromEntries(
      Object.keys(patch).map((k) => [k, settings[k as keyof Settings]]),
    ) as Partial<Settings>;
    void update(patch);
    toast(`Listo: “${label}”`, 'success', [
      { label: 'Deshacer', onClick: () => void update(before) },
    ]);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Fina a tu modo"
        subtitle="Elige un estilo para empezar y cambia lo que quieras. Tus datos no se tocan."
        back
      />
      <Card>
        <CardTitle>¿Cómo te gusta llevarlo?</CardTitle>
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Estilo">
          {APP_STYLES.filter((s) => s.id !== 'different' || settings.style === s.id).map((s) => {
            const active = (settings.style ?? 'original') === s.id;
            return (
              <button
                key={s.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => choose(s.id, s.label)}
                className={cx(
                  'flex items-center gap-3 rounded-2xl border p-3 text-left transition',
                  active
                    ? 'border-accent-500 bg-accent-50 dark:bg-accent-950/40'
                    : 'border-line hover:border-accent-300',
                )}
              >
                <EmojiIcon
                  emoji={s.icon}
                  className="h-6 w-6 shrink-0 text-accent-700 dark:text-accent-200"
                />
                <span>
                  <span className="block font-semibold text-ink">{s.label}</span>
                  <span className="block text-sm text-muted">{s.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      <Look />
      <NavBar />
      <PickNumbers />
      <PickShortcuts />
      {on('creditCards') && (
        <Card>
          <CardTitle>Cómo llevas tus tarjetas</CardTitle>
          <CardWays />
        </Card>
      )}
      <Names />

      <Card className="space-y-2">
        <CardTitle>Más ajustes</CardTitle>
        <div className="flex flex-wrap gap-2">
          <LinkButton to="/inicio-a-tu-gusto" variant="soft" size="sm">
            Ordenar Inicio
          </LinkButton>
          <LinkButton to="/categorias" variant="soft" size="sm">
            Tus categorías
          </LinkButton>
          <LinkButton to="/ajustes#funciones" variant="soft" size="sm">
            Prender o apagar funciones
          </LinkButton>
        </div>
      </Card>
    </div>
  );
}

function Labelled({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-ink">{text}</p>
      {children}
    </div>
  );
}

function Look() {
  const settings = useData((s) => s.settings);
  const update = useData((s) => s.updateSettings);
  return (
    <Card className="space-y-4">
      <CardTitle>Cómo se ve</CardTitle>
      <div className="grid grid-cols-4 gap-3" role="radiogroup" aria-label="Color">
        {(Object.keys(ACCENT_PALETTES) as AccentName[]).map((a) => (
          <button
            key={a}
            type="button"
            role="radio"
            aria-checked={settings.accent === a}
            onClick={() => void update({ accent: a })}
            className="flex flex-col items-center gap-1 text-xs text-muted"
          >
            <span
              className={cx(
                'h-10 w-10 rounded-full ring-offset-2 ring-offset-surface',
                settings.accent === a && 'ring-2 ring-ink',
              )}
              style={{ background: ACCENT_PALETTES[a].shades['600'] }}
            />
            {ACCENT_PALETTES[a].label}
          </button>
        ))}
      </div>
      <Labelled text="Tema">
        <Segmented
          label="Tema"
          value={settings.theme}
          onChange={(theme) => void update({ theme })}
          options={[
            { value: 'system', label: 'Automático' },
            { value: 'light', label: 'Claro' },
            { value: 'dark', label: 'Oscuro' },
          ]}
        />
      </Labelled>
      <Labelled text="Espacio">
        <Segmented
          label="Espacio"
          value={settings.density}
          onChange={(density) => void update({ density })}
          options={[
            { value: 'cozy', label: 'Con espacio' },
            { value: 'compact', label: 'Compacto' },
          ]}
        />
      </Labelled>
      <Labelled text="Tamaño de letra">
        <Segmented
          label="Tamaño de letra"
          value={settings.fontScale}
          onChange={(fontScale) => void update({ fontScale })}
          options={[...FONT_OPTIONS]}
        />
      </Labelled>
      <Labelled text="Ver tus números por">
        <Segmented
          label="Ver tus números por"
          value={settings.periodView}
          onChange={(periodView) => void update({ periodView })}
          options={[
            { value: 'month', label: 'Mes' },
            { value: 'quincena', label: 'De pago a pago' },
          ]}
        />
      </Labelled>
    </Card>
  );
}

/** Los dos lugares libres de la barra de abajo. */
function NavBar() {
  const settings = useData((s) => s.settings);
  const update = useData((s) => s.updateSettings);
  const on = useFeatures();
  const named = useLabels();
  const available = NAV_CHOICES.filter((c) => !c.feature || on(c.feature));
  const usual = ['/movimientos', on('calendar') ? '/calendario' : '/pagos'];
  const mine = settings.nav.filter((to) => available.some((a) => a.to === to));
  const now = [...mine, ...usual.filter((u) => !mine.includes(u))].slice(0, 2);
  const put = (i: number, to: string) => {
    const next = [...now];
    // Si ya estaba en el otro lugar, se intercambian.
    if (next[1 - i] === to) next[1 - i] = next[i]!;
    next[i] = to;
    void update({ nav: next });
  };
  return (
    <Card className="space-y-3">
      <CardTitle>Los botones de abajo</CardTitle>
      <p className="text-sm text-muted">
        Inicio, Anotar y Más siempre están. Los otros dos los eliges tú.
      </p>
      <div className="grid grid-cols-2 gap-3">
        {[0, 1].map((i) => (
          <Select
            key={i}
            label={i === 0 ? 'Primero' : 'Segundo'}
            value={now[i]}
            onChange={(e) => put(i, e.target.value)}
            options={available.map((c) => ({ value: c.to, label: named(c.to, c.label) }))}
          />
        ))}
      </div>
    </Card>
  );
}

function PickNumbers() {
  const metrics = useData((s) => s.settings.metrics);
  const update = useData((s) => s.updateSettings);
  return (
    <Card className="space-y-3">
      <CardTitle>Tus números en Inicio</CardTitle>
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
                else if (metrics.length < 6) void update({ metrics: [...metrics, id] });
                else toast('Ya tienes 6. Quita uno para poner otro.');
              }}
            >
              {METRICS[id]}
            </Chip>
          );
        })}
      </div>
    </Card>
  );
}

function PickShortcuts() {
  const shortcuts = useData((s) => s.settings.shortcuts);
  const update = useData((s) => s.updateSettings);
  const on = useFeatures();
  const named = useLabels();
  const label = (to: string) => named(to, DESTINATIONS.find((d) => d.to === to)?.label ?? to);
  return (
    <Card className="space-y-3">
      <CardTitle>Tus atajos en Inicio</CardTitle>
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
            e.target.value && void update({ shortcuts: [...shortcuts, e.target.value] })
          }
          options={[
            { value: '', label: 'Elige una pantalla…' },
            ...DESTINATIONS.filter(
              (d) => (!d.feature || on(d.feature)) && !shortcuts.includes(d.to),
            ).map((d) => ({ value: d.to, label: named(d.to, d.label) })),
          ]}
        />
      )}
    </Card>
  );
}

/** Además de las pantallas, también cambian de nombre los números y las partes de la tarjeta. */
const EXTRA_NAMES = [
  ...Object.entries(HOME_WORDS).map(([k, v]) => ({ to: `home:${k}`, label: `En Inicio: ${v}` })),
  ...Object.entries(METRICS).map(([k, v]) => ({ to: `metric:${k}`, label: `Número: ${v}` })),
  ...Object.entries(MONEY_PLACES).map(([k, v]) => ({ to: `card:${k}`, label: `Tarjeta: ${v}` })),
];

/** Ponle a cada sección el nombre que tú usas. */
function Names() {
  const labels = useData((s) => s.settings.labels);
  const update = useData((s) => s.updateSettings);
  const [to, setTo] = useState('');
  const [name, setName] = useState('');
  const original = (path: string) =>
    EXTRA_NAMES.find((x) => x.to === path)?.label ??
    DESTINATIONS.find((d) => d.to === path)?.label ??
    NAV_CHOICES.find((c) => c.to === path)?.label ??
    path;
  const options = [
    { to: '/movimientos', label: 'Movimientos' },
    ...SECTIONS.filter((s) => s.title !== 'Aprende y configura').flatMap((s) => s.tiles),
    ...EXTRA_NAMES,
  ];
  return (
    <Card className="space-y-3">
      <CardTitle>Llámale como tú le dices</CardTitle>
      <p className="text-sm text-muted">
        Por ejemplo, “Reparte tu quincena” puede ser “Mis sobres” y “Utilizado”, “Lo que usé”.
      </p>
      {Object.entries(labels).map(([path, mine]) => (
        <div key={path} className="flex items-center gap-2 text-sm">
          <span className="min-w-0 truncate text-muted">{original(path)}</span>
          <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
          <span className="min-w-0 flex-1 truncate font-semibold text-ink">{mine}</span>
          <Button
            size="sm"
            variant="ghost"
            aria-label={`Regresar el nombre de ${original(path)}`}
            onClick={() =>
              void update({
                labels: Object.fromEntries(Object.entries(labels).filter(([k]) => k !== path)),
              })
            }
          >
            Quitar
          </Button>
        </div>
      ))}
      <Select
        label="¿Qué quieres renombrar?"
        value={to}
        onChange={(e) => {
          setTo(e.target.value);
          setName(labels[e.target.value] ?? '');
        }}
        options={[
          { value: '', label: 'Elige…' },
          ...options.map((d) => ({ value: d.to, label: d.label })),
        ]}
      />
      {to && (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <Input
              label="Tu nombre"
              value={name}
              maxLength={30}
              placeholder={original(to).replace(/^(En Inicio|Número|Tarjeta): /, '')}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <Button
            disabled={!name.trim()}
            onClick={() => {
              void update({ labels: { ...labels, [to]: name.trim() } });
              toast(`Listo: ahora se llama “${name.trim()}”`, 'success');
              setTo('');
              setName('');
            }}
          >
            Guardar
          </Button>
        </div>
      )}
    </Card>
  );
}
