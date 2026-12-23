import { useEffect, useState } from 'react';
import { CloudUpload } from 'lucide-react';
import { localDataSummary, uploadLocalData } from '@/lib/actions';
import { migrationPlan, setMigration, wantsMigration } from '@/lib/cloud';
import { useData } from '@/stores/data';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/ui';
import { Button, Sheet } from '@/components/ui';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Al entrar a tu cuenta desde el modo sin cuenta: sube lo que tenías en este
 * teléfono. Si la cuenta es nueva lo hace solo; si ya tenía datos, pregunta.
 */
export function useCloudMigration() {
  const mode = useSession((s) => s.mode);
  const ready = useData((s) => s.ready);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<{ transactions: number; docs: number } | null>(null);

  async function upload(withMeta: boolean) {
    setBusy(true);
    setAsk(null);
    try {
      const n = await uploadLocalData({ withMeta });
      setMigration(false);
      toast(
        n > 0
          ? `Listo: ${plural(n, 'registro', 'registros')} de este teléfono ya están en tu cuenta.`
          : 'Listo: ya estás en tu cuenta.',
        'success',
      );
    } catch (e) {
      console.error(e);
      toast('No se pudieron subir tus datos. Inténtalo en Ajustes → Cuenta.', 'error');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!ready || mode !== 'firebase' || !wantsMigration()) return;
    let cancelled = false;
    // Mientras revisamos, no mostramos la bienvenida de una cuenta nueva.
    setBusy(true);
    void (async () => {
      const { profile, data } = useData.getState();
      const cloudDocs = Object.values(data).reduce(
        (n, list) => n + (Array.isArray(list) ? list.length : 0),
        0,
      );
      const local = await localDataSummary().catch(() => ({
        onboarded: false,
        docs: 0,
        transactions: 0,
      }));
      if (cancelled) return;
      const plan = migrationPlan({ onboarded: !!profile?.onboarded, docs: cloudDocs }, local);
      if (plan === 'auto') return upload(true);
      if (plan === 'none') setMigration(false);
      else setAsk({ transactions: local.transactions, docs: local.docs });
      setBusy(false);
    })();
    return () => {
      cancelled = true;
      setBusy(false);
    };
  }, [ready, mode]);

  const sheet = (
    <Sheet
      open={!!ask}
      onClose={() => setAsk(null)}
      title="¿Agregar lo de este teléfono a tu cuenta?"
      focusFirstField={false}
      footer={
        <div className="flex flex-col gap-2">
          <Button block onClick={() => void upload(false)}>
            <CloudUpload className="h-5 w-5" aria-hidden /> Sí, agregarlo a mi cuenta
          </Button>
          <Button
            block
            variant="ghost"
            onClick={() => {
              setMigration(false);
              setAsk(null);
            }}
          >
            No, quedarme solo con lo de mi cuenta
          </Button>
        </div>
      }
    >
      <p className="text-sm text-ink">
        Tu cuenta ya tiene datos. En este teléfono tienes{' '}
        <b>
          {ask && ask.transactions > 0
            ? plural(ask.transactions, 'movimiento', 'movimientos')
            : plural(ask?.docs ?? 0, 'registro', 'registros')}
        </b>{' '}
        que anotaste sin cuenta.
      </p>
      <p className="mt-2 text-sm text-muted">
        Si los agregas, se suman a lo que ya tienes (tu perfil y ajustes de la cuenta no cambian).
        Si no, se quedan guardados solo en este teléfono.
      </p>
    </Sheet>
  );

  return { busy, sheet };
}
