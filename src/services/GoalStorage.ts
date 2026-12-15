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

/**
 * Waktu ekspor JSON terakhir yang berhasil (WS14). Disimpan terpisah di key
 * localStorage sendiri mengikuti pola tanggal target di atas: tidak ikut
 * ekspor/impor JSON. Nilai berupa ISO timestamp UTC kanonik
 * (`Date#toISOString()`) atau null bila belum pernah tercatat.
 */
export const LAST_EXPORT_AT_STORAGE_KEY = 'nihongo:lastExportAt';

const LAST_EXPORT_AT_DATE_PREFIX_RE = /^(\d{4}-\d{2}-\d{2})T/;

/**
 * Valid bila berupa ISO timestamp nyata. Nilai terparse dinormalisasi ke
 * bentuk kanonik `toISOString()`; tanggal kalender yang bergeser saat parse
 * (mis. `2026-02-30T…`) ditolak.
 */
export function normalizeLastExportAt(value: string | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const prefix = LAST_EXPORT_AT_DATE_PREFIX_RE.exec(trimmed);
  if (prefix && parsed.toISOString().slice(0, 10) !== prefix[1]) return null;
  return parsed.toISOString();
}

export function isValidLastExportAt(value: string): boolean {
  return normalizeLastExportAt(value) !== null;
}

export function getLastExportAt(
  backend: StorageBackend = getDefaultStorageBackend()
): string | null {
  try {
    return normalizeLastExportAt(backend.getItem(LAST_EXPORT_AT_STORAGE_KEY));
  } catch {
    return null;
  }
}

/**
 * Catat waktu ekspor berhasil, atau hapus bila `null`/kosong.
 * Mengembalikan timestamp tersimpan (atau `null`). Melempar Error untuk
 * format tidak valid dan StorageWriteError bila penulisan storage gagal.
 */
export function setLastExportAt(
  value: string | null,
  backend: StorageBackend = getDefaultStorageBackend()
): string | null {
  const trimmed = value?.trim() ?? '';
  const normalized = trimmed === '' ? null : normalizeLastExportAt(trimmed);
  if (trimmed !== '' && normalized === null) {
    throw new Error('Format waktu ekspor tidak valid. Gunakan format tanggal tahun-bulan-tanggal.');
  }
  try {
    if (normalized === null) {
      backend.removeItem(LAST_EXPORT_AT_STORAGE_KEY);
    } else {
      backend.setItem(LAST_EXPORT_AT_STORAGE_KEY, normalized);
    }
  } catch (err) {
    throw new StorageWriteError(
      `Penyimpanan penuh atau gagal menulis data (${err instanceof Error ? err.message : 'unknown'}).`
    );
  }
  return normalized;
}

/** True bila belum pernah backup atau backup terakhir lebih dari 30 hari lalu. */
export function isBackupStale(
  lastExportAt: string | null,
  nowIsoUtc: string = new Date().toISOString()
): boolean {
  const normalized = normalizeLastExportAt(lastExportAt);
  if (normalized === null) return true;
  const now = new Date(nowIsoUtc).getTime();
  if (Number.isNaN(now)) return true;
  return now - new Date(normalized).getTime() > 30 * 86_400_000;
}
