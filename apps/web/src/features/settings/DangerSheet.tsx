import { useEffect, useMemo, useState } from 'react';
import { Download, MailCheck, ShieldCheck, TriangleAlert } from 'lucide-react';
import { COLLECTIONS, COLLECTION_LABELS, isDemoDoc, type CollectionName } from '@fina/core';
import { hasWorker } from '@/config';
import { workerFetch } from '@/lib/api';
import { exportAllJson } from '@/lib/exporter';
import { deleteAccount, resetEverything } from '@/lib/reset';
import { formatWait, hasPin, verifyPin } from '@/lib/security';
import { useData } from '@/stores/data';
import { useSession } from '@/stores/session';
import { toast } from '@/stores/ui';
import { Button, Input, Sheet, Toggle, cx } from '@/components/ui';

export type DangerMode = 'reset' | 'delete';

/** "1 movimiento", "1 cuenta"… (las etiquetas normales están en plural). */
const ONE: Partial<Record<CollectionName, string>> = {
  accounts: 'cuenta',
  transactions: 'movimiento',
  budgets: 'presupuesto',
  recurring: 'recurrente o recordatorio',
  goals: 'meta',
  debts: 'deuda',
  installmentPlans: 'compra a MSI',
  loans: 'préstamo',
  splits: 'gasto compartido',
  tandas: 'tanda',
  investments: 'inversión',
  cfdi: 'factura',
  trips: 'viaje',
  payslips: 'recibo de nómina',
  paySplits: 'reparto de quincena',
  cardPots: 'quién debe qué en tus tarjetas',
  trackers: 'hoja',
};

const COPY: Record<
  DangerMode,
  { title: string; word: string; button: string; doing: string; intro: string }
> = {
  reset: {
    title: 'Reiniciar desde cero',
    word: 'REINICIAR',
    button: 'Reiniciar todo',
    doing: 'Reiniciando',
    intro: 'Tu Fina queda como nueva para empezar otra vez. Esto se borra:',
  },
  delete: {
    title: 'Borrar mi cuenta',
    word: 'BORRAR',
    button: 'Borrar mi cuenta para siempre',
    doing: 'Borrando',
    intro: 'Se borra tu cuenta y todo lo que tiene. Esto no se puede deshacer:',
  },
};

/**
 * Acciones que no se pueden deshacer, con varios candados:
 * 1) ver qué se borra y bajar un respaldo, 2) escribir la palabra,
 * 3) tu PIN, 4) tu contraseña o Google, 5) el código que llega a tu correo
 * (si el servidor tiene correo) y 6) 5 segundos para arrepentirte.
 */
