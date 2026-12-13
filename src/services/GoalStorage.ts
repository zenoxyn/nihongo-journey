import { StorageWriteError } from '@/src/persistence';
import { getDefaultStorageBackend, type StorageBackend } from '@/src/persistence/StorageBackend';

/**
 * Tanggal target ujian JLPT disimpan terpisah dari UserSettings di key
 * localStorage sendiri (tanpa migrasi skema). Karena itu tanggal ini tidak
 * ikut ekspor/impor JSON. Nilai berupa string ISO date `yyyy-mm-dd` atau
 * kosong/null bila belum ditetapkan.
 */
export const TARGET_EXAM_DATE_STORAGE_KEY = 'nihongo:targetExamDate';

const TARGET_EXAM_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Valid bila formatnya `yyyy-mm-dd` dan tanggalnya nyata
 * (mis. `2026-02-30` ditolak karena hasil parse bergeser ke tanggal lain).
 */
export function isValidTargetExamDate(value: string): boolean {
  if (!TARGET_EXAM_DATE_RE.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function normalizeTargetExamDate(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  if (trimmed === '') return null;
  return isValidTargetExamDate(trimmed) ? trimmed : null;
}

export function getTargetExamDate(
  backend: StorageBackend = getDefaultStorageBackend()
): string | null {
  try {
    return normalizeTargetExamDate(backend.getItem(TARGET_EXAM_DATE_STORAGE_KEY));
  } catch {
    return null;
  }
}

/**
 * Simpan tanggal target (`yyyy-mm-dd`), atau hapus bila `null`/kosong.
 * Mengembalikan tanggal tersimpan (atau `null`). Melempar Error untuk format
 * tidak valid dan StorageWriteError bila penulisan storage gagal, agar
 * pemanggil dapat menampilkan toast gagal yang sesuai.
 */
export function setTargetExamDate(
  value: string | null,
  backend: StorageBackend = getDefaultStorageBackend()
): string | null {
  const trimmed = value?.trim() ?? '';
  if (trimmed !== '' && !isValidTargetExamDate(trimmed)) {
    throw new Error('Format tanggal target ujian tidak valid. Gunakan format yyyy-mm-dd.');
  }
  const normalized = trimmed === '' ? null : trimmed;
  try {
    if (normalized === null) {
      backend.removeItem(TARGET_EXAM_DATE_STORAGE_KEY);
    } else {
      backend.setItem(TARGET_EXAM_DATE_STORAGE_KEY, normalized);
    }
  } catch (err) {
    throw new StorageWriteError(
      `Penyimpanan penuh atau gagal menulis data (${err instanceof Error ? err.message : 'unknown'}).`
    );
  }
  return normalized;
}
