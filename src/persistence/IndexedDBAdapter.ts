import { openDB, type IDBPDatabase } from 'idb';

const DB_NAME = 'nihongo-journey-db';
const STORE_NAME = 'kv';
const DB_VERSION = 1;

async function getDb(): Promise<IDBPDatabase | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    return await openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      },
    });
  } catch {
    return null;
  }
}

export async function mirrorToIndexedDB(key: string, value: unknown): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    await db.put(STORE_NAME, value, key);
  } catch {
    // Graceful no-op in restricted iframe/storage environments
  }
}

export async function readFromIndexedDB<T>(key: string): Promise<T | null> {
  const db = await getDb();
  if (!db) return null;
  try {
    const val = await db.get(STORE_NAME, key);
    return (val as T | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function clearIndexedDB(): Promise<void> {
  const db = await getDb();
  if (!db) return;
  try {
    await db.clear(STORE_NAME);
  } catch {
    // Graceful no-op
  }
}
