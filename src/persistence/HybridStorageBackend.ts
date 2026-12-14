import { openDB, type IDBPDatabase } from 'idb';
import type { StorageBackend } from './StorageBackend';

/**
 * Minimal async key-value store over IndexedDB (`nihongo-journey-db`).
 * Returns null when IndexedDB is unavailable (Node tests, private mode
 * restrictions), letting the hybrid backend degrade to LocalStorage-only.
 */
export interface AsyncKvStore {
  getAll(): Promise<Array<{ key: string; value: string }>>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

const DB_NAME = 'nihongo-journey-db';
const STORE_NAME = 'kv';

export function createIndexedDBKvStore(): AsyncKvStore | null {
  if (typeof indexedDB === 'undefined') return null;
  let dbPromise: Promise<IDBPDatabase> | null = null;
  const open = (): Promise<IDBPDatabase> => {
    dbPromise ??= openDB(DB_NAME, 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      },
    });
    return dbPromise;
  };
  return {
    async getAll() {
      const db = await open();
      return (await db.getAll(STORE_NAME)) as Array<{ key: string; value: string }>;
    },
    async put(key, value) {
      const db = await open();
      await db.put(STORE_NAME, { key, value });
    },
    async delete(key) {
      const db = await open();
      await db.delete(STORE_NAME, key);
    },
  };
}

export const OVERFLOW_KEYS_STORAGE_KEY = 'nihongo:idb-overflow-keys';

/**
 * Hybrid sync/async storage backend.
 *
 * LocalStorage stays the synchronous source of truth (reads/writes are
 * instant and reload-safe). Every successful LocalStorage write is also
 * mirrored to IndexedDB (best-effort, serialised queue). When a write
 * throws (quota exceeded) and IndexedDB is available, that key
 * *overflows*: it moves to IndexedDB-only storage, its LocalStorage copy
 * is dropped to free space, and subsequent reads/writes go through an
 * in-memory cache hydrated from IndexedDB at boot (`ready`).
 *
 * The overflow key list itself is tiny and kept in LocalStorage so the
 * boot path stays synchronous up to the async hydration of values.
 */
export class HybridStorageBackend implements StorageBackend {
  readonly isPersistent: boolean;
  readonly ready: Promise<void>;
  private overflowKeys = new Set<string>();
  private overflowCache = new Map<string, string>();
  private writeQueue: Promise<void> = Promise.resolve();
  private store: AsyncKvStore | null;

  constructor(
    private readonly localBackend: StorageBackend,
    store: AsyncKvStore | null,
  ) {
    this.store = store;
    this.isPersistent = true;
    try {
      const raw = localBackend.getItem(OVERFLOW_KEYS_STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        for (const k of parsed) if (typeof k === 'string') this.overflowKeys.add(k);
      }
    } catch {
      // Corrupt overflow list: start clean, keys simply read-through LS.
    }
    this.ready = this.hydrate();
  }

  private async hydrate(): Promise<void> {
    if (!this.store || this.overflowKeys.size === 0) return;
    try {
      const all = await this.store.getAll();
      for (const entry of all) {
        if (this.overflowKeys.has(entry.key)) {
          this.overflowCache.set(entry.key, entry.value);
        }
      }
    } catch {
      // IndexedDB became unavailable mid-session: overflow keys stay
      // unreadable this session rather than crashing boot. New writes
      // to those keys will surface as storage errors.
      this.store = null;
    }
  }

  getOverflowKeys(): string[] {
    return [...this.overflowKeys];
  }

  getItem(key: string): string | null {
    if (this.overflowKeys.has(key)) {
      return this.overflowCache.get(key) ?? null;
    }
    return this.localBackend.getItem(key);
  }

  setItem(key: string, value: string): void {
    if (this.store && this.overflowKeys.has(key)) {
      this.overflowCache.set(key, value);
      this.enqueue(() => this.store!.put(key, value));
      return;
    }
    try {
      this.localBackend.setItem(key, value);
    } catch (err) {
      if (!this.store) throw err;
      // Quota/full: overflow this key to IndexedDB and free LS space.
      this.overflowKeys.add(key);
      this.overflowCache.set(key, value);
      try {
        this.localBackend.setItem(
          OVERFLOW_KEYS_STORAGE_KEY,
          JSON.stringify([...this.overflowKeys]),
        );
      } catch {
        // The overflow list itself not fitting LS means we are deeply
        // over quota; the in-memory set still serves this session.
      }
      try {
        this.localBackend.removeItem(key);
      } catch {
        // Best-effort space reclamation.
      }
      this.enqueue(() => this.store!.put(key, value));
      return;
    }
    if (this.store) {
      this.enqueue(() => this.store!.put(key, value));
    }
  }

  removeItem(key: string): void {
    this.overflowCache.delete(key);
    if (this.overflowKeys.delete(key)) {
      try {
        this.localBackend.setItem(
          OVERFLOW_KEYS_STORAGE_KEY,
          JSON.stringify([...this.overflowKeys]),
        );
      } catch {
        // Best-effort bookkeeping.
      }
    }
    try {
      this.localBackend.removeItem(key);
    } catch {
      // Best-effort.
    }
    if (this.store) {
      const store = this.store;
      this.enqueue(() => store.delete(key));
    }
  }

  private enqueue(op: () => Promise<void>): void {
    this.writeQueue = this.writeQueue.then(op, op).catch(() => {
      // Mirror/overflow writes are best-effort: a failed async put must
      // never surface as an unhandled rejection during normal use.
    });
  }
}
