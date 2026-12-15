import { CreditCard, Download, Lock, PenLine, Users } from 'lucide-react';
import { isCapacitor, isStandalone } from '@/lib/pwa';
import { useEffect, useState } from 'react';
import { BRAND } from '@fina/core';
import { useSession } from '@/stores/session';
import { Button, Input, Segmented } from '@/components/ui';
import { Logo } from '@/components/Logo';
import { GoogleButton } from '@/components/GoogleButton';

/** Pantalla de entrada: Google, correo o probar sin cuenta. */
export function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const startLocal = useSession((s) => s.startLocal);
  const [strength, setStrength] = useState<{ score: number; ok: boolean; message: string } | null>(
    null,
  );
  useEffect(() => {
    if (mode !== 'signup' || !password) return setStrength(null);
    void import('@/lib/firebase').then((fb) => setStrength(fb.passwordStrength(password)));
  }, [password, mode]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      const fb = await import('@/lib/firebase');
      setError(fb.authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col lg:flex-row">
      <div className="flex flex-col justify-center bg-gradient-to-br from-accent-600 to-accent-900 px-8 py-12 text-white lg:w-1/2 lg:px-16">
        <div className="[&_span]:text-white">
          <Logo size="lg" />
        </div>
        <h1 className="mt-8 max-w-md text-3xl leading-tight font-bold lg:text-4xl">
          {BRAND.slogan}
        </h1>
        <ul className="mt-6 space-y-2 text-white/90">
          {(
            [
              [PenLine, 'Escribe “galleta 30” y listo. También por WhatsApp.'],
              [CreditCard, 'Tarjetas, MSI, quincenas, tandas y CETES: hecho para México.'],
              [Users, 'Finanzas en pareja: gastos compartidos y cuentas claras.'],
              [Lock, 'Nunca te pedimos la contraseña de tu banco.'],
            ] as const
          ).map(([Icon, text]) => (
            <li key={text} className="flex items-start gap-3">
              <Icon
                className="mt-0.5 h-5 w-5 shrink-0 text-white/80"
                strokeWidth={1.75}
                aria-hidden
              />
              {text}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="w-full max-w-sm space-y-5">
          <div>
            <h2 className="text-xl font-bold text-ink">Inicia sesión</h2>
            <p className="mt-1 text-sm text-muted">
              Tus datos se guardan en la nube y en este dispositivo: funciona sin internet y no
              pierdes nada si cambias de teléfono.
            </p>
          </div>
          <GoogleButton
            disabled={busy}
            onClick={() => void run(async () => (await import('@/lib/firebase')).signInGoogle())}
          />
          <div className="flex items-center gap-3 text-xs text-muted">
            <span className="h-px flex-1 bg-line" /> o con tu correo{' '}
            <span className="h-px flex-1 bg-line" />
          </div>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'login', label: 'Entrar' },
              { value: 'signup', label: 'Crear cuenta' },
            ]}
          />
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              void run(async () => {
                const fb = await import('@/lib/firebase');
                if (mode === 'login') await fb.signInEmail(email, password);
                else await fb.signUpEmail(name, email, password);
              });
            }}
          >
            {mode === 'signup' && (
              <Input
                label="Tu nombre"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="given-name"
              />
            )}
            <Input
              label="Correo"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
            <Input
              label="Contraseña"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={mode === 'signup' ? 8 : 6}
              required
            />
            {strength && (
              <div aria-live="polite">
                <div className="flex gap-1" aria-hidden>
                  {[0, 1, 2, 3].map((i) => (
                    <span
                      key={i}
                      className={`h-1.5 flex-1 rounded-full ${i < strength.score ? (strength.score >= 3 ? 'bg-emerald-500' : strength.score === 2 ? 'bg-amber-500' : 'bg-rose-500') : 'bg-line'}`}
                    />
                  ))}
                </div>
                <p className={`mt-1 text-xs ${strength.ok ? 'text-muted' : 'text-rose-600'}`}>
                  {strength.message}
                </p>
              </div>
            )}
            {error && <p className="text-sm text-rose-600">{error}</p>}
            {info && <p className="text-sm text-income">{info}</p>}
            <Button
              type="submit"
              block
              size="lg"
              disabled={busy || (mode === 'signup' && !!strength && !strength.ok)}
            >
              {mode === 'login' ? 'Entrar' : 'Crear mi cuenta gratis'}
            </Button>
            {mode === 'login' && (
              <button
                type="button"
                className="w-full text-center text-sm text-accent-600"
                onClick={() =>
                  void run(async () => {
                    const fb = await import('@/lib/firebase');
                    await fb.resetPassword(email);
                    setInfo('Te enviamos un correo para cambiar tu contraseña.');
                  })
                }
              >
                Olvidé mi contraseña
              </button>
            )}
          </form>
          <div className="rounded-2xl bg-surface-2 p-4 text-center">
            <p className="text-sm text-muted">¿Solo quieres probar?</p>
            <Button variant="ghost" onClick={startLocal}>
              Usar sin cuenta (solo en este dispositivo)
            </Button>
          </div>
          {!isCapacitor() && !isStandalone() && (
            <a
              href="descargar/"
              className="flex items-center justify-center gap-2 rounded-xl border border-line py-3 text-sm font-semibold text-ink hover:bg-surface-2"
            >
              <Download className="h-4 w-4" aria-hidden /> Instalar la app en tu teléfono
            </a>
          )}
          <p className="text-center text-xs text-muted">
            Al continuar aceptas los{' '}
            <a className="underline" href="#/terminos">
              Términos
            </a>{' '}
            y el{' '}
            <a className="underline" href="#/privacidad">
              Aviso de privacidad
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
