import { useEffect, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { useSession } from '@/stores/session';
import { Button } from '@/components/ui';
import { Logo } from '@/components/Logo';

/**
 * Antes de abrir tus datos confirmamos que el correo es tuyo: así nadie puede
 * crear una cuenta con tu correo, y si olvidas tu contraseña la recuperas.
 */
export function VerifyEmailScreen() {
  const user = useSession((s) => s.user);
  const refresh = useSession((s) => s.refreshUser);
  const signOut = useSession((s) => s.signOut);
  const [wait, setWait] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  // Al volver de tu correo a la app, revisamos solos.
  useEffect(() => {
    const onVisible = () =>
      document.visibilityState === 'visible' && void refresh().catch(() => {});
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refresh]);

  async function check() {
    setChecking(true);
    setMsg(null);
    try {
      await refresh();
      if (!useSession.getState().user?.emailVerified)
        setMsg('Todavía no aparece confirmado. Abre el enlace del correo y vuelve a intentar.');
    } catch {
      setMsg('Sin conexión. Revisa tu internet.');
    } finally {
      setChecking(false);
    }
  }

  async function resend() {
    try {
      const fb = await import('@/lib/firebase');
      await fb.resendVerification();
      setWait(60);
      setMsg('Listo, te mandamos otro correo. Revisa también “Spam” o “Promociones”.');
    } catch (e) {
      const fb = await import('@/lib/firebase');
      setMsg(fb.authErrorMessage(e));
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-6 py-10">
      <Logo />
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-50 text-accent-700 dark:bg-accent-950/60 dark:text-accent-200">
        <MailCheck className="h-7 w-7" strokeWidth={1.75} aria-hidden />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-ink">Confirma tu correo</h1>
        <p className="text-muted">
          Te mandamos un enlace a <b className="text-ink">{user?.email}</b>. Ábrelo y vuelve aquí.
          Es para proteger tu cuenta: nadie más podrá usar tu correo y, si olvidas tu contraseña, la
          recuperas con él.
        </p>
      </div>
      {msg && (
        <p className="rounded-2xl bg-surface-2 p-3 text-sm text-ink" role="status">
          {msg}
        </p>
      )}
      <div className="space-y-2">
        <Button block size="lg" disabled={checking} onClick={() => void check()}>
          Ya lo confirmé
        </Button>
        <Button block variant="secondary" disabled={wait > 0} onClick={() => void resend()}>
          {wait > 0 ? `Reenviar en ${wait} s` : 'Reenviar el correo'}
        </Button>
        <Button block variant="ghost" onClick={() => void signOut()}>
          Usar otra cuenta
        </Button>
      </div>
    </div>
  );
}
