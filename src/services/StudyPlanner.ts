/**
 * Perencana ritme menuju tanggal ujian JLPT (F6) — fungsi murni.
 *
 * Mengubah sisa lesson dan hari menuju target menjadi target harian yang
 * realistis: `ceil(remainingLessons / daysLeft)` dengan lantai 1 lesson
 * per hari bila masih ada sisa. Review jatuh tempo ditampilkan apa adanya
 * (tidak dibagi — kartu SRS memang harus dikerjakan saat jatuh tempo).
 */

export interface PacingInput {
  /** Lesson kurikulum yang belum selesai (total - selesai). */
  remainingLessons: number;
  /** Hari menuju tanggal target (lokal). Null bila tanggal belum diatur. */
  daysLeft: number | null;
  /** Kartu review yang sudah jatuh tempo sekarang. */
  dueNow: number;
}

export interface PacingSuggestion {
  daysLeft: number;
  remainingLessons: number;
  lessonsPerDay: number;
  dueReviewsToday: number;
}

export function computePacing(input: PacingInput): PacingSuggestion | null {
  const { remainingLessons, daysLeft, dueNow } = input;
  if (daysLeft === null || !Number.isFinite(daysLeft) || daysLeft <= 0) return null;
  const safeRemaining = Math.max(0, Math.floor(remainingLessons) || 0);
  const lessonsPerDay =
    safeRemaining === 0 ? 0 : Math.max(1, Math.ceil(safeRemaining / daysLeft));
  return {
    daysLeft: Math.floor(daysLeft),
    remainingLessons: safeRemaining,
    lessonsPerDay,
    dueReviewsToday: Math.max(0, Math.floor(dueNow) || 0),
  };
}
