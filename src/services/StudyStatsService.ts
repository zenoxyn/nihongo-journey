import { addLocalDaysToDateString, getLocalDateString } from '@/src/services/timezone';

/**
 * Agregasi statistik belajar harian (WS13) — fungsi murni atas collections
 * yang diteruskan pemanggil, tanpa membaca storage sendiri.
 *
 * Pengelompokan memakai tanggal lokal timezone pengguna via helper
 * `services/timezone` yang sudah ada, sehingga event di dekat tengah malam
 * UTC bisa masuk hari lokal yang berbeda.
 */

export interface DailyStudyPoint {
  /** Tanggal lokal `yyyy-mm-dd` pada timezone yang diberikan. */
  dateLocal: string;
  xp: number;
  reviews: number;
  studyMs: number;
}

export interface XpEventLike {
  xp: number;
  /** Field skema XpEvent (`occurredAt`); `eventTimestamp` diterima sebagai alias defensif. */
  occurredAt?: string;
  eventTimestamp?: string;
}

export interface ReviewLogLike {
  /** Field skema ReviewLog (`reviewedAt`); `createdAt` diterima sebagai alias defensif. */
  reviewedAt?: string;
  createdAt?: string;
}

export interface AttemptResponseLike {
  answeredAt: string | null;
  timeSpentMs: number | null;
}

export interface StudyStatsInput {
  xpEvents: readonly XpEventLike[];
  reviewLogs: readonly ReviewLogLike[];
  responses: readonly AttemptResponseLike[];
}

export interface DailySeriesTotals {
  xp: number;
  reviews: number;
  studyMs: number;
}

const LOCAL_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function normalizeDays(days: number): number {
  if (!Number.isFinite(days)) return 7;
  const floored = Math.floor(days);
  return floored >= 1 ? floored : 7;
}

/**
 * Ubah parameter akhir seri menjadi tanggal lokal `yyyy-mm-dd`.
 * Menerima tanggal lokal `yyyy-mm-dd` apa adanya, atau instant ISO UTC
 * (dikonversi memakai timezone). Nilai tidak valid jatuh ke hari ini
 * menurut timezone agar grafik tidak pernah crash.
 */
function normalizeEndDateLocal(
  endDateUtcISODateLocal: string,
  timezone: string,
  fallbackIsoUtc: string
): string {
  const trimmed = endDateUtcISODateLocal?.trim() ?? '';
  if (LOCAL_DATE_RE.test(trimmed)) {
    const parsed = new Date(`${trimmed}T00:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === trimmed) {
      return trimmed;
    }
  } else if (trimmed !== '') {
    try {
      return getLocalDateString(trimmed, timezone);
    } catch {
      // jatuh ke fallback di bawah
    }
  }
  try {
    return getLocalDateString(fallbackIsoUtc, timezone);
  } catch {
    return getLocalDateString(new Date().toISOString(), timezone);
  }
}

function localDateOf(timestamp: string | null | undefined, timezone: string): string | null {
  if (!timestamp) return null;
  try {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return null;
    return getLocalDateString(timestamp, timezone);
  } catch {
    return null;
  }
}

/**
 * Bangun seri harian sepanjang `days` hari yang berakhir pada
 * `endDateUtcISODateLocal` (inklusif), terurut tertua → terbaru.
 * Hari tanpa aktivitas tetap muncul dengan nilai 0.
 *
 * - XP: jumlah `xp` per `occurredAt` XpEvent.
 * - reviews: jumlah ReviewLog per `reviewedAt`.
 * - studyMs: jumlah `timeSpentMs` responses non-null per `answeredAt`;
 *   response tanpa `answeredAt`/`timeSpentMs` diabaikan dengan aman.
 * Event dengan timestamp tidak valid diabaikan (tidak crash).
 */
export function buildDailySeries(
  input: StudyStatsInput,
  timezone: string,
  endDateUtcISODateLocal: string,
  days: number
): DailyStudyPoint[] {
  const fallbackIsoUtc =
    endDateUtcISODateLocal && !LOCAL_DATE_RE.test(endDateUtcISODateLocal.trim())
      ? endDateUtcISODateLocal
      : new Date().toISOString();
  const endDateLocal = normalizeEndDateLocal(endDateUtcISODateLocal, timezone, fallbackIsoUtc);
  const dayCount = normalizeDays(days);

  const points = new Map<string, DailyStudyPoint>();
  for (let offset = dayCount - 1; offset >= 0; offset -= 1) {
    const dateLocal = addLocalDaysToDateString(endDateLocal, -offset);
    points.set(dateLocal, { dateLocal, xp: 0, reviews: 0, studyMs: 0 });
  }

  for (const event of input.xpEvents ?? []) {
    if (!event || typeof event.xp !== 'number' || !Number.isFinite(event.xp)) continue;
    const dateLocal = localDateOf(event.occurredAt ?? event.eventTimestamp, timezone);
    const point = dateLocal ? points.get(dateLocal) : undefined;
    if (point) point.xp += event.xp;
  }

  for (const log of input.reviewLogs ?? []) {
    if (!log) continue;
    const dateLocal = localDateOf(log.reviewedAt ?? log.createdAt, timezone);
    const point = dateLocal ? points.get(dateLocal) : undefined;
    if (point) point.reviews += 1;
  }

  for (const response of input.responses ?? []) {
    if (!response || !response.answeredAt || response.timeSpentMs === null || response.timeSpentMs === undefined) {
      continue;
    }
    if (
      typeof response.timeSpentMs !== 'number' ||
      !Number.isFinite(response.timeSpentMs) ||
      response.timeSpentMs < 0
    ) {
      continue;
    }
    const dateLocal = localDateOf(response.answeredAt, timezone);
    const point = dateLocal ? points.get(dateLocal) : undefined;
    if (point) point.studyMs += response.timeSpentMs;
  }

  return [...points.values()];
}

/** Total periode atas seri harian (untuk header kartu statistik). */
export function summarizeDailySeries(series: readonly DailyStudyPoint[]): DailySeriesTotals {
  return series.reduce<DailySeriesTotals>(
    (totals, point) => ({
      xp: totals.xp + point.xp,
      reviews: totals.reviews + point.reviews,
      studyMs: totals.studyMs + point.studyMs,
    }),
    { xp: 0, reviews: 0, studyMs: 0 }
  );
}
