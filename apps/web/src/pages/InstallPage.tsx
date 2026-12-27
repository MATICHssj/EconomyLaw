import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  Monitor,
  MoreHorizontal,
  Share,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { config, hasCloud } from '@/config';
import { isCapacitor, isStandalone, platform } from '@/lib/pwa';
import { toast, useUI } from '@/stores/ui';
import { Button, Card, CardTitle, PageHeader, Segmented } from '@/components/ui';

type Device = 'android' | 'ios' | 'desktop';

/** iPhone fuera de Safari (Chrome, WhatsApp, Instagram…): ahí no se puede agregar a inicio. */
function iosOutsideSafari(): boolean {
  return (
    platform() === 'ios' &&
    /CriOS|FxiOS|EdgiOS|Instagram|FBAN|FBAV|WhatsApp/i.test(navigator.userAgent)
  );
}

function Steps({ children }: { children: React.ReactNode }) {
  return (
    <ol className="list-decimal space-y-2 pl-5 text-sm text-ink marker:font-semibold marker:text-muted">
      {children}
    </ol>
  );
}

const linkClass =
  'flex h-12 items-center justify-center gap-2 rounded-xl px-4 font-semibold transition';

/** Cómo instalar Fina: Android = APK si ya está publicado, si no la app web, iPhone = desde Safari, compu = programa. */
export default function InstallPage() {
  const installEvent = useUI((s) => s.installEvent);
  const setInstallEvent = useUI((s) => s.setInstallEvent);
  const detected = platform();
  const [device, setDevice] = useState<Device>(detected);
  const inApp = isCapacitor();
  const installed = isStandalone() || inApp;
  const pageUrl = inApp ? '' : (location.href.split('#')[0] ?? '');

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(pageUrl);
      toast('Enlace copiado. Pégalo en Safari.', 'success');
    } catch {
      toast(pageUrl, 'info');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Instala Fina"
        subtitle="Gratis. Queda como una app más de tu teléfono, con su ícono."
        back
      />

      {installed && (
        <Card className="flex items-start gap-3 border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
          <p className="text-sm text-ink">
            {inApp
              ? 'Ya estás usando la app de Android instalada en tu teléfono.'
              : 'Ya estás usando Fina instalada en este dispositivo.'}
          </p>
        </Card>
      )}

      <Segmented
        label="Tu dispositivo"
        value={device}
        onChange={setDevice}
        options={[
          { value: 'android', label: 'Android' },
          { value: 'ios', label: 'iPhone' },
          { value: 'desktop', label: 'Computadora' },
        ]}
      />

      {device === 'android' && !config.androidApp && !inApp && (
        <Card className="space-y-4">
          <CardTitle>
            <span className="flex items-center gap-2">
              <Smartphone className="h-5 w-5" strokeWidth={1.75} aria-hidden /> Android
            </span>
          </CardTitle>
          <p className="text-sm text-muted">
            Se instala desde <b className="text-ink">Chrome</b>. Queda con su ícono, abre en su
            propia ventana y funciona sin internet.
          </p>
          {installEvent && detected === 'android' && (
            <Button
              block
              size="lg"
              onClick={async () => {
                await installEvent.prompt();
                await installEvent.userChoice;
                setInstallEvent(null);
              }}
            >
              <Download className="h-5 w-5" aria-hidden /> Instalar Fina
            </Button>
          )}
          <Steps>
            <li>
              Abre esta página en <b>Chrome</b>. Si llegaste desde WhatsApp o Instagram, toca el
              menú <b>⋮</b> y elige <b>“Abrir en Chrome”</b>.
            </li>
            <li>
              Toca el menú <b>⋮</b> de arriba a la derecha.
            </li>
            <li>
              Elige <b>“Instalar app”</b> o <b>“Agregar a la pantalla principal”</b> y confirma.
            </li>
            <li>
              Abre Fina desde su ícono
              {hasCloud() && (
                <>
                  {' '}
                  y entra con <b>“Iniciar sesión con Google”</b>
                </>
              )}
              .
            </li>
          </Steps>
          <p className="rounded-xl bg-surface-2 p-3 text-xs text-muted">
            Se actualiza sola cuando hay una versión nueva.
          </p>
        </Card>
      )}

      {device === 'android' && (config.androidApp || inApp) && (
        <Card className="space-y-4">
          <CardTitle>
            <span className="flex items-center gap-2">
              <Smartphone className="h-5 w-5" strokeWidth={1.75} aria-hidden /> App para Android
            </span>
          </CardTitle>
          <p className="text-sm text-muted">
            Es una <b className="text-ink">app de verdad</b>: se instala en tu teléfono, abre desde
            su ícono y <b className="text-ink">no depende de Chrome</b> ni de otro navegador. Además
            avisa de tus pagos y lee los avisos de compra de tu banco (si lo activas).
          </p>
          {!inApp && (
            <div className="space-y-2">
              {config.playStoreUrl && (
                <a
                  href={config.playStoreUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`${linkClass} bg-ink text-bg`}
                >
                  <Download className="h-5 w-5" aria-hidden /> Descargar en Google Play
                </a>
              )}
              <a
                href={config.apkUrl}
                className={`${linkClass} bg-accent-600 text-white hover:bg-accent-700`}
              >
                <Download className="h-5 w-5" aria-hidden /> Descargar Fina para Android
              </a>
              {detected !== 'android' && (
                <p className="text-center text-xs text-muted">
                  Abre esta página en tu teléfono Android para descargarla ahí.
                </p>
              )}
            </div>
          )}
          <Steps>
            <li>
              Toca <b>“Descargar Fina para Android”</b>. Se baja el archivo <b>fina.apk</b> (pesa
              como unas fotos).
            </li>
            <li>
              Ábrelo desde el aviso de descarga o en la app <b>Archivos → Descargas</b>.
            </li>
            <li>
              Si el teléfono pregunta, toca <b>Configuración → “Permitir de esta fuente”</b> y
              regresa. Es normal con apps que no vienen de la Play Store.
            </li>
            <li>
              Toca <b>Instalar</b> y luego <b>Abrir</b>. Si sale Play Protect, toca{' '}
              <b>“Más detalles” → “Instalar de todas formas”</b>.
            </li>
            <li>
              Entra con <b>“Iniciar sesión con Google”</b>: te muestra las cuentas de tu teléfono y
              eliges una.
            </li>
          </Steps>
          <p className="rounded-xl bg-surface-2 p-3 text-xs text-muted">
            Cuando haya una versión nueva, la misma app te avisa y se instala encima sin perder
            nada. No uses “Instalar app” del menú de Chrome: eso crea un acceso al navegador, no la
            app completa.
          </p>
        </Card>
      )}

      {device === 'ios' && (
        <Card className="space-y-4">
          <CardTitle>
            <span className="flex items-center gap-2">
              <Share className="h-5 w-5" strokeWidth={1.75} aria-hidden /> iPhone y iPad
            </span>
          </CardTitle>
          <p className="text-sm text-muted">
            En iPhone, Fina se instala desde <b className="text-ink">Safari</b>. Queda con su ícono
            en tu pantalla de inicio, abre en su propia ventana (sin barra del navegador) y funciona
            sin internet.
          </p>
          {config.appStoreUrl && (
            <a
              href={config.appStoreUrl}
              target="_blank"
              rel="noreferrer"
              className={`${linkClass} bg-ink text-bg`}
            >
              <Download className="h-5 w-5" aria-hidden /> Descargar en el App Store
            </a>
          )}
          {iosOutsideSafari() && pageUrl && (
            <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-sm text-ink dark:border-amber-900 dark:bg-amber-950/30">
              <p>
                Estás en otro navegador o app. Abre esta página en <b>Safari</b>: toca{' '}
                <MoreHorizontal className="inline h-4 w-4 align-[-3px]" aria-label="menú" /> →{' '}
                <b>“Abrir en Safari”</b>, o copia el enlace.
              </p>
              <Button size="sm" variant="secondary" onClick={() => void copyLink()}>
                <Copy className="h-4 w-4" aria-hidden /> Copiar enlace
              </Button>
            </div>
          )}
          <Steps>
            <li>
              Abre esta página en <b>Safari</b>.
            </li>
            <li>
              Toca <b>Compartir</b>{' '}
              <Share
                className="inline h-4 w-4 align-[-2px] text-accent-600"
                aria-label="ícono de compartir"
              />{' '}
              (abajo al centro; en iOS más nuevo está dentro del menú{' '}
              <MoreHorizontal className="inline h-4 w-4 align-[-3px]" aria-label="tres puntos" />
              ).
            </li>
            <li>
              Desliza y elige <b>“Agregar a pantalla de inicio”</b> (si no la ves, toca{' '}
              <b>“Ver más”</b>).
            </li>
            <li>
              Deja activado <b>“Abrir como app web”</b> si aparece y toca <b>Agregar</b>.
            </li>
            <li>
              Abre Fina desde su ícono
              {hasCloud() && (
                <>
                  {' '}
                  y entra con <b>“Iniciar sesión con Google”</b>
                </>
              )}
              .
            </li>
          </Steps>
        </Card>
      )}

      {device === 'desktop' && (
        <Card className="space-y-4">
          <CardTitle>
            <span className="flex items-center gap-2">
              <Monitor className="h-5 w-5" strokeWidth={1.75} aria-hidden /> Computadora
            </span>
          </CardTitle>
          <p className="text-sm text-muted">
            Puedes usar Fina aquí en el navegador, o instalarla como programa: se abre en su propia
            ventana, como cualquier otro.
          </p>
          {installEvent && detected === 'desktop' && (
            <Button
              block
              size="lg"
              onClick={async () => {
                await installEvent.prompt();
                await installEvent.userChoice;
                setInstallEvent(null);
              }}
            >
              <Download className="h-5 w-5" aria-hidden /> Instalar Fina en esta computadora
            </Button>
          )}
          <Steps>
            <li>
              Abre Fina en <b>Chrome</b> o <b>Edge</b>.
            </li>
            <li>
              Haz clic en el ícono de instalar <b>⊕</b> en la barra de direcciones (o menú ⋮ →{' '}
              <b>“Instalar Fina”</b>).
            </li>
            {hasCloud() && (
              <li>Inicia sesión con la misma cuenta de Google que en tu teléfono: ves lo mismo.</li>
            )}
          </Steps>
          {pageUrl && (
            <div className="flex flex-wrap gap-2">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Instala Fina: ${pageUrl}#/instalar`)}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-10 items-center rounded-xl bg-surface-2 px-3 text-sm font-semibold text-ink"
              >
                Mandármela al celular por WhatsApp
              </a>
              <Button size="sm" variant="ghost" onClick={() => void copyLink()}>
                <Copy className="h-4 w-4" aria-hidden /> Copiar enlace
              </Button>
            </div>
          )}
        </Card>
      )}

      <Card className="flex items-start gap-3">
        <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-muted" strokeWidth={1.75} aria-hidden />
        <div className="text-sm">
          <p className="font-semibold text-ink">Funciona sin internet</p>
          <p className="text-muted">
            {hasCloud()
              ? 'Lo que anotes se guarda en tu teléfono al momento. Si iniciaste sesión, también se sube a la nube en cuanto vuelve la señal, y lo ves en todos tus dispositivos.'
              : 'Lo que anotes se guarda en este dispositivo.'}
          </p>
        </div>
      </Card>
    </div>
  );
}
