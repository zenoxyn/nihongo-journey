import { clearIndexedDB, LocalStorageAdapter } from '@/src/persistence';
import { setLastExportAt, setTargetExamDate } from '@/src/services/GoalStorage';
import { ExportDataSchema } from '@/src/schemas/user';
import {
  readStoredTheme,
  readStoredThemeMode,
  saveStoredTheme,
  saveStoredThemeMode,
} from '@/src/theme/themeStorage';
import {
  CURRENT_SCHEMA_VERSION,
  type ExportData,
  type MistakeProgress,
  type WritingProgress,
} from '@/src/types/user';

export const MAX_IMPORT_BYTES = 5_000_000;

export interface ImportSummary {
  mode: 'replace' | 'merge';
  progressCount: number;
  attemptsCount: number;
  reviewCardsCount: number;
  personalVocabCount: number;
  xpEventsCount: number;
  appTheme?: 'default' | 'rpg' | 'travel';
  appThemeMode?: 'light' | 'dark';
  themeMode?: 'light' | 'dark';
}

function parseTimestampMs(value: unknown): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function mergeByKey<T>(existing: T[], added: T[], keyFn: (item: T) => string): T[] {
  const map = new Map<string, T>();
  for (const e of existing) map.set(keyFn(e), e);
  for (const a of added) {
    const k = keyFn(a);
    if (!map.has(k)) map.set(k, a);
  }
  return [...map.values()];
}

function mergeByTimestamp<T>(
  existing: T[],
  added: T[],
  keyFn: (item: T) => string,
  tsFn: (item: T) => unknown
): T[] {
  const map = new Map<string, T>();
  for (const e of existing) map.set(keyFn(e), e);
  for (const a of added) {
    const k = keyFn(a);
    if (!map.has(k)) {
      map.set(k, a);
      continue;
    }
    const incomingMs = parseTimestampMs(tsFn(a));
    const existingMs = parseTimestampMs(tsFn(map.get(k)!));
    // Invalid/empty incoming timestamp -> existing wins; newer incoming wins.
    if (incomingMs !== null && (existingMs === null || incomingMs > existingMs)) {
      map.set(k, a);
    }
  }
  return [...map.values()];
}

function mergeMistakeProgress(
  existing: MistakeProgress,
  incoming: MistakeProgress
): MistakeProgress {
  const merged: MistakeProgress = { ...existing };
  for (const [questionId, entry] of Object.entries(incoming)) {
    const current = merged[questionId];
    if (!current) {
      merged[questionId] = entry;
      continue;
    }
    const incomingMs = parseTimestampMs(entry.lastAttemptAt);
    const existingMs = parseTimestampMs(current.lastAttemptAt);
    if (incomingMs !== null && (existingMs === null || incomingMs > existingMs)) {
      merged[questionId] = entry;
    }
  }
  return merged;
}

function mergeWritingProgress(
  existing: WritingProgress,
  incoming: WritingProgress,
): WritingProgress {
  const merged: WritingProgress = { ...existing };
  for (const [char, entry] of Object.entries(incoming)) {
    const current = merged[char];
    if (!current) {
      merged[char] = entry;
      continue;
    }
    const incomingMs = parseTimestampMs(entry.lastPracticedAt);
    const existingMs = parseTimestampMs(current.lastPracticedAt);
    // Newer lastPracticedAt wins; missing/invalid incoming timestamp keeps existing.
    if (incomingMs !== null && (existingMs === null || incomingMs > existingMs)) {
      merged[char] = entry;
    }
  }
  return merged;
}

export class ExportImportService {
  constructor(private readonly storage: LocalStorageAdapter) {}

  exportAll(nowUtc: string): ExportData {
    const data: ExportData = {
      version: CURRENT_SCHEMA_VERSION,
      exportedAt: nowUtc,
      settings: this.storage.getSettings(),
      progress: this.storage.getProgress(),
      attempts: this.storage.getAttempts(),
      responses: this.storage.getResponses(),
      reviewCards: this.storage.getReviewCards(),
      reviewLogs: this.storage.getReviewLogs(),
      personalVocab: this.storage.getPersonalVocab(),
      xpEvents: this.storage.getXpEvents(),
      achievements: this.storage.getAchievements(),
      mistakeProgress: this.storage.getMistakeProgress(),
      writingProgress: this.storage.getWritingProgress(),
      appTheme: readStoredTheme(),
      appThemeMode: readStoredThemeMode(),
    };
    return ExportDataSchema.parse(data);
  }