export function DangerSheet({
  mode,
  open,
  onClose,
}: {
  mode: DangerMode;
  open: boolean;
  onClose: () => void;
}) {
  const copy = COPY[mode];
  const data = useData((s) => s.data);
  const household = useData((s) => s.household);
  const session = useSession();
  const cloud = session.mode === 'firebase';
  const withPassword = cloud && !!session.user?.providers.includes('password');
  const withGoogle = cloud && !withPassword;
  const pinNeeded = hasPin();

  const [word, setWord] = useState('');
  const [pin, setPin] = useState('');
  const [password, setPassword] = useState('');
  const [googleOk, setGoogleOk] = useState(false);
  const [emailCodes, setEmailCodes] = useState(false);
  const [codeTo, setCodeTo] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [keepRescue, setKeepRescue] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    setWord('');
    setPin('');
    setPassword('');
    setGoogleOk(false);
    setCodeTo(null);
    setCode('');
    setKeepRescue(true);
    setError(null);
    setBusy(false);
    setCountdown(null);
    setEmailCodes(false);
    if (cloud && hasWorker())
      void workerFetch<{ emailCodes: boolean }>('/api/security/status')
        .then((r) => setEmailCodes(r.emailCodes))
        .catch(() => setEmailCodes(false));
  }, [open, cloud]);

  const counts = useMemo(
    () =>
      COLLECTIONS.filter((c) => c !== 'categories' && c !== 'rules' && c !== 'snapshots')
        .map(
          (c) =>
            [c, data[c].filter((d) => !isDemoDoc(d) && d.space === 'personal').length] as const,
        )
        .filter(([, n]) => n > 0),
    [data],
  );

  const typed = word.trim().toUpperCase() === copy.word;
  const ready =
    typed &&
    (!pinNeeded || pin.length >= 4) &&
    (!withPassword || password.length > 0) &&
    (!withGoogle || googleOk) &&
    (!emailCodes || code.replace(/\D/g, '').length === 6);

  // Cuenta regresiva para arrepentirte.
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      void run();
      return;
    }
    const t = setTimeout(() => setCountdown((n) => (n === null ? null : n - 1)), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  async function sendCode() {
    setError(null);
    try {
      const r = await workerFetch<{ sent: boolean; to?: string; error?: string }>(
        '/api/security/code',
        { purpose: mode },
      );
      if (r.sent) setCodeTo(r.to ?? 'tu correo');
      else setEmailCodes(false);
    } catch (e) {
      setError(readError(e));
    }
  }

  async function confirmGoogle() {
    setError(null);
    try {
      const fb = await import('@/lib/firebase');
      await fb.reauthenticate();
      setGoogleOk(true);
    } catch (e) {
      const fb = await import('@/lib/firebase');
      setError(fb.authErrorMessage(e));
    }
  }

  /** Revisa PIN y contraseña antes de empezar la cuenta regresiva. */
  async function start() {
    setError(null);
    setBusy(true);
    try {
      if (pinNeeded) {
        const r = await verifyPin(pin);
        if (!r.ok)
          throw new Error(
            r.lockedUntil
              ? `El PIN no es correcto. Espera ${formatWait(r.lockedUntil - Date.now())} para intentar de nuevo.`
              : 'El PIN no es correcto.',
          );
      }
      if (withPassword) {
        const fb = await import('@/lib/firebase');
        await fb.reauthenticate(password).catch((e: unknown) => {
          throw new Error(fb.authErrorMessage(e));
        });
      }
      setCountdown(5);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function run() {
    setBusy(true);
    try {
      const c = code.replace(/\D/g, '') || undefined;
      if (mode === 'reset') {
        await resetEverything({ code: c, keepRescue });
        location.reload();
      } else {
        await deleteAccount({ code: c });
        toast('Tu cuenta y tus datos fueron borrados.');
      }
    } catch (e) {
      setCountdown(null);
      setBusy(false);
      setError(readError(e));
    }
  }

  const step = (n: number, done: boolean) => (
    <span
      className={cx(
        'flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold',
        done
          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
          : 'bg-surface-2 text-muted',
      )}
      aria-hidden
    >
      {done ? '✓' : n}
    </span>
  );
  let n = 1;

  return (
    <Sheet
      open={open}
      onClose={() => countdown === null && !busy && onClose()}
      title={copy.title}
      focusFirstField={false}
      footer={
        countdown !== null ? (
          <div className="space-y-2">
            <p className="text-center text-sm font-semibold text-rose-600" role="status">
              {copy.doing} en {countdown}…
            </p>
            <Button
              block
              size="lg"
              variant="secondary"
              disabled={countdown <= 0}
              onClick={() => setCountdown(null)}
            >
              Cancelar, no quiero
            </Button>
          </div>
        ) : (
          <div className="space-y-2">
            <Button
              block
              size="lg"
              variant="danger"
              disabled={!ready || busy}
              onClick={() => void start()}
            >
              {copy.button}
            </Button>
            <Button block variant="ghost" onClick={onClose}>
              Mejor no
            </Button>
          </div>
        )
      }
    >
      <div className="space-y-5">
        <div className="flex gap-3 rounded-2xl bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-950/40 dark:text-rose-100">
          <TriangleAlert className="h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p>{copy.intro}</p>
            <p className="mt-1 font-semibold">
              {counts.length
                ? counts
                    .map(
                      ([c, k]) =>
                        `${k} ${k === 1 ? (ONE[c] ?? COLLECTION_LABELS[c]) : COLLECTION_LABELS[c]}`,
                    )
                    .join(', ')
                : 'tu perfil, categorías y ajustes'}
              .
            </p>
            {mode === 'reset' && (
              <p className="mt-1">
                Se queda: {cloud ? 'tu cuenta y tu correo, ' : ''}
                {pinNeeded ? 'tu PIN y ' : ''}cómo se ve la app.
              </p>
            )}
            {household && !household.local && (
              <p className="mt-1">Lo que compartes con tu pareja no se borra.</p>
            )}
          </div>
        </div>

        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            {step(n++, false)} Primero, baja un respaldo (recomendado)
          </h3>
          <Button variant="secondary" block onClick={() => void exportAllJson()}>
            <Download className="h-4 w-4" /> Descargar mi respaldo
          </Button>
          {mode === 'reset' && (
            <Toggle
              checked={keepRescue}
              onChange={setKeepRescue}
              label="Guardar una copia de rescate por 7 días"
              description="Solo en este dispositivo, por si te arrepientes. La recuperas en Ajustes → Tus datos."
            />
          )}
        </section>

        <section className="space-y-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
            {step(n++, typed)} Escribe <b className="tracking-wide">{copy.word}</b> para confirmar
          </h3>
          <Input
            aria-label={`Escribe ${copy.word}`}
            value={word}
            autoCapitalize="characters"
            autoComplete="off"
            onChange={(e) => setWord(e.target.value)}
            placeholder={copy.word}
          />
        </section>

        {(pinNeeded || withPassword || withGoogle) && (
          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
              {step(
                n++,
                (!pinNeeded || pin.length >= 4) &&
                  (!withPassword || !!password) &&
                  (!withGoogle || googleOk),
              )}{' '}
              Confirma que eres tú
            </h3>
            {pinNeeded && (
              <Input
                aria-label="Tu PIN"
                type="password"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                placeholder="Tu PIN"
              />
            )}
            {withPassword && (
              <Input
                aria-label="Tu contraseña"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tu contraseña"
              />
            )}
            {withGoogle &&
              (googleOk ? (
                <p className="flex items-center gap-2 text-sm text-income">
                  <ShieldCheck className="h-4 w-4" aria-hidden /> Confirmado con Google
                </p>
              ) : (
                <Button variant="secondary" block onClick={() => void confirmGoogle()}>
                  Confirmar con Google
                </Button>
              ))}
          </section>
        )}

        {emailCodes && (
          <section className="space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
              {step(n++, code.replace(/\D/g, '').length === 6)} Código de tu correo
            </h3>
            {codeTo ? (
              <>
                <p className="flex items-center gap-2 text-sm text-muted">
                  <MailCheck className="h-4 w-4 shrink-0" aria-hidden /> Te mandamos un código a{' '}
                  <b className="text-ink">{codeTo}</b>. Vence en 10 minutos.
                </p>
                <Input
                  aria-label="Código de 6 dígitos"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ''))}
                  placeholder="123 456"
                  className="text-center text-lg tracking-widest"
                />
                <button
                  type="button"
                  className="text-sm font-medium text-accent-700"
                  onClick={() => void sendCode()}
                >
                  Mandar otro código
                </button>
              </>
            ) : (
              <Button variant="secondary" block onClick={() => void sendCode()}>
                Mandarme el código
              </Button>
            )}
          </section>
        )}

        {error && (
          <p
            className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200"
            role="alert"
          >
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}

/** Los errores del servidor llegan como JSON {"error": "..."}. */
function readError(e: unknown): string {
  const msg = (e as Error)?.message ?? '';
  try {
    return (JSON.parse(msg) as { error?: string }).error ?? msg;
  } catch {
    return msg || 'Algo salió mal. Intenta de nuevo.';
  }
}
