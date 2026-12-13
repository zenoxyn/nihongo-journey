import { clearIndexedDB, LocalStorageAdapter } from '@/src/persistence';
import { ExportDataSchema } from '@/src/schemas/user';
import { CURRENT_SCHEMA_VERSION, type ExportData } from '@/src/types/user';

export const MAX_IMPORT_BYTES = 5_000_000;

export interface ImportSummary {
  mode: 'replace' | 'merge';
  progressCount: number;
  attemptsCount: number;
  reviewCardsCount: number;
  personalVocabCount: number;
  xpEventsCount: number;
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
    };

    const rollback = (): boolean => {
      let allRestored = true;
      const steps: Array<() => void> = [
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
        return {
          mode,
          progressCount: incoming.progress.length,
          attemptsCount: incoming.attempts.length,
          reviewCardsCount: incoming.reviewCards.length,
          personalVocabCount: incoming.personalVocab.length,
          xpEventsCount: incoming.xpEvents.length,
        };
      }

      // Merge mode: combine deduplicating by primary/idempotency keys
      const mergeByKey = <T>(existing: T[], added: T[], keyFn: (item: T) => string): T[] => {
        const map = new Map<string, T>();
        for (const e of existing) map.set(keyFn(e), e);
        for (const a of added) {
          const k = keyFn(a);
          if (!map.has(k)) map.set(k, a);
        }
        return [...map.values()];
      };

      const mergedProgress = mergeByKey(snapshot.progress, incoming.progress, (p) => p.lessonId);
      const mergedAttempts = mergeByKey(snapshot.attempts, incoming.attempts, (a) => a.id);
      const mergedResponses = mergeByKey(snapshot.responses, incoming.responses, (r) => r.id);
      const mergedCards = mergeByKey(
        snapshot.reviewCards,
        incoming.reviewCards,
        (c) => `${c.targetType}:${c.targetId}`
      );
      const mergedLogs = mergeByKey(snapshot.reviewLogs, incoming.reviewLogs, (l) => l.id);
      const mergedVocab = mergeByKey(snapshot.personalVocab, incoming.personalVocab, (v) => v.id);
      const mergedXp = mergeByKey(snapshot.xpEvents, incoming.xpEvents, (x) => x.idempotencyKey);
      const mergedAch = mergeByKey(
        snapshot.achievements,
        incoming.achievements,
        (a) => a.achievementKey
      );

      this.storage.saveProgress(mergedProgress);
      this.storage.saveAttempts(mergedAttempts);
      this.storage.saveResponses(mergedResponses);
      this.storage.saveReviewCards(mergedCards);
      this.storage.saveReviewLogs(mergedLogs);
      this.storage.savePersonalVocab(mergedVocab);
      this.storage.saveXpEvents(mergedXp);
      this.storage.saveAchievements(mergedAch);

      return {
        mode,
        progressCount: mergedProgress.length,
        attemptsCount: mergedAttempts.length,
        reviewCardsCount: mergedCards.length,
        personalVocabCount: mergedVocab.length,
        xpEventsCount: mergedXp.length,
      };
    } catch (err) {
      const restored = rollback();
      const cause = err instanceof Error ? err.message : String(err);
      throw new Error(
        restored
          ? `Impor gagal dan data sebelumnya berhasil dipulihkan. Penyebab: ${cause}`
          : `Impor gagal dan data sebelumnya gagal dipulihkan sebagian. Penyebab: ${cause}`
      );
    }
  }

  async resetAllData(): Promise<void> {
    this.storage.clearAllUserData();
    await clearIndexedDB();
  }
}
