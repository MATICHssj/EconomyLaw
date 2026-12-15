import { openDB, type IDBPDatabase } from 'idb';
import { COLLECTIONS, HOUSEHOLD_COLLECTIONS, type CollectionName } from '@fina/core';
import {
  stripUndefined,
  type AnyDoc,
  type DataBackend,
  type MetaDoc,
  type Space,
  type WriteOp,
} from './types';

const DB_NAME = 'fina-local';
const DB_VERSION = 6;

type Listener = (docs: AnyDoc[]) => void;
/** Almacén de IndexedDB: tus colecciones o las del hogar ("h_transactions"…). */
type Store = string;

const storeOf = (space: Space, col: CollectionName): Store =>
  space === 'household' ? `h_${col}` : col;
const HOUSEHOLD_STORES = HOUSEHOLD_COLLECTIONS.map((c) => storeOf('household', c));
const ALL_STORES = [...COLLECTIONS, ...HOUSEHOLD_STORES];

/**
 * Modo local: todo se guarda en este dispositivo (IndexedDB). Funciona sin
 * internet y sin cuenta. Se sincroniza entre pestañas con BroadcastChannel.
 * También guarda el hogar de "pareja en este teléfono" (almacenes h_*).
 */
export class LocalBackend implements DataBackend {
  readonly kind = 'local' as const;
  readonly uid = 'local';
  /** null = IndexedDB no disponible (navegación privada, vista previa): se usa solo memoria. */
  private db: Promise<IDBPDatabase | null>;
  private cache = new Map<Store, Map<string, AnyDoc>>();
  private listeners = new Map<Store, Set<Listener>>();
  private metaListeners = new Set<(m: MetaDoc) => void>();
  private meta: MetaDoc = {};
  private channel: BroadcastChannel | null = null;
  private loaded = new Map<Store, Promise<void>>();
  /** Cuenta escrituras por colección: si alguien escribe mientras leemos, se vuelve a leer. */
  private versions = new Map<Store, number>();

