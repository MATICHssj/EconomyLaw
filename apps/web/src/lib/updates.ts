import { create } from 'zustand';
import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { config } from '@/config';
import { useUI } from '@/stores/ui';
import { isCapacitor } from './pwa';

/**
 * APK fuera de la tienda: revisa si hay una versión nueva en GitHub Releases y
 * la instala DESDE LA APP (sin abrir Chrome):
 *   1. La app descarga el APK a su caché privada.
 *   2. Revisa que sea Fina, más nueva y firmada con la misma llave (si no, la borra).
 *   3. Abre el instalador de Android; tus datos se quedan.
 * En la web/iPhone no hace falta: se actualiza sola.
 */
const KEY = 'fina:update-check';
/** Versión ya descargada que falta instalar (por si Android reinicia la app al dar el permiso). */
const PENDING = 'fina:update-pending';
const EVERY_MS = 12 * 60 * 60 * 1000;

export interface UpdateInfo {
  available: boolean;
  latest: string | null;
  /** Descarga directa del APK de esa versión (solo GitHub). */
  url?: string;
  /** Huella SHA-256 que publica GitHub para el archivo (si la da). */
  sha256?: string;
}

interface FinaUpdaterPlugin {
  download(o: {
    url: string;
    sha256?: string;
  }): Promise<{ versionName: string; versionCode: number }>;
  canInstall(): Promise<{ allowed: boolean; supported: boolean; fromPlay?: boolean }>;
  openInstallSettings(): Promise<void>;
  install(): Promise<void>;
  cleanup(): Promise<void>;
  addListener(
    event: 'progress',
    cb: (d: { percent: number }) => void,
  ): Promise<PluginListenerHandle>;
}

const Updater = registerPlugin<FinaUpdaterPlugin>('FinaUpdater');

export function buildOf(tag: string): number | null {
  const m = /(\d+)$/.exec(tag.replace(/^v/, ''));
  return m ? Number(m[1]) : null;
}

/** Solo se aceptan descargas de las versiones publicadas en el repositorio de Fina. */
export function isTrustedApkUrl(url: string): boolean {
  try {
    const u = new URL(url);
    const repo = new URL(config.repoUrl).pathname.toLowerCase();
    return (
      u.protocol === 'https:' &&
      u.hostname === 'github.com' &&
      u.pathname.toLowerCase().startsWith(`${repo}/releases/`) &&
      u.pathname.endsWith('.apk')
    );
  } catch {
    return false;
  }
}

interface ReleaseAsset {
  name?: string;
  browser_download_url?: string;
  digest?: string | null;
}

/** Elige el APK de la versión y su huella (GitHub la da como "sha256:…"). */
export function pickApk(assets: ReleaseAsset[] | undefined): { url?: string; sha256?: string } {
  const apk =
    assets?.find((a) => a.name === 'fina.apk') ?? assets?.find((a) => a.name?.endsWith('.apk'));
  const url = apk?.browser_download_url;
  if (!url || !isTrustedApkUrl(url)) return {};
  const m = /^sha256:([0-9a-f]{64})$/i.exec(apk?.digest ?? '');
  return { url, sha256: m?.[1]?.toLowerCase() };
}

export async function checkForUpdate(force = false): Promise<UpdateInfo> {
  const current = Number(config.build);
  if (!isCapacitor() || !current) return { available: false, latest: null };
  try {
    const last = Number(localStorage.getItem(KEY) ?? 0);
    if (!force && Date.now() - last < EVERY_MS) return { available: false, latest: null };
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* sin almacenamiento */
  }
  // Instalada desde Google Play: Play la actualiza.
  const where = await Updater.canInstall().catch(() => null);
  if (where?.fromPlay) return { available: false, latest: null };
  const repo = config.repoUrl.replace('https://github.com/', '');
  const r = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!r.ok) return { available: false, latest: null };
  const rel = (await r.json()) as { tag_name?: string; assets?: ReleaseAsset[] };
  const latestBuild = rel.tag_name ? buildOf(rel.tag_name) : null;
  const latest = rel.tag_name?.replace(/^v/, '') ?? null;
  return {
    available: latestBuild !== null && latestBuild > current,
    latest,
    ...pickApk(rel.assets),
  };
}

// ——— Estado de la actualización (lo muestra UpdateSheet) ———

export type UpdateStep = 'idle' | 'downloading' | 'permission' | 'ready' | 'error';

interface UpdateState {
  step: UpdateStep;
  percent: number;
  latest: string | null;
  error: string | null;
  /** Si falló por la llave: ofrecer la página de descarga. */
  otherKey: boolean;
  set(p: Partial<Omit<UpdateState, 'set'>>): void;
}

export const useUpdate = create<UpdateState>((set) => ({
  step: 'idle',
  percent: 0,
  latest: null,
  error: null,
  otherKey: false,
  set: (p) => set(p),
}));

