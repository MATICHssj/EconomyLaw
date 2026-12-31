import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  updatePassword,
  verifyBeforeUpdateEmail,
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  signInWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  clearIndexedDbPersistence,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
  type Firestore,
} from 'firebase/firestore';
import { config } from '@/config';
import { isCapacitor } from '@/lib/pwa';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

export function firebase(): { app: FirebaseApp; auth: Auth; db: Firestore } {
  if (!config.firebase) throw new Error('Firebase no está configurado');
  if (!app) {
    app = initializeApp(config.firebase);
    // En la app de Android no hay ventanas emergentes: la sesión se guarda en el
    // teléfono (IndexedDB) y Google entra con el selector de cuentas nativo.
    auth = isCapacitor()
      ? initializeAuth(app, { persistence: indexedDBLocalPersistence })
      : getAuth(app);
    auth.languageCode = 'es';
    db = initializeFirestore(app, {
      // Caché persistente = la app funciona sin internet y sincroniza al reconectar.
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      ignoreUndefinedProperties: true,
    });
  }
  return { app, auth: auth!, db: db! };
}

export function watchAuth(cb: (user: User | null) => void | Promise<void>): () => void {
  return onAuthStateChanged(firebase().auth, (u) => void cb(u));
}

let nativeGoogleReady = false;

/**
 * App de Android: abre el selector de cuentas de Google del teléfono y regresa
 * la credencial para Firebase. Necesita el "ID de cliente web" de Firebase y la
 * huella SHA-1 de la llave del APK registrada en Firebase (ver docs/GUIA-DUENO.md).
 */
async function nativeGoogleCredential() {
  if (!config.googleWebClientId)
    throw Object.assign(new Error('Falta el ID de cliente web de Google.'), {
      code: 'fina/google-not-configured',
    });
  const { SocialLogin } = await import('@capgo/capacitor-social-login');
  if (!nativeGoogleReady) {
    await SocialLogin.initialize({ google: { webClientId: config.googleWebClientId } });
    nativeGoogleReady = true;
  }
  try {
    // Sin "scopes" extra: correo y perfil ya vienen incluidos.
    const res = await SocialLogin.login({ provider: 'google', options: {} });
    const idToken = (res.result as { idToken?: string | null }).idToken;
    if (!idToken) throw new Error('Google no regresó la credencial');
    return GoogleAuthProvider.credential(idToken);
  } catch (e) {
    throw Object.assign(new Error((e as Error)?.message ?? String(e)), {
      code: nativeGoogleCode((e as Error)?.message ?? ''),
    });
  }
}

/** Traduce los errores del selector de cuentas de Android a códigos propios. */
export function nativeGoogleCode(message: string): string {
  if (/cancel/i.test(message)) return 'auth/popup-closed-by-user';
  if (/28444|developer console|not set up|10:|DEVELOPER_ERROR/i.test(message))
    return 'fina/google-sha1';
  if (/no credentials|NoCredential/i.test(message)) return 'fina/google-no-account';
  if (/network|7:/i.test(message)) return 'auth/network-request-failed';
  return 'fina/google-native';
}

export async function signInGoogle(): Promise<void> {
  if (isCapacitor()) {
    await signInWithCredential(firebase().auth, await nativeGoogleCredential());
    return;
  }
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const { auth } = firebase();
  const isStandaloneIOS =
    /iphone|ipad/i.test(navigator.userAgent) && matchMedia('(display-mode: standalone)').matches;
  if (isStandaloneIOS) await signInWithRedirect(auth, provider);
  else await signInWithPopup(auth, provider);
}

export async function signInEmail(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(firebase().auth, email, password);
}

export async function signUpEmail(name: string, email: string, password: string): Promise<void> {
  const check = passwordStrength(password);
  if (!check.ok) throw Object.assign(new Error(check.message), { code: 'fina/weak-password' });
  const cred = await createUserWithEmailAndPassword(firebase().auth, email, password);
  if (name) await updateProfile(cred.user, { displayName: name });
  await sendEmailVerification(cred.user).catch(() => {});
}

export async function resendVerification(): Promise<void> {
  const u = firebase().auth.currentUser;
  if (u && !u.emailVerified) await sendEmailVerification(u);
}

const COMMON_PASSWORDS = [
  '12345678',
  '123456789',
  'password',
  'contraseña',
  'contrasena',
  'qwertyui',
  'iloveyou',
  'abcd1234',
  '11111111',
  'mexico123',
  'password1',
  '87654321',
  'fina1234',
];

/** Reglas de contraseña: 8+ caracteres, no común, y con variedad. Devuelve puntaje 0..4. */
export function passwordStrength(pw: string): { score: number; ok: boolean; message: string } {
  if (pw.length < 8) return { score: 0, ok: false, message: 'Usa al menos 8 caracteres.' };
  if (COMMON_PASSWORDS.includes(pw.toLowerCase()))
    return { score: 0, ok: false, message: 'Esa contraseña es muy común. Elige otra.' };
  let score = 1;
  if (pw.length >= 12) score++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score++;
  if (/^(.)\1+$/.test(pw)) score = 0;
  const ok = score >= 2;
  return {
    score,
    ok,
    message: ok
      ? score >= 3
        ? 'Contraseña fuerte'
        : 'Contraseña aceptable'
      : 'Combina mayúsculas, minúsculas, números o símbolos (o usa 12+ caracteres).',
  };
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(firebase().auth, email);
}

/**
 * Borra la copia sin internet (caché de Firestore) de este dispositivo. Tus
 * datos siguen en tu cuenta; al volver a entrar se descargan otra vez.
 */
