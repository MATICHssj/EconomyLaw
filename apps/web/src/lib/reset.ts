import { leaveHousehold } from './household';
import { openDB } from 'idb';
import { COLLECTIONS, type Settings } from '@fina/core';
import { config, hasWorker } from '@/config';
import { workerFetch } from '@/lib/api';
import { deviceLabel } from '@/lib/device';
import { clearPin } from '@/lib/security';
import { clearLocalFiles } from '@/lib/files';
import { useData } from '@/stores/data';
import { useSession } from '@/stores/session';

/**
 * "Reiniciar desde cero" y "Borrar mi cuenta". Antes de reiniciar guardamos una
 * copia de rescate SOLO en este dispositivo por 7 días (por si te arrepientes).
 */

const RESCUE_DB = 'fina-rescue';
const RESCUE_DAYS = 7;

/** Lo que se conserva al reiniciar: tu seguridad y cómo se ve la app. */
export const KEEP_SETTINGS: Array<keyof Settings> = [
  'theme',
  'accent',
  'fontScale',
  'iconStyle',
  'privacyMode',
  'pinEnabled',
  'notifications',
  'quietHours',
];

/** Progreso y recordatorios del dispositivo que se reinician junto con tus datos. */
const LOCAL_PROGRESS = [
  'fina:lessons',
  'fina:seen',
  'fina:learn-path',
  'fina:balance-check-asked',
  'fina:last-backup',
  'fina:backup-snooze',
  'fina:car',
  'fina:invertir',
  'fina:plazo',
  'fina:charges-ok',
  'fina:visits',
  'fina:insights-hidden',
];

export interface Rescue {
  savedAt: string;
  until: string;
  json: string;
}

const rescueDb = () =>
  openDB(RESCUE_DB, 1, {
    upgrade(db) {
      db.createObjectStore('snap');
    },
  });

function snapshot(): string {
  const s = useData.getState();
  const data: Record<string, unknown> = {
    exportedAt: new Date().toISOString(),
    app: 'Fina',
    profile: s.profile,
    settings: s.settings,
  };
  for (const col of COLLECTIONS) data[col] = s.data[col].map(({ space: _s, ...rest }) => rest);
  return JSON.stringify(data);
}

export async function saveRescue(now = new Date()): Promise<void> {
  const db = await rescueDb();
  const until = new Date(now.getTime() + RESCUE_DAYS * 86_400_000).toISOString();
  await db.put(
    'snap',
    { savedAt: now.toISOString(), until, json: snapshot() } satisfies Rescue,
    'last',
  );
  db.close();
}

/** La copia de rescate, si existe y no ha vencido (si venció, se borra). */
export async function getRescue(now = new Date()): Promise<Rescue | null> {
  try {
    const db = await rescueDb();
    const r = (await db.get('snap', 'last')) as Rescue | undefined;
    if (r && r.until < now.toISOString()) await db.delete('snap', 'last');
    db.close();
    return r && r.until >= now.toISOString() ? r : null;
  } catch {
    return null;
  }
}

export async function clearRescue(): Promise<void> {
  try {
    const db = await rescueDb();
    await db.delete('snap', 'last');
    db.close();
  } catch {
    /* nada que borrar */
  }
}

function clearLocalProgress() {
  try {
    for (const k of LOCAL_PROGRESS) localStorage.removeItem(k);
  } catch {
    /* sin almacenamiento */
  }
}

const usesServer = () => useSession.getState().mode === 'firebase' && hasWorker();

/** Sin servidor: sal del hogar antes de borrar, para no dejar tus totales a la vista. */
async function leaveCloudHousehold() {
  const h = useData.getState().household;
  if (h && !h.local) await leaveHousehold(h.id);
}

/** Borra tus datos (movimientos, cuentas, metas, perfil…) y conserva cuenta, PIN y apariencia. */
export async function resetEverything(opts: { code?: string; keepRescue: boolean }): Promise<void> {
  const s = useData.getState();
  const kept = Object.fromEntries(
    KEEP_SETTINGS.map((k) => [k, s.settings[k]]),
  ) as Partial<Settings>;
  if (opts.keepRescue) await saveRescue();
  else await clearRescue();
  if (usesServer()) {
    await workerFetch('/api/account/reset', { code: opts.code, device: deviceLabel() });
  } else {
    if (!s.backend) throw new Error('No hay datos que borrar.');
    await leaveCloudHousehold();
    await s.backend.wipe();
    await s.updateSettings(kept);
  }
  clearLocalProgress();
  try {
    sessionStorage.setItem('fina:notice', 'reset');
  } catch {
    /* solo es el aviso */
  }
}

/** Borra tu cuenta y TODO. Sin copia de rescate. */
export async function deleteAccount(opts: { code?: string }): Promise<void> {
  const session = useSession.getState();
  const s = useData.getState();
  if (usesServer()) {
    await workerFetch('/api/account/delete', { code: opts.code, device: deviceLabel() });
  } else {
    await leaveCloudHousehold();
    await s.backend?.wipe();
    if (session.mode === 'firebase' && config.firebase) {
      const fb = await import('@/lib/firebase');
      await fb.deleteMe();
    }
  }
  await clearRescue();
  await clearLocalFiles();
  clearPin();
  clearLocalProgress();
  await session.signOut();
}