  constructor() {
    this.db = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        for (const store of ALL_STORES)
          if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: 'id' });
        if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta');
      },
    }).catch(() => null);
    try {
      this.channel = new BroadcastChannel('fina-local');
      this.channel.onmessage = (e: MessageEvent<{ col?: Store; meta?: boolean }>) => {
        if (e.data.meta) void this.reloadMeta();
        if (e.data.col) void this.reload(e.data.col);
      };
    } catch {
      this.channel = null;
    }
  }

  private async reload(col: Store) {
    for (let attempt = 0; attempt < 3; attempt++) {
      const version = this.versions.get(col) ?? 0;
      const db = await this.db;
      if (!db) break;
      const all = (await db.getAll(col).catch(() => [])) as AnyDoc[];
      // Una escritura durante la lectura no debe "desaparecer" de la pantalla.
      if ((this.versions.get(col) ?? 0) !== version) continue;
      this.cache.set(col, new Map(all.map((d) => [d.id, d])));
      break;
    }
    if (!this.cache.has(col)) this.cache.set(col, new Map());
    this.emit(col);
  }

  private async reloadMeta() {
    const db = await this.db;
    if (db)
      this.meta =
        ((await db.get('meta', 'me').catch(() => undefined)) as MetaDoc | undefined) ?? {};
    for (const l of this.metaListeners) l(this.meta);
  }

  private emit(col: Store) {
    const docs = [...(this.cache.get(col)?.values() ?? [])];
    for (const l of this.listeners.get(col) ?? []) l(docs);
  }

  subscribe(space: Space, collection: CollectionName, cb: Listener): () => void {
    if (space === 'household' && !HOUSEHOLD_COLLECTIONS.includes(collection)) {
      cb([]);
      return () => {};
    }
    const col = storeOf(space, collection);
    let set = this.listeners.get(col);
    if (!set) this.listeners.set(col, (set = new Set()));
    set.add(cb);
    if (!this.loaded.has(col)) this.loaded.set(col, this.reload(col));
    else if (this.cache.has(col)) cb([...this.cache.get(col)!.values()]);
    return () => set!.delete(cb);
  }

  subscribeMeta(cb: (m: MetaDoc) => void): () => void {
    this.metaListeners.add(cb);
    void this.reloadMeta();
    return () => this.metaListeners.delete(cb);
  }

  async write(ops: WriteOp[]): Promise<void> {
    const valid = ops.filter(
      (o) => o.space === 'personal' || HOUSEHOLD_COLLECTIONS.includes(o.col),
    );
    if (!valid.length) return;
    const touched = new Set<Store>();
    // Actualiza la memoria primero para que la interfaz responda al instante.
    for (const op of valid) {
      const col = storeOf(op.space, op.col);
      let map = this.cache.get(col);
      if (!map) this.cache.set(col, (map = new Map()));
      if (op.type === 'put') map.set(op.doc.id, stripUndefined(op.doc));
      else map.delete(op.id);
      touched.add(col);
      this.versions.set(col, (this.versions.get(col) ?? 0) + 1);
    }
    for (const col of touched) this.emit(col);
    const db = await this.db;
    if (!db) return;
    const tx = db.transaction([...touched], 'readwrite');
    for (const op of valid) {
      const store = tx.objectStore(storeOf(op.space, op.col));
      if (op.type === 'put') void store.put(stripUndefined(op.doc));
      else void store.delete(op.id);
    }
    await tx.done;
    for (const col of touched) this.broadcast({ col });
  }

  async setMeta(patch: MetaDoc): Promise<void> {
    this.meta = {
      profile: patch.profile
        ? { ...(this.meta.profile ?? {}), ...patch.profile }
        : this.meta.profile,
      settings: patch.settings
        ? { ...(this.meta.settings ?? {}), ...patch.settings }
        : this.meta.settings,
      household: 'household' in patch ? patch.household : this.meta.household,
    } as MetaDoc;
    for (const l of this.metaListeners) l(this.meta);
    const db = await this.db;
    if (db) await db.put('meta', stripUndefined(this.meta), 'me');
    this.broadcast({ meta: true });
  }

  async wipe(): Promise<void> {
    const db = await this.db;
    if (db) {
      const tx = db.transaction([...ALL_STORES, 'meta'], 'readwrite');
      for (const col of ALL_STORES) void tx.objectStore(col).clear();
      void tx.objectStore('meta').clear();
      await tx.done;
    }
    this.cache.clear();
    this.meta = {};
    for (const col of ALL_STORES) this.emit(col);
    for (const l of this.metaListeners) l(this.meta);
    this.broadcast({ meta: true });
  }

  setHousehold(): void {}

  /** Avisa a otras pestañas (si el canal ya se cerró, no pasa nada). */
  private broadcast(msg: { col?: Store; meta?: boolean }) {
    try {
      this.channel?.postMessage(msg);
    } catch {
      /* canal cerrado */
    }
  }

  dispose(): void {
    this.channel?.close();
    this.channel = null;
    this.listeners.clear();
    this.metaListeners.clear();
    // Cierra la base para no dejar conexiones abiertas al cambiar de modo o de cuenta.
    void this.db.then((db) => db?.close()).catch(() => {});
  }

  /**
   * Todos los documentos locales (para subirlos a la nube al crear cuenta). Lo del hogar
   * de este teléfono se suma a lo tuyo: en la nube tu pareja se une con su propia cuenta.
   */
  async exportAll(): Promise<{ meta: MetaDoc; data: Partial<Record<CollectionName, AnyDoc[]>> }> {
    const db = await this.db;
    const data: Partial<Record<CollectionName, AnyDoc[]>> = {};
    for (const col of COLLECTIONS) data[col] = db ? ((await db.getAll(col)) as AnyDoc[]) : [];
    for (const col of HOUSEHOLD_COLLECTIONS)
      if (db)
        data[col] = [
          ...(data[col] ?? []),
          ...((await db.getAll(storeOf('household', col))) as AnyDoc[]),
        ];
    return { meta: db ? (((await db.get('meta', 'me')) as MetaDoc | undefined) ?? {}) : {}, data };
  }
}
