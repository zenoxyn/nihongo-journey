import { StorageWriteError } from '@/src/persistence';

/**
 * User-facing message for a failed local-storage write. Storage failures
 * (quota exceeded, private-mode restrictions) must surface as an error
 * toast instead of leaving the UI believing the change was saved.
 */
export function storageErrorMessage(err: unknown): string {
  if (err instanceof StorageWriteError) {
    return 'Gagal menyimpan: penyimpanan penuh atau tidak tersedia. Perubahan Anda belum tersimpan.';
  }
  return 'Gagal menyimpan ke penyimpanan lokal. Perubahan Anda belum tersimpan.';
}
