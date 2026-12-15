import { useEffect, useState } from 'react';
import { History, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { formatLongDate, parseBackup } from '@fina/core';
import { hasWorker } from '@/config';
import { workerFetch } from '@/lib/api';
import { deviceLabel } from '@/lib/device';
import { clearRescue, getRescue, type Rescue } from '@/lib/reset';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/ui';
import { Button, Input, Sheet } from '@/components/ui';
import { restoreBackup } from './RestoreBackup';

/** Correo confirmado, cambiar contraseña y cambiar correo (cuentas con correo y contraseña). */
export function AccountSecurity() {
  const user = useSession((s) => s.user);
  const [sheet, setSheet] = useState<'password' | 'email' | null>(null);
  if (!user) return null;
  const withPassword = user.providers.includes('password');
  return (
    <div className="space-y-2">
      <p className="flex items-center gap-2 text-sm text-income">
        <ShieldCheck className="h-4 w-4" aria-hidden />
        {withPassword
          ? 'Correo confirmado'
          : 'Entras con Google (protegido por tu cuenta de Google)'}
      </p>
      {withPassword && (
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={() => setSheet('password')}>
            <KeyRound className="h-4 w-4" /> Cambiar contraseña
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setSheet('email')}>
            <Mail className="h-4 w-4" /> Cambiar correo
          </Button>
        </div>
      )}
      <ChangePasswordSheet open={sheet === 'password'} onClose={() => setSheet(null)} />
      <ChangeEmailSheet open={sheet === 'email'} onClose={() => setSheet(null)} />
    </div>
  );
}

function ChangePasswordSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [strength, setStrength] = useState<string | null>(null);
  useEffect(() => {
    if (open) {
      setCurrent('');
      setNext('');
      setAgain('');
      setError(null);
    }
  }, [open]);
  useEffect(() => {
    if (!next) return setStrength(null);
    void import('@/lib/firebase').then((fb) => setStrength(fb.passwordStrength(next).message));
  }, [next]);

  async function save() {
    setError(null);
    if (next !== again) return setError('Las contraseñas nuevas no coinciden.');
    setBusy(true);
    const fb = await import('@/lib/firebase');
    try {
      await fb.changePassword(current, next);
      if (hasWorker())
        void workerFetch('/api/security/alert', { type: 'password', device: deviceLabel() }).catch(
          () => {},
        );
      toast('Listo, cambiaste tu contraseña.', 'success');
      onClose();
    } catch (e) {
      setError(fb.authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Cambiar contraseña"
      footer={
        <Button block disabled={busy || !current || !next || !again} onClick={() => void save()}>
          Cambiar contraseña
        </Button>
      }
    >
      <div className="space-y-3">
        <Input
          label="Contraseña actual"
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <Input
          label="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(e) => setNext(e.target.value)}
          hint={strength ?? 'Al menos 8 caracteres; mejor con mayúsculas, números o símbolos.'}
        />
        <Input
          label="Repite la contraseña nueva"
          type="password"
          autoComplete="new-password"
          value={again}
          onChange={(e) => setAgain(e.target.value)}
        />
        <p className="text-xs text-muted">Te avisaremos por correo que tu contraseña cambió.</p>
        {error && (
          <p className="text-sm text-rose-600" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}

function ChangeEmailSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useSession((s) => s.user);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setEmail('');
      setPassword('');
      setError(null);
    }
  }, [open]);

  async function save() {
    setError(null);
    setBusy(true);
    const fb = await import('@/lib/firebase');
    try {
      await fb.changeEmail(password, email);
      toast(
        `Te mandamos un enlace a ${email.trim()}. Tu correo cambia cuando lo abras; a tu correo actual le llegará un aviso.`,
        'info',
      );
      onClose();
    } catch (e) {
      setError(fb.authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Cambiar correo"
      footer={
        <Button
          block
          disabled={busy || !email.includes('@') || !password}
          onClick={() => void save()}
        >
          Mandar enlace de confirmación
        </Button>
      }
    >
      <div className="space-y-3">
        <p className="text-sm text-muted">
          Correo actual: <b className="text-ink">{user?.email}</b>. El cambio solo se hace cuando
          abras el enlace que mandamos al correo nuevo, y al actual le llega un aviso para que
          puedas deshacerlo si no fuiste tú.
        </p>
        <Input
          label="Correo nuevo"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Tu contraseña"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        {error && (
          <p className="text-sm text-rose-600" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}

/** "Recuperar lo que borré": la copia de rescate de un reinicio (7 días, solo en este dispositivo). */
export function RescueButton() {
  const [rescue, setRescue] = useState<Rescue | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void getRescue().then(setRescue);
  }, []);
  if (!rescue) return null;
  return (
    <div className="rounded-2xl border border-accent-200 bg-accent-50/60 p-3 dark:border-accent-900 dark:bg-accent-950/30">
      <p className="text-sm text-ink">
        Reiniciaste el {formatLongDate(rescue.savedAt.slice(0, 10))}. Puedes recuperar lo que
        borraste hasta el {formatLongDate(rescue.until.slice(0, 10))}.
      </p>
      <div className="mt-2 flex gap-2">
        <Button
          size="sm"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const parsed = parseBackup(JSON.parse(rescue.json));
              if (!parsed.ok) throw new Error(parsed.error);
              const n = await restoreBackup(parsed.backup, true);
              await clearRescue();
              setRescue(null);
              toast(`Listo, recuperé ${n} registros.`, 'success');
            } catch {
              toast('No pude recuperar la copia.', 'error');
            } finally {
              setBusy(false);
            }
          }}
        >
          <History className="h-4 w-4" /> Recuperar lo que borré
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={async () => {
            await clearRescue();
            setRescue(null);
            toast('Copia de rescate borrada.');
          }}
        >
          Borrar la copia
        </Button>
      </div>
    </div>
  );
}