  importJson(rawJson: string, mode: 'replace' | 'merge'): ImportSummary {
    const byteLength = new TextEncoder().encode(rawJson).length;
    if (byteLength > MAX_IMPORT_BYTES) {
      throw new Error(
        `Ukuran file impor (${byteLength} byte) melebihi batas maksimum 5 MB (${MAX_IMPORT_BYTES} byte). Kecilkan ukuran file lalu coba lagi.`
      );
    }

    let parsedRaw: unknown;
    try {
      parsedRaw = JSON.parse(rawJson);
    } catch {
      throw new Error('File JSON tidak dapat dibaca (format JSON tidak valid).');
    }

    const result = ExportDataSchema.safeParse(parsedRaw);
    if (!result.success) {
      throw new Error(
        `Struktur data impor tidak valid: ${result.error.issues[0]?.message ?? 'skema tidak sesuai'}`
      );
    }
    const incoming = result.data;

    if (incoming.version > CURRENT_SCHEMA_VERSION) {
      throw new Error(
        `Versi file impor (${incoming.version}) lebih baru daripada versi yang didukung aplikasi (${CURRENT_SCHEMA_VERSION}). Perbarui aplikasi terlebih dahulu.`
      );
    }
    if (incoming.settings.schemaVersion > CURRENT_SCHEMA_VERSION) {
      throw new Error(
        `Versi file impor pada pengaturan (${incoming.settings.schemaVersion}) lebih baru daripada versi yang didukung aplikasi (${CURRENT_SCHEMA_VERSION}). Perbarui aplikasi terlebih dahulu.`
      );
    }

    const snapshot = {
      settings: this.storage.getSettings(),
      progress: this.storage.getProgress(),
      attempts: this.storage.getAttempts(),
      responses: this.storage.getResponses(),
      reviewCards: this.storage.getReviewCards(),
      reviewLogs: this.storage.getReviewLogs(),
      personalVocab: this.storage.getPersonalVocab(),
      xpEvents: this.storage.getXpEvents(),
      achievements: this.storage.getAchievements(),
      mistakeProgress: this.storage.getMistakeProgress(),
      writingProgress: this.storage.getWritingProgress(),
    };

    // Referential integrity within the combined payload, before any write.
    const attemptIdsForRefs = new Set<string>(
      mode === 'replace'
        ? incoming.attempts.map((a) => a.id)
        : [...snapshot.attempts.map((a) => a.id), ...incoming.attempts.map((a) => a.id)]
    );
    for (const r of incoming.responses) {
      if (!attemptIdsForRefs.has(r.attemptId)) {
        throw new Error(
          `Impor ditolak: terdapat referensi yatim — response "${r.id}" merujuk attemptId "${r.attemptId}" yang tidak ada.`
        );
      }
    }
    const cardIdsForRefs = new Set<string>(
      mode === 'replace'
        ? incoming.reviewCards.map((c) => c.id)
        : [...snapshot.reviewCards.map((c) => c.id), ...incoming.reviewCards.map((c) => c.id)]
    );
    for (const l of incoming.reviewLogs) {
      if (!cardIdsForRefs.has(l.reviewCardId)) {
        throw new Error(
          `Impor ditolak: terdapat referensi yatim — reviewLog "${l.id}" merujuk reviewCardId "${l.reviewCardId}" yang tidak ada.`
        );
      }
    }

    // Import journal: persist the pre-import raw snapshot before touching
    // any user data so a hard kill mid-import can be recovered at next boot.
    try {
      const rawSnapshot = this.storage.captureUserDataSnapshot();
      this.storage.saveImportBackup(rawSnapshot);
    } catch (err) {
      const cause = err instanceof Error ? err.message : String(err);
      throw new Error(
        `Impor dibatalkan sebelum perubahan apa pun karena jurnal impor gagal disimpan. Penyebab: ${cause}`
      );
    }

    const rollback = (): boolean => {
      let allRestored = true;
      const steps: Array<() => void> = [
        () => this.storage.saveWritingProgress(snapshot.writingProgress),
        () => this.storage.saveMistakeProgress(snapshot.mistakeProgress),
        () => this.storage.saveAchievements(snapshot.achievements),
        () => this.storage.saveXpEvents(snapshot.xpEvents),
        () => this.storage.savePersonalVocab(snapshot.personalVocab),
        () => this.storage.saveReviewLogs(snapshot.reviewLogs),
        () => this.storage.saveReviewCards(snapshot.reviewCards),
        () => this.storage.saveResponses(snapshot.responses),
        () => this.storage.saveAttempts(snapshot.attempts),
        () => this.storage.saveProgress(snapshot.progress),
        () => this.storage.saveSettings(snapshot.settings),
      ];
      for (const step of steps) {
        try {
          step();
        } catch {
          allRestored = false;
        }
      }
      return allRestored;
    };

    let summary: ImportSummary;
    try {
      if (mode === 'replace') {
        this.storage.saveSettings(incoming.settings);
        this.storage.saveProgress(incoming.progress);
        this.storage.saveAttempts(incoming.attempts);
        this.storage.saveResponses(incoming.responses);
        this.storage.saveReviewCards(incoming.reviewCards);
        this.storage.saveReviewLogs(incoming.reviewLogs);
        this.storage.savePersonalVocab(incoming.personalVocab);
        this.storage.saveXpEvents(incoming.xpEvents);
        this.storage.saveAchievements(incoming.achievements);
        this.storage.saveMistakeProgress(incoming.mistakeProgress ?? {});
        this.storage.saveWritingProgress(incoming.writingProgress ?? {});
        summary = {
          mode,
          progressCount: incoming.progress.length,
          attemptsCount: incoming.attempts.length,
          reviewCardsCount: incoming.reviewCards.length,
          personalVocabCount: incoming.personalVocab.length,
          xpEventsCount: incoming.xpEvents.length,
        };
      } else {
        // Merge mode: timestamped collections are newer-wins; immutable
        // collections keep existing-wins deduplication.
        const mergedProgress = mergeByTimestamp(
          snapshot.progress,
          incoming.progress,
          (p) => p.lessonId,
          (p) => p.lastOpenedAt
        );
        const mergedAttempts = mergeByKey(snapshot.attempts, incoming.attempts, (a) => a.id);
        const mergedResponses = mergeByKey(snapshot.responses, incoming.responses, (r) => r.id);
        const mergedCards = mergeByTimestamp(
          snapshot.reviewCards,
          incoming.reviewCards,
          (c) => `${c.targetType}:${c.targetId}`,
          (c) => {
            const extra = (c as unknown as Record<string, unknown>)['updatedAt'];
            return typeof extra === 'string' && extra !== '' ? extra : c.lastReviewedAt;
          }
        );
        const mergedLogs = mergeByKey(snapshot.reviewLogs, incoming.reviewLogs, (l) => l.id);
        const mergedVocab = mergeByTimestamp(
          snapshot.personalVocab,
          incoming.personalVocab,
          (v) => v.id,
          (v) => v.updatedAt
        );
        const mergedXp = mergeByKey(snapshot.xpEvents, incoming.xpEvents, (x) => x.idempotencyKey);
        const mergedAch = mergeByKey(
          snapshot.achievements,
          incoming.achievements,
          (a) => a.achievementKey
        );
        const mergedMistakes = mergeMistakeProgress(
          snapshot.mistakeProgress,
          incoming.mistakeProgress ?? {}
        );
        const mergedWriting = mergeWritingProgress(
          snapshot.writingProgress,
          incoming.writingProgress ?? {}
        );

        this.storage.saveProgress(mergedProgress);
        this.storage.saveAttempts(mergedAttempts);
        this.storage.saveResponses(mergedResponses);
        this.storage.saveReviewCards(mergedCards);
        this.storage.saveReviewLogs(mergedLogs);
        this.storage.savePersonalVocab(mergedVocab);
        this.storage.saveXpEvents(mergedXp);
        this.storage.saveAchievements(mergedAch);
        this.storage.saveMistakeProgress(mergedMistakes);
        this.storage.saveWritingProgress(mergedWriting);

        summary = {
          mode,
          progressCount: mergedProgress.length,
          attemptsCount: mergedAttempts.length,
          reviewCardsCount: mergedCards.length,
          personalVocabCount: mergedVocab.length,
          xpEventsCount: mergedXp.length,
        };
      }

      if (incoming.appTheme !== undefined) {
        saveStoredTheme(incoming.appTheme);
        summary.appTheme = incoming.appTheme;
      }
      const effectiveThemeMode = incoming.appThemeMode ?? incoming.themeMode;
      if (effectiveThemeMode !== undefined) {
        saveStoredThemeMode(effectiveThemeMode);
        summary.appThemeMode = effectiveThemeMode;
        summary.themeMode = effectiveThemeMode;
      }

      this.storage.clearImportBackup();
    } catch (err) {
      const restored = rollback();
      const cause = err instanceof Error ? err.message : String(err);
      if (restored) {
        try {
          this.storage.clearImportBackup();
        } catch {
          // Best-effort: in-process rollback already succeeded.
        }
        throw new Error(
          `Impor gagal dan data sebelumnya berhasil dipulihkan. Penyebab: ${cause}`
        );
      }
      throw new Error(
        `Impor gagal dan data sebelumnya gagal dipulihkan sebagian. Jurnal impor tersimpan dan akan dipulihkan otomatis pada pemuatan aplikasi berikutnya. Penyebab: ${cause}`
      );
    }
    return summary;
  }

  async resetAllData(): Promise<void> {
    this.storage.clearAllUserData();
    // Goal keys live outside STORAGE_KEYS (see GoalStorage): without this a
    // reset would leave a stale target date and a "recently backed up" claim.
    try {
      setTargetExamDate(null);
      setLastExportAt(null);
    } catch {
      // Best-effort: clearing the main user data above already succeeded.
    }
    await clearIndexedDB();
  }
}