export async function clearCloudCache(): Promise<void> {
  if (!db) return;
  const current = db;
  db = null;
  await terminate(current);
  // Si hay otra pestaña de Fina abierta, no se puede borrar ahora: se intenta en la próxima.
  await clearIndexedDbPersistence(current).catch(() => {});
}

export async function logOut(): Promise<void> {
  if (isCapacitor() && nativeGoogleReady) {
    // Para que la próxima vez vuelva a mostrar todas tus cuentas.
    const { SocialLogin } = await import('@capgo/capacitor-social-login');
    await SocialLogin.logout({ provider: 'google' }).catch(() => {});
  }
  await signOut(firebase().auth);
}

export async function idToken(): Promise<string | null> {
  const user = firebase().auth.currentUser;
  return user ? user.getIdToken() : null;
}

/** Mensajes de error de Firebase Auth en español claro. */
export function authErrorMessage(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code === 'fina/weak-password') return (e as Error).message;
  const map: Record<string, string> = {
    'auth/invalid-email': 'El correo no es válido.',
    'auth/user-not-found': 'No hay una cuenta con ese correo.',
    'auth/wrong-password': 'La contraseña no es correcta.',
    'auth/invalid-credential': 'Correo o contraseña incorrectos.',
    'auth/email-already-in-use': 'Ya existe una cuenta con ese correo. Inicia sesión.',
    'auth/weak-password': 'La contraseña debe tener al menos 6 caracteres.',
    'auth/popup-closed-by-user': 'Cerraste la ventana antes de terminar.',
    'auth/network-request-failed': 'Sin conexión. Revisa tu internet.',
    'auth/too-many-requests': 'Demasiados intentos. Espera un momento.',
    'auth/requires-recent-login': 'Por seguridad, vuelve a escribir tu contraseña.',
    'auth/user-mismatch': 'Esa no es la cuenta con la que entraste.',
    'auth/missing-password': 'Escribe tu contraseña.',
    'auth/unauthorized-domain':
      'Este dominio no está autorizado en Firebase (Authentication → Settings → Authorized domains).',
    'fina/google-not-configured':
      'Entrar con Google en la app aún no está listo. Por ahora entra con tu correo.',
    'fina/google-sha1':
      'Google no reconoce esta versión de la app. Por ahora entra con tu correo (falta registrar la huella SHA-1 en Firebase).',
    'fina/google-no-account':
      'No hay una cuenta de Google en este teléfono. Agrégala en Ajustes → Cuentas o entra con tu correo.',
    'fina/google-native': 'No se pudo entrar con Google. Intenta de nuevo o entra con tu correo.',
  };
  return map[code] ?? 'Algo salió mal. Intenta de nuevo.';
}

// ——————————————————— Seguridad de la cuenta ———————————————————

function me(): User {
  const u = firebase().auth.currentUser;
  if (!u)
    throw Object.assign(new Error('Inicia sesión de nuevo.'), { code: 'auth/no-current-user' });
  return u;
}

/** Cómo entra la persona: 'password' (correo y contraseña) y/o 'google.com'. */
export function providers(): string[] {
  return firebase().auth.currentUser?.providerData.map((p) => p.providerId) ?? [];
}

/** Hace cuánto (ms) se creó la cuenta. */
export function accountAgeMs(): number {
  const created = firebase().auth.currentUser?.metadata.creationTime;
  return created ? Date.now() - new Date(created).getTime() : 0;
}

/** Confirma que eres tú: con tu contraseña o con Google (según cómo entres). */
export async function reauthenticate(password?: string): Promise<void> {
  const u = me();
  if (providers().includes('password')) {
    if (!password)
      throw Object.assign(new Error('Escribe tu contraseña.'), { code: 'auth/missing-password' });
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email ?? '', password));
  } else if (isCapacitor()) {
    await reauthenticateWithCredential(u, await nativeGoogleCredential());
  } else {
    await reauthenticateWithPopup(u, new GoogleAuthProvider());
  }
}

export async function changePassword(current: string, next: string): Promise<void> {
  const check = passwordStrength(next);
  if (!check.ok) throw Object.assign(new Error(check.message), { code: 'fina/weak-password' });
  await reauthenticate(current);
  await updatePassword(me(), next);
}

/** Manda un enlace al correo nuevo; el cambio se hace cuando lo abres (y al anterior le llega un aviso). */
export async function changeEmail(password: string, newEmail: string): Promise<void> {
  await reauthenticate(password);
  await verifyBeforeUpdateEmail(me(), newEmail.trim());
}

/** Borra el usuario de Firebase (cuando no hay servidor que lo haga). Requiere haber confirmado hace poco. */
export async function deleteMe(): Promise<void> {
  await deleteUser(me());
}

/**
 * Las reglas leen "correo confirmado" del token. Si lo confirmaste con Fina cerrada, el
 * token guardado todavía dice que no (dura hasta una hora): se pide uno nuevo al abrir.
 */
export async function ensureVerifiedToken(user: User): Promise<void> {
  const check = async () => {
    const { claims } = await user.getIdTokenResult();
    if (claims.email_verified !== true) await user.getIdToken(true);
  };
  // Sin internet o con mala señal no se espera: se abre con lo guardado en este dispositivo.
  await Promise.race([check().catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
}

/** Vuelve a pedir el token para que Firestore vea "correo confirmado". */
export async function refreshToken(): Promise<void> {
  await firebase().auth.currentUser?.getIdToken(true);
}
