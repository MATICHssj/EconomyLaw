/**
 * Pasar del modo sin cuenta a la nube: entrar con Google (o correo) y subir lo
 * que ya tenías en este teléfono a tu cuenta.
 */

const MIGRATE_KEY = 'fina:migrate';
const MODE_KEY = 'fina:mode';

/** ¿Hay datos de este teléfono esperando subirse a la cuenta con la que entraste? */
export function wantsMigration(): boolean {
  try {
    return localStorage.getItem(MIGRATE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMigration(on: boolean) {
  try {
    if (on) localStorage.setItem(MIGRATE_KEY, '1');
    else localStorage.removeItem(MIGRATE_KEY);
  } catch {
    /* sin almacenamiento */
  }
}

/** Qué hacer al entrar: nada, subir solo (cuenta nueva) o preguntar (la cuenta ya tiene datos). */
export function migrationPlan(
  cloud: { onboarded: boolean; docs: number },
  local: { onboarded: boolean; docs: number },
): 'none' | 'auto' | 'ask' {
  if (!local.onboarded && local.docs === 0) return 'none';
  if (!cloud.onboarded && cloud.docs === 0) return 'auto';
  return local.docs === 0 ? 'none' : 'ask';
}

/**
 * Desde el modo sin cuenta: abre el selector de cuentas de Google sin recargar.
 * Al entrar, la app cambia sola a la nube y sube lo de este teléfono.
 */
export async function signInGoogleFromLocal(): Promise<void> {
  setMigration(true);
  try {
    const fb = await import('@/lib/firebase');
    await fb.signInGoogle();
  } catch (e) {
    setMigration(false);
    throw e;
  }
}

/** Desde el modo sin cuenta: va a la pantalla de entrar con correo (recarga la app). */
export function signInEmailFromLocal() {
  setMigration(true);
  try {
    localStorage.removeItem(MODE_KEY);
  } catch {
    /* sin almacenamiento */
  }
  location.reload();
}
