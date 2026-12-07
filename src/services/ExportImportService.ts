import { clearIndexedDB, LocalStorageAdapter } from '@/src/persistence';
import { ExportDataSchema } from '@/src/schemas/user';
import { CURRENT_SCHEMA_VERSION, type ExportData } from '@/src/types/user';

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

    const mergedProgress = mergeByKey(
      this.storage.getProgress(),
      incoming.progress,
      (p) => p.lessonId
    );
    const mergedAttempts = mergeByKey(
      this.storage.getAttempts(),
      incoming.attempts,
      (a) => a.id
    );
    const mergedResponses = mergeByKey(
      this.storage.getResponses(),
      incoming.responses,
      (r) => r.id
    );
    const mergedCards = mergeByKey(
      this.storage.getReviewCards(),
      incoming.reviewCards,
      (c) => `${c.targetType}:${c.targetId}`
    );
    const mergedLogs = mergeByKey(
      this.storage.getReviewLogs(),
      incoming.reviewLogs,
      (l) => l.id
    );
    const mergedVocab = mergeByKey(
      this.storage.getPersonalVocab(),
      incoming.personalVocab,
      (v) => v.id
    );
    const mergedXp = mergeByKey(
      this.storage.getXpEvents(),
      incoming.xpEvents,
      (x) => x.idempotencyKey
    );
    const mergedAch = mergeByKey(
      this.storage.getAchievements(),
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
  }

  async resetAllData(): Promise<void> {
    this.storage.clearAllUserData();
    await clearIndexedDB();
  }
}
