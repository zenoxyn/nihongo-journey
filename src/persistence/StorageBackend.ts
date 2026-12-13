export interface StorageBackend {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  isPersistent?: boolean;
}

export function createMemoryStorage(): StorageBackend {
  const store = new Map<string, string>();
  return {
    isPersistent: false,
    getItem(key) {
      return store.get(key) ?? null;
    },
    setItem(key, value) {
      store.set(key, value);
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

export const STORAGE_PROBE_KEY = 'nihongo:storage-probe';

export function isAppStorageKey(key: string | null | undefined): boolean {
  return typeof key === 'string' && key.startsWith('nihongo:') && key !== STORAGE_PROBE_KEY;
}

export function probeStorageWritable(backend: StorageBackend): boolean {
  try {
    backend.setItem('nihongo:storage-probe', '1');
    backend.removeItem('nihongo:storage-probe');
    return true;
  } catch {
    return false;
  }
}

const fallbackStore = createMemoryStorage();

export function getDefaultStorageBackend(): StorageBackend {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      const local = globalThis.localStorage;
      return probeStorageWritable(local) ? local : fallbackStore;
    }
  } catch {
    // Private browsing or non-DOM runtime
  }
  return fallbackStore;
}
