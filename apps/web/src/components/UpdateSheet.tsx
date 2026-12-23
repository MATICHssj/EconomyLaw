import { useEffect } from 'react';
import { Download, ShieldCheck } from 'lucide-react';
import {
  cancelUpdate,
  openDownloadPage,
  openInstallPermission,
  retryInstall,
  startUpdate,
  useUpdate,
} from '@/lib/updates';
import { Button, ProgressBar, Sheet } from '@/components/ui';

/** La actualización de Android, paso a paso y sin salir de la app. */
export function UpdateSheet() {
  const { step, percent, latest, error, otherKey } = useUpdate();
  const open = step !== 'idle';

  // Al volver de Ajustes con el permiso: sigue sola.
  useEffect(() => {
    if (step !== 'permission') return;
    const onVis = () => document.visibilityState === 'visible' && void retryInstall();
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [step]);

  const version = latest ? ` ${latest}` : '';
  const title =
    step === 'downloading'
      ? 'Descargando la versión nueva'
      : step === 'permission'
        ? 'Falta un permiso (solo una vez)'
        : step === 'ready'
          ? `Fina${version} está lista`
          : 'No se pudo actualizar';

  let footer;
  if (step === 'downloading')
    footer = (
      <Button block variant="ghost" onClick={cancelUpdate}>
        Cancelar
      </Button>
    );
  else if (step === 'permission')
    footer = (
      <div className="flex flex-col gap-2">
        <Button block onClick={() => void openInstallPermission()}>
          Dar permiso
        </Button>
        <Button block variant="ghost" onClick={cancelUpdate}>
          Ahora no
        </Button>
      </div>
    );
  else if (step === 'ready')
    footer = (
      <div className="flex flex-col gap-2">
        <Button block onClick={() => void retryInstall()}>
          <Download className="h-5 w-5" aria-hidden /> Instalar
        </Button>
        <Button block variant="ghost" onClick={cancelUpdate}>
          Ahora no
        </Button>
      </div>
    );
  else
    footer = (
      <div className="flex flex-col gap-2">
        {otherKey ? (
          <Button block onClick={openDownloadPage}>
            Abrir la página de descarga
          </Button>
        ) : (
          <Button block onClick={() => void startUpdate()}>
            Intentar de nuevo
          </Button>
        )}
        <Button block variant="ghost" onClick={cancelUpdate}>
          Cerrar
        </Button>
      </div>
    );

  return (
    <Sheet
      open={open}
      onClose={() => step !== 'downloading' && cancelUpdate()}
      title={title}
      focusFirstField={false}
      footer={footer}
    >
      {step === 'downloading' && (
        <div className="space-y-3">
          <ProgressBar value={percent} label="Avance de la descarga" />
          <p className="text-sm text-muted">
            {percent}% · Se descarga dentro de la app, sin abrir el navegador.
          </p>
        </div>
      )}
      {step === 'permission' && (
        <p className="text-sm text-ink">
          Android pide que permitas a Fina instalar su propia actualización. En la pantalla que se
          abre, activa <b>Permitir de esta fuente</b> y regresa. Solo se usa para actualizar Fina.
        </p>
      )}
      {step === 'ready' && (
        <div className="space-y-3 text-sm text-ink">
          <p>
            Ya la descargué. Toca <b>Instalar</b> y luego <b>Actualizar</b>. Tus datos se quedan
            como están.
          </p>
          <p className="flex items-start gap-2 text-muted">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            Revisé que sea Fina y que esté firmada con la misma llave que la que tienes.
          </p>
        </div>
      )}
      {step === 'error' && <p className="text-sm text-ink">{error}</p>}
    </Sheet>
  );
}
