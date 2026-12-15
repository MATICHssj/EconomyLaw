import { useState } from 'react';
import { CloudUpload, Mail, X } from 'lucide-react';
import { hasCloud } from '@/config';
import { signInEmailFromLocal, signInGoogleFromLocal } from '@/lib/cloud';
import { useData } from '@/stores/data';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/ui';
import { GoogleButton } from './GoogleButton';
import { Button, Card } from './ui';

const SNOOZE = 'fina:cloud-snooze';
const DAY = 86_400_000;

/** Entrar con Google desde el modo sin cuenta; si falla, explica por qué. */
async function google(setBusy: (b: boolean) => void) {
  setBusy(true);
  try {
    await signInGoogleFromLocal();
  } catch (e) {
    const fb = await import('@/lib/firebase');
    toast(fb.authErrorMessage(e), 'error');
  } finally {
    setBusy(false);
  }
}

/** Botones para pasar a la nube: Google (con tus cuentas) o tu correo. */
export function CloudSignInButtons() {
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-2">
      <GoogleButton disabled={busy} onClick={() => void google(setBusy)}>
        Iniciar sesión con Google
      </GoogleButton>
      <Button variant="ghost" block disabled={busy} onClick={signInEmailFromLocal}>
        <Mail className="h-4 w-4" aria-hidden /> Usar mi correo
      </Button>
    </div>
  );
}

function snoozed(): boolean {
  try {
    return Date.now() < Number(localStorage.getItem(SNOOZE) ?? 0);
  } catch {
    return false;
  }
}

/**
 * Modo sin cuenta (y la app tiene nube): invita a iniciar sesión para guardar
 * todo en la nube. En Inicio aparece tras unos movimientos y se puede posponer.
 */
export function CloudSignInCard({ where }: { where: 'home' | 'more' }) {
  const mode = useSession((s) => s.mode);
  const txCount = useData((s) => s.data.transactions.filter((t) => t.source !== 'demo').length);
  const [hidden, setHidden] = useState(() => where === 'home' && snoozed());
  if (mode !== 'local' || !hasCloud() || hidden) return null;
  if (where === 'home' && txCount < 3) return null;
  return (
    <Card className="relative space-y-3 border-accent-200 dark:border-accent-900">
      {where === 'home' && (
        <button
          type="button"
          aria-label="Ocultar por 14 días"
          onClick={() => {
            try {
              localStorage.setItem(SNOOZE, String(Date.now() + 14 * DAY));
            } catch {
              /* sin almacenamiento */
            }
            setHidden(true);
          }}
          className="absolute top-2 right-2 rounded-full p-2 text-muted hover:bg-surface-2"
        >
          <X className="h-4 w-4" />
        </button>
      )}
      <div className="flex items-start gap-3 pr-6">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-50 text-accent-700 dark:bg-accent-950 dark:text-accent-200">
          <CloudUpload className="h-5 w-5" strokeWidth={1.75} aria-hidden />
        </span>
        <div>
          <p className="font-semibold text-ink">Guarda tus datos en la nube</p>
          <p className="text-sm text-muted">
            Inicia sesión y lo que tienes en este teléfono se sube a tu cuenta. Si cambias de
            teléfono no pierdes nada, y sigue funcionando sin internet.
          </p>
        </div>
      </div>
      <CloudSignInButtons />
    </Card>
  );
}
