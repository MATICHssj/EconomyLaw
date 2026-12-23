import { openDB } from 'idb';
import { newId } from '@fina/core';

/**
 * Fotos de tickets y garantías. Se guardan SOLO en este dispositivo
 * (IndexedDB), no en la nube: así no ocupan tu plan ni salen de tu teléfono.
 * El movimiento guarda "local:<id>" en `attachments`.
 */

const DB = 'fina-files';
const STORE = 'files';
export const LOCAL_PREFIX = 'local:';

interface StoredFile {
  id: string;
  type: string;
  /** Bytes de la foto (ArrayBuffer funciona en todos los navegadores, también Safari viejito). */
  data: ArrayBuffer;
  createdAt: string;
}

const open = () =>
  openDB(DB, 1, {
    upgrade(db) {
      db.createObjectStore(STORE, { keyPath: 'id' });
    },
  });

/** Achica la foto (máx. 1600 px, JPEG) para que no ocupe mucho. Si no se puede, la deja igual. */
async function shrink(file: Blob): Promise<Blob> {
  try {
    if (typeof createImageBitmap !== 'function' || !file.type.startsWith('image/')) return file;
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const out = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.75));
    return out && out.size < file.size ? out : file;
  } catch {
    return file;
  }
}

/** Guarda una foto y regresa la referencia para `attachments` ("local:<id>"). */
export async function saveLocalFile(file: Blob): Promise<string> {
  const blob = await shrink(file);
  const id = newId();
  const data = await blob.arrayBuffer();
  const db = await open();
  await db.put(STORE, {
    id,
    type: blob.type || 'image/jpeg',
    data,
    createdAt: new Date().toISOString(),
  } satisfies StoredFile);
  db.close();
  return `${LOCAL_PREFIX}${id}`;
}

/** La foto guardada, o null si no está en este dispositivo. */
export async function getLocalFile(ref: string): Promise<Blob | null> {
  if (!ref.startsWith(LOCAL_PREFIX)) return null;
  try {
    const db = await open();
    const f = (await db.get(STORE, ref.slice(LOCAL_PREFIX.length))) as StoredFile | undefined;
    db.close();
    return f ? new Blob([f.data], { type: f.type }) : null;
  } catch {
    return null;
  }
}

export async function deleteLocalFile(ref: string): Promise<void> {
  if (!ref.startsWith(LOCAL_PREFIX)) return;
  try {
    const db = await open();
    await db.delete(STORE, ref.slice(LOCAL_PREFIX.length));
    db.close();
  } catch {
    /* ya no estaba */
  }
}

/** Borra todas las fotos de este dispositivo (al borrar la cuenta). */
export async function clearLocalFiles(): Promise<void> {
  try {
    const db = await open();
    await db.clear(STORE);
    db.close();
  } catch {
    /* nada que borrar */
  }
}
