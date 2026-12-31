import { create } from 'zustand';
import { config, hasWorker } from '@/config';
import { LocalBackend } from '@/lib/backend/local';
import { useData } from './data';
import { toast } from './ui';

export interface SessionUser {
  uid: string;
  name: string;
  email: string;
  photoURL: string | null;
  /** Google siempre está verificado; correo/contraseña requiere confirmar el correo. */
  emailVerified: boolean;
  /** 'password' (correo y contraseña) y/o 'google.com'. */
  providers: string[];
}

interface SessionState {
  /** 'verify': entró con correo y contraseña pero aún no confirma su correo. */
  status: 'loading' | 'signedOut' | 'verify' | 'ready';
  mode: 'local' | 'firebase' | null;
  user: SessionUser | null;
  init(): void;
  startLocal(): void;
  signOut(): Promise<void>;
  refreshUser(): Promise<void>;
}

const MODE_KEY = 'fina:mode';

function readMode(): string | null {
  try {
    return localStorage.getItem(MODE_KEY);
  } catch {
    return null;
  }
}

function writeMode(v: string | null) {
  try {
    if (v) localStorage.setItem(MODE_KEY, v);
    else localStorage.removeItem(MODE_KEY);
  } catch {
    /* sin almacenamiento */
  }
}

let authUnsub: (() => void) | null = null;

type FbUser = {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerData: Array<{ providerId: string }>;
};

const toSessionUser = (u: FbUser): SessionUser => ({
  uid: u.uid,
  name: u.displayName ?? '',
  email: u.email ?? '',
  photoURL: u.photoURL,
  emailVerified: u.emailVerified,
  providers: u.providerData.map((p) => p.providerId),
});

const KNOWN_DEVICE = 'fina:known-device';

/** Si es la primera vez que esta cuenta entra en este dispositivo, avisa por correo. */
async function alertNewDevice(uid: string) {
  try {
    const known = (localStorage.getItem(KNOWN_DEVICE) ?? '').split(',');
    if (known.includes(uid)) return;
    localStorage.setItem(KNOWN_DEVICE, [...known.filter(Boolean), uid].slice(-5).join(','));
    const fb = await import('@/lib/firebase');
    // Una cuenta recién creada no necesita aviso: es su primer dispositivo.
    if (fb.accountAgeMs() < 10 * 60_000 || !hasWorker()) return;
    const [{ workerFetch }, { deviceLabel }] = await Promise.all([
      import('@/lib/api'),
      import('@/lib/device'),
    ]);
    await workerFetch('/api/security/alert', { type: 'signin', device: deviceLabel() });
  } catch {
    /* el aviso es opcional */
  }
}

export const useSession = create<SessionState>((set, get) => ({
  status: 'loading',
  mode: null,
  user: null,

  init() {
    if (!config.firebase) {
      get().startLocal();
      return;
    }
    void (async () => {
      const fb = await import('@/lib/firebase');
      const { FirebaseBackend } = await import('@/lib/backend/firebase');
      authUnsub?.();
      let turn = 0;
      authUnsub = fb.watchAuth(async (user) => {
        const mine = ++turn;
        if (user?.emailVerified) {
          await fb.ensureVerifiedToken(user);
          // Mientras tanto saliste o entró otra cuenta: manda lo más nuevo.
          if (mine !== turn) return;
        }
        if (user && !user.emailVerified) {
          // Sin correo confirmado no se abren tus datos (las reglas tampoco lo permiten).
          writeMode('firebase');
          useData.getState().detach();
          set({ status: 'verify', mode: 'firebase', user: toSessionUser(user) });
        } else if (user) {
          writeMode('firebase');
          set({ status: 'ready', mode: 'firebase', user: toSessionUser(user) });
          void alertNewDevice(user.uid);
          useData.getState().attach(
            new FirebaseBackend(user.uid, (e) => {
              console.error(e);
              const code = (e as { code?: string })?.code;
              if (code === 'permission-denied')
                toast('No tienes permiso para esa acción.', 'error');
            }),
          );
        } else if (readMode() === 'local') {
          get().startLocal();
        } else {
          useData.getState().detach();
          set({ status: 'signedOut', mode: null, user: null });
        }
      });
    })();
  },

  startLocal() {
    writeMode('local');
    set({
      status: 'ready',
      mode: 'local',
      user: {
        uid: 'local',
        name: '',
        email: '',
        photoURL: null,
        emailVerified: false,
        providers: [],
      },
    });
    useData.getState().attach(new LocalBackend());
  },

  async refreshUser() {
    if (get().mode !== 'firebase') return;
    const fb = await import('@/lib/firebase');
    const u = fb.firebase().auth.currentUser;
    if (!u) return;
    await u.reload();
    if (u.emailVerified && get().status === 'verify') {
      // Recién confirmó: token nuevo (para las reglas) y entramos de nuevo.
      await fb.refreshToken();
      authUnsub?.();
      get().init();
      return;
    }
    set({ user: toSessionUser(u) });
  },

  async signOut() {
    const { mode, user } = get();
    writeMode(null);
    if (mode === 'firebase' && user) {
      // Antes de salir: este dispositivo deja de recibir avisos de la cuenta.
      const { forgetThisDevice } = await import('@/lib/notifications');
      await forgetThisDevice(user.uid).catch(() => {});
    }
    useData.getState().detach();
    if (mode === 'firebase') {
      const fb = await import('@/lib/firebase');
      await fb.logOut();
      // No dejar rastro en el teléfono: copia sin internet, widget y avisos.
      const { clearWidget } = await import('@/lib/widget');
      const { cancelLocalReminders } = await import('@/lib/notifications');
      await Promise.allSettled([fb.clearCloudCache(), clearWidget(), cancelLocalReminders()]);
      set({ status: 'signedOut', mode: null, user: null });
      // Empieza limpio (nada de la cuenta anterior queda en memoria).
      location.reload();
      return;
    }
    set({ status: config.firebase ? 'signedOut' : 'ready', mode: null, user: null });
    if (!config.firebase) get().startLocal();
  },
}));
