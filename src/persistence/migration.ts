import { CURRENT_SCHEMA_VERSION, STORAGE_KEYS } from '@/src/types/user';
import type { StorageBackend } from './StorageBackend';

export function runStorageMigrations(backend: StorageBackend): void {
  try {
    const rawVer = backend.getItem(STORAGE_KEYS.SCHEMA_VERSION);
    const current = rawVer ? Number(rawVer) : 0;

    if (!Number.isFinite(current) || current < CURRENT_SCHEMA_VERSION) {
      // Future migrations (v1 -> v2, etc.) can transform keys here safely.
      try {
        backend.setItem(STORAGE_KEYS.SCHEMA_VERSION, String(CURRENT_SCHEMA_VERSION));
      } catch {
        // Migration failure must not crash boot.
      }
    }
  } catch {
    // Migration failure must not crash boot.
  }
}
