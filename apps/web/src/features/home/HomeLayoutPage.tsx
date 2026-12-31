import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  HOME_REQUIRED,
  HOME_SECTION_INFO,
  homeSections,
  moveHomeSection,
  toggleHomeSection,
} from '@fina/core';
import { config } from '@/config';
import { isCapacitor } from '@/lib/pwa';
import { useData } from '@/stores/data';
import { toast } from '@/stores/ui';
import {
  Badge,
  Button,
  Card,
  CardTitle,
  IconButton,
  LinkButton,
  PageHeader,
  Tip,
  Toggle,
  cx,
} from '@/components/ui';

/** Inicio a tu gusto: modo sencillo, qué partes ves y en qué orden, y el widget. */
export default function HomeLayoutPage() {
  const settings = useData((s) => s.settings);
  const updateSettings = useData((s) => s.updateSettings);
  const list = homeSections(settings.home);
  const custom = settings.home.order.length > 0 || settings.home.hidden.length > 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Inicio a tu gusto"
        subtitle="Mueve, oculta o deja solo lo esencial."
        back
      />

      <LinkButton to="/a-tu-modo" variant="soft" size="sm">
        Elegir estilo, números y atajos
      </LinkButton>

      <Card>
        <Toggle
          label="Modo sencillo"
          description="Letras grandes y solo 4 botones: anotar un gasto, me entró dinero, lo que debo pagar y en qué se fue."
          checked={settings.simpleMode}
          onChange={(v) => void updateSettings({ simpleMode: v })}
        />
      </Card>

      <Card className={cx('p-2', settings.simpleMode && 'opacity-60')}>
        <CardTitle className="px-2 pt-2">Qué ves en Inicio y en qué orden</CardTitle>
        {settings.simpleMode && (
          <p className="px-2 pb-2 text-sm text-muted">
            Esto aplica cuando apagas el modo sencillo.
          </p>
        )}
        <ol>
          {list.map((s, i) => {
            const info = HOME_SECTION_INFO[s.id];
            const required = HOME_REQUIRED.includes(s.id);
            return (
              <li
                key={s.id}
                className="flex items-center gap-2 rounded-xl px-2 py-2 odd:bg-surface-2/40"
              >
                <div className="flex flex-col">
                  <IconButton
                    label={`Subir ${info.label}`}
                    disabled={i === 0}
                    onClick={() =>
                      void updateSettings({ home: moveHomeSection(settings.home, s.id, -1) })
                    }
                    className="h-8 w-8 disabled:opacity-30"
                  >
                    <ChevronUp className="h-4 w-4" />
                  </IconButton>
                  <IconButton
                    label={`Bajar ${info.label}`}
                    disabled={i === list.length - 1}
                    onClick={() =>
                      void updateSettings({ home: moveHomeSection(settings.home, s.id, 1) })
                    }
                    className="h-8 w-8 disabled:opacity-30"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </IconButton>
                </div>
                <div className={cx('min-w-0 flex-1', s.hidden && 'opacity-50')}>
                  <p className="font-medium text-ink">{info.label}</p>
                  <p className="text-sm text-muted">{info.hint}</p>
                </div>
                {required ? (
                  <Badge>Siempre</Badge>
                ) : (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!s.hidden}
                    aria-label={`Mostrar ${info.label}`}
                    onClick={() =>
                      void updateSettings({
                        home: toggleHomeSection(settings.home, s.id, s.hidden),
                      })
                    }
                    className={cx(
                      'relative h-7 w-12 shrink-0 rounded-full transition',
                      !s.hidden ? 'bg-accent-600' : 'bg-line',
                    )}
                  >
                    <span
                      className={cx(
                        'absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all',
                        !s.hidden ? 'left-[1.375rem]' : 'left-0.5',
                      )}
                    />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        {custom && (
          <Button
            variant="ghost"
            block
            className="mt-1"
            onClick={() => {
              const prev = settings.home;
              void updateSettings({ home: { order: [], hidden: [] } });
              toast('Inicio quedó como venía.', 'success', [
                { label: 'Deshacer', onClick: () => void updateSettings({ home: prev }) },
              ]);
            }}
          >
            Dejarlo como venía
          </Button>
        )}
      </Card>

      {(config.androidApp || isCapacitor()) && (
        <Card className="space-y-2">
          <CardTitle>Widget en tu teléfono (Android)</CardTitle>
          <p className="text-sm text-muted">
            Ve cuánto tienes disponible hoy sin abrir la app, y anota un gasto con un toque.
          </p>
          {isCapacitor() ? (
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ink">
              <li>Mantén presionado un espacio vacío de la pantalla de tu teléfono.</li>
              <li>Toca “Widgets” y busca Fina.</li>
              <li>Arrástralo a donde quieras.</li>
            </ol>
          ) : (
            <LinkButton to="/instalar" variant="soft" size="sm">
              Bajar la app de Android
            </LinkButton>
          )}
        </Card>
      )}

      <Tip emoji="i:sliders">
        Tus cambios se guardan solos. Si algo no te gusta, “Dejarlo como venía” lo regresa.
      </Tip>
    </div>
  );
}