const ERRORS: Record<string, string> = {
  'other-key':
    'Esta versión de Fina se instaló de otro lado (por ejemplo, una versión de prueba). Para actualizar, desinstálala e instala la nueva desde la página de descarga. Antes, si no tienes cuenta, guarda un respaldo en Ajustes.',
  'not-fina': 'El archivo descargado no es Fina, así que lo borré. Intenta de nuevo más tarde.',
  checksum: 'El archivo llegó incompleto o alterado, así que lo borré. Intenta de nuevo.',
  'not-newer': 'Ya tienes la versión más reciente.',
  'too-big': 'El archivo es demasiado grande. Intenta de nuevo más tarde.',
  network: 'No se pudo descargar. Revisa tu internet e intenta de nuevo.',
  unsupported:
    'Tu Android es muy antiguo para actualizar desde la app. Descarga la versión nueva desde la página de descarga.',
};

function errorCode(e: unknown): string {
  const code = (e as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : 'network';
}

/** Descarga, revisa y abre el instalador. Todo dentro de la app. */
export async function startUpdate(info?: UpdateInfo): Promise<void> {
  const s = useUpdate.getState();
  if (s.step === 'downloading') return;
  const url = info?.url && isTrustedApkUrl(info.url) ? info.url : config.apkUrl;
  if (!isTrustedApkUrl(url)) {
    s.set({ step: 'error', error: ERRORS.network ?? null, otherKey: false });
    return;
  }
  s.set({
    step: 'downloading',
    percent: 0,
    latest: info?.latest ?? null,
    error: null,
    otherKey: false,
  });
  let handle: PluginListenerHandle | undefined;
  try {
    handle = await Updater.addListener('progress', (d) =>
      useUpdate.getState().set({ percent: d.percent }),
    );
    await Updater.download({ url, sha256: info?.sha256 });
    try {
      localStorage.setItem(PENDING, JSON.stringify({ ...info, url }));
    } catch {
      /* sin almacenamiento */
    }
    await installOrAskPermission();
  } catch (e) {
    const code = errorCode(e);
    useUpdate.getState().set({
      step: 'error',
      error: ERRORS[code] ?? ERRORS.network ?? null,
      otherKey: code === 'other-key' || code === 'unsupported',
    });
  } finally {
    void handle?.remove();
  }
}

/** Si Android ya dejó a Fina instalar su actualización, abre el instalador; si no, pide el permiso. */
export async function installOrAskPermission(): Promise<void> {
  const { allowed, supported } = await Updater.canInstall();
  if (!supported) throw Object.assign(new Error('unsupported'), { code: 'unsupported' });
  if (!allowed) {
    useUpdate.getState().set({ step: 'permission' });
    return;
  }
  useUpdate.getState().set({ step: 'ready' });
  try {
    await Updater.install();
  } catch (e) {
    // El archivo ya no está (Android limpió la caché): se descarga otra vez.
    if (errorCode(e) === 'missing') return startUpdate(readPending() ?? undefined);
    throw e;
  }
}

/** Botón "Instalar" / regreso de Ajustes: intenta otra vez y muestra el error si falla. */
export async function retryInstall(): Promise<void> {
  try {
    await installOrAskPermission();
  } catch (e) {
    const code = errorCode(e);
    useUpdate.getState().set({
      step: 'error',
      error: ERRORS[code] ?? ERRORS.network ?? null,
      otherKey: code === 'other-key' || code === 'unsupported',
    });
  }
}

function readPending(): UpdateInfo | null {
  try {
    const raw = localStorage.getItem(PENDING);
    return raw ? (JSON.parse(raw) as UpdateInfo) : null;
  } catch {
    return null;
  }
}

function clearPending() {
  try {
    localStorage.removeItem(PENDING);
  } catch {
    /* sin almacenamiento */
  }
}

export async function openInstallPermission(): Promise<void> {
  await Updater.openInstallSettings();
}

export function cancelUpdate() {
  useUpdate.getState().set({ step: 'idle', percent: 0, error: null, otherKey: false });
  clearPending();
  if (isCapacitor()) void Updater.cleanup().catch(() => {});
}

/** Solo para quien instaló una versión de prueba: la página de descarga. */
export function openDownloadPage() {
  window.open(config.apkUrl.replace(/\/releases\/.*/, '/releases/latest'), '_blank');
}

/** Al abrir la app: sigue una actualización a medias, o borra el APK viejo y revisa si hay otra. */
export async function notifyIfUpdate(): Promise<void> {
  const pending = readPending();
  const pendingBuild = pending?.latest ? buildOf(pending.latest) : null;
  if (pending && pendingBuild && pendingBuild > Number(config.build)) {
    // Ya estaba descargada: se ofrece instalar (sin abrir el instalador solo).
    useUpdate.getState().set({ latest: pending.latest, step: 'ready' });
    return;
  }
  clearPending();
  void Updater.cleanup().catch(() => {});
  const u = await checkForUpdate().catch(() => null);
  if (!u?.available) return;
  useUI.getState().pushToast({
    text: `Hay una versión nueva de Fina${u.latest ? ` (${u.latest})` : ''}.`,
    tone: 'info',
    actions: [{ label: 'Actualizar', onClick: () => void startUpdate(u) }],
    timeout: 20000,
  });
}
