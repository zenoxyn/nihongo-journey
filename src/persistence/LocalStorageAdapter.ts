import { z } from 'zod';
import {
  AttemptResponseSchema,
  LessonProgressSchema,
  PersonalVocabularySchema,
  QuizAttemptSchema,
  ReviewCardSchema,
  ReviewLogSchema,
  UserAchievementSchema,
  UserSettingsSchema,
  XpEventSchema,
} from '@/src/schemas/user';
import {
  CURRENT_SCHEMA_VERSION,
  STORAGE_KEYS,
  type AttemptResponse,
  type LessonProgress,
  type PersonalVocabulary,
  type QuizAttempt,
  type ReviewCard,
  type ReviewLog,
  type UserAchievement,
  type UserSettings,
  type XpEvent,
} from '@/src/types/user';
import { mirrorToIndexedDB } from './IndexedDBAdapter';
import { runStorageMigrations } from './migration';
import {
  createMemoryStorage,
  getDefaultStorageBackend,
  probeStorageWritable,
  type StorageBackend,
} from './StorageBackend';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  showRomaji: true,
  showReadingLine: true,
  theme: 'light',
  timezone: 'Asia/Jakarta',
  masteryThresholdPercent: 80,
  schemaVersion: CURRENT_SCHEMA_VERSION,
};

export class StorageWriteError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageWriteError';
  }
}

export class LocalStorageAdapter {
  private readonly backend: StorageBackend;
  readonly isPersistent: boolean;

  constructor(backend: StorageBackend = getDefaultStorageBackend()) {
    if (probeStorageWritable(backend)) {
      this.backend = backend;
      this.isPersistent = backend.isPersistent ?? true;
    } else {
      this.backend = createMemoryStorage();
      this.isPersistent = false;
    }
    runStorageMigrations(this.backend);
  }

  private readJsonArray<T>(key: string, schema: z.ZodType<T>): T[] {
    const raw = this.backend.getItem(key);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      const valid: T[] = [];
      for (const item of parsed) {
        const res = schema.safeParse(item);
        if (res.success) valid.push(res.data);
      }
      return valid;
    } catch {
      return [];
    }
  }

  private writeJson(key: string, value: unknown): void {
    try {
      this.backend.setItem(key, JSON.stringify(value));
    } catch (err) {
      throw new StorageWriteError(
        `Penyimpanan penuh atau gagal menulis data (${err instanceof Error ? err.message : 'unknown'}).`
      );
    }
    if (key === STORAGE_KEYS.RESPONSES || key === STORAGE_KEYS.REVIEW_CARDS) {
      void mirrorToIndexedDB(key, value);
    }
  }

  getSettings(): UserSettings {
    const raw = this.backend.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    try {
      const parsed = UserSettingsSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : { ...DEFAULT_USER_SETTINGS };
    } catch {
      return { ...DEFAULT_USER_SETTINGS };
    }
  }

  saveSettings(settings: UserSettings): UserSettings {
    const validated = UserSettingsSchema.parse(settings);
    this.writeJson(STORAGE_KEYS.SETTINGS, validated);
    return validated;
  }

  getProgress(): LessonProgress[] {
    return this.readJsonArray(STORAGE_KEYS.PROGRESS, LessonProgressSchema);
  }

  saveProgress(items: LessonProgress[]): void {
    this.writeJson(STORAGE_KEYS.PROGRESS, items);
  }

  getAttempts(): QuizAttempt[] {
    return this.readJsonArray(STORAGE_KEYS.ATTEMPTS, QuizAttemptSchema);
  }

  saveAttempts(items: QuizAttempt[]): void {
    this.writeJson(STORAGE_KEYS.ATTEMPTS, items);
  }

  getResponses(): AttemptResponse[] {
    return this.readJsonArray(STORAGE_KEYS.RESPONSES, AttemptResponseSchema);
  }

  saveResponses(items: AttemptResponse[]): void {
    this.writeJson(STORAGE_KEYS.RESPONSES, items);
  }

  getReviewCards(): ReviewCard[] {
    return this.readJsonArray(STORAGE_KEYS.REVIEW_CARDS, ReviewCardSchema);
  }

  saveReviewCards(items: ReviewCard[]): void {
    this.writeJson(STORAGE_KEYS.REVIEW_CARDS, items);
  }

  getReviewLogs(): ReviewLog[] {
    return this.readJsonArray(STORAGE_KEYS.REVIEW_LOGS, ReviewLogSchema);
  }

  saveReviewLogs(items: ReviewLog[]): void {
    this.writeJson(STORAGE_KEYS.REVIEW_LOGS, items);
  }

  getPersonalVocab(): PersonalVocabulary[] {
    return this.readJsonArray(STORAGE_KEYS.PERSONAL_VOCAB, PersonalVocabularySchema);
  }

  savePersonalVocab(items: PersonalVocabulary[]): void {
    this.writeJson(STORAGE_KEYS.PERSONAL_VOCAB, items);
  }

  getXpEvents(): XpEvent[] {
    return this.readJsonArray(STORAGE_KEYS.XP_EVENTS, XpEventSchema);
  }

  saveXpEvents(items: XpEvent[]): void {
    this.writeJson(STORAGE_KEYS.XP_EVENTS, items);
  }

  getAchievements(): UserAchievement[] {
    return this.readJsonArray(STORAGE_KEYS.ACHIEVEMENTS, UserAchievementSchema);
  }

  saveAchievements(items: UserAchievement[]): void {
    this.writeJson(STORAGE_KEYS.ACHIEVEMENTS, items);
  }

  clearAllUserData(): void {
    Object.values(STORAGE_KEYS).forEach((key) => {
      if (key !== STORAGE_KEYS.SCHEMA_VERSION) {
        this.backend.removeItem(key);
      }
    });
    this.backend.setItem(STORAGE_KEYS.SCHEMA_VERSION, String(CURRENT_SCHEMA_VERSION));
  }
}
