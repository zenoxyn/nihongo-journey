import { z } from 'zod';
import {
  AttemptResponseSchema,
  LessonProgressSchema,
  MistakeProgressSchema,
  PersonalVocabularySchema,
  QuizAttemptSchema,
  ReviewCardSchema,
  ReviewLogSchema,
  UserAchievementSchema,
  UserSettingsSchema,
  WritingProgressSchema,
  XpEventSchema,
} from '@/src/schemas/user';
import {
  CURRENT_SCHEMA_VERSION,
  STORAGE_KEYS,
  type AttemptResponse,
  type LessonProgress,
  type MistakeProgress,
  type PersonalVocabulary,
  type QuizAttempt,
  type ReviewCard,
  type ReviewLog,
  type UserAchievement,
  type UserSettings,
  type WritingProgress,
  type XpEvent,
} from '@/src/types/user';
import { clearIndexedDB } from './IndexedDBAdapter';
import { runStorageMigrations } from './migration';
import { createIndexedDBKvStore, HybridStorageBackend } from './HybridStorageBackend';
import {
  createMemoryStorage,
  getDefaultStorageBackend,
  probeStorageWritable,
  type StorageBackend,
} from './StorageBackend';

export const DEFAULT_USER_SETTINGS: UserSettings = {
  showRomaji: true,
  romajiMode: 'auto',
  showReadingLine: true,
  showFurigana: true,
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
  private readonly quarantinedKeys = new Set<string>();
  readonly isPersistent: boolean;
  /** Resolves once any async hydration (IndexedDB overflow preload) and
   * boot migrations/journal recovery have completed. Already resolved
   * for synchronous backends. */
  readonly ready: Promise<void>;

  constructor(backend?: StorageBackend) {
    if (backend) {
      // Explicit backend (tests, controlled embeddings): unchanged sync path.
      if (probeStorageWritable(backend)) {
        this.backend = backend;
        this.isPersistent = backend.isPersistent ?? true;
      } else {
        this.backend = createMemoryStorage();
        this.isPersistent = false;
      }
      this.initSync();
      this.ready = Promise.resolve();
      return;
    }
    const store = createIndexedDBKvStore();
    if (store) {
      // Browser app path: LocalStorage sync + IndexedDB overflow mirror.
      const hybrid = new HybridStorageBackend(getDefaultStorageBackend(), store);
      this.backend = hybrid;
      this.isPersistent = true;
      this.ready = hybrid.ready.then(() => this.initSync());
      return;
    }
    const fallback = getDefaultStorageBackend();
    if (probeStorageWritable(fallback)) {
      this.backend = fallback;
      this.isPersistent = fallback.isPersistent ?? true;
    } else {
      this.backend = createMemoryStorage();
      this.isPersistent = false;
    }
    this.initSync();
    this.ready = Promise.resolve();
  }

  private initSync(): void {
    runStorageMigrations(this.backend);
    // Import journal boot recovery: a leftover backup means a previous
    // import was hard-killed (or its rollback failed part-way).
    const backup = this.loadImportBackup();
    if (backup) {
      try {
        this.restoreUserDataSnapshot(backup);
        this.clearImportBackup();
      } catch {
        // Keep the journal so the next boot can retry; never crash boot here.
      }
    }
  }

  /** Keys currently overflowed to IndexedDB (empty on sync-only backends). */
  getOverflowKeys(): string[] {
    return this.backend instanceof HybridStorageBackend
      ? this.backend.getOverflowKeys()
      : [];
  }

  private quarantineCorrupt(key: string, raw: string): void {
    if (this.quarantinedKeys.has(key)) return;
    this.quarantinedKeys.add(key);
    try {
      this.backend.setItem(`${key}:corrupt`, raw);
    } catch {
      // Quarantine is best-effort; the Set above still prevents re-quarantining.
    }
    console.warn(`[storage] Data korup di "${key}" dikarantina ke "${key}:corrupt".`);
  }

  getQuarantinedKeys(): string[] {
    return [...this.quarantinedKeys];
  }

  captureUserDataSnapshot(): Record<string, string | null> {
    const raw: Record<string, string | null> = {};
    for (const key of Object.values(STORAGE_KEYS)) {
      if (key === STORAGE_KEYS.SCHEMA_VERSION || key === STORAGE_KEYS.IMPORT_BACKUP) continue;
      raw[key] = this.backend.getItem(key);
    }
    return raw;
  }

  restoreUserDataSnapshot(raw: Record<string, string | null>): void {
    for (const [key, value] of Object.entries(raw)) {
      if (value === null) {
        this.backend.removeItem(key);
      } else {
        this.backend.setItem(key, value);
      }
    }
  }

  saveImportBackup(raw: Record<string, string | null>): void {
    try {
      this.backend.setItem(STORAGE_KEYS.IMPORT_BACKUP, JSON.stringify(raw));
    } catch (err) {
      throw new StorageWriteError(
        `Gagal menyimpan jurnal impor (${err instanceof Error ? err.message : 'unknown'}).`
      );
    }
  }

  loadImportBackup(): Record<string, string | null> | null {
    let raw: string | null;
    try {
      raw = this.backend.getItem(STORAGE_KEYS.IMPORT_BACKUP);
    } catch {
      return null;
    }
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
      const out: Record<string, string | null> = {};
      for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
        if (value === null || typeof value === 'string') out[key] = value;
      }
      return out;
    } catch {
      return null;
    }
  }

  clearImportBackup(): void {
    this.backend.removeItem(STORAGE_KEYS.IMPORT_BACKUP);
  }

  private readJsonArray<T>(key: string, schema: z.ZodType<T>): T[] {
    const raw = this.backend.getItem(key);
    if (!raw) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      this.quarantineCorrupt(key, raw);
      return [];
    }
    if (!Array.isArray(parsed)) {
      this.quarantineCorrupt(key, raw);
      return [];
    }
    const valid: T[] = [];
    for (const item of parsed) {
      const res = schema.safeParse(item);
      if (res.success) valid.push(res.data);
    }
    return valid;
  }

  private writeJson(key: string, value: unknown): void {
    try {
      this.backend.setItem(key, JSON.stringify(value));
    } catch (err) {
      throw new StorageWriteError(
        `Penyimpanan penuh atau gagal menulis data (${err instanceof Error ? err.message : 'unknown'}).`
      );
    }
  }

  getSettings(): UserSettings {
    const raw = this.backend.getItem(STORAGE_KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_USER_SETTINGS };
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      this.quarantineCorrupt(STORAGE_KEYS.SETTINGS, raw);
      return { ...DEFAULT_USER_SETTINGS };
    }
    const parsed = UserSettingsSchema.safeParse(parsedJson);
    if (!parsed.success) {
      this.quarantineCorrupt(STORAGE_KEYS.SETTINGS, raw);
      return { ...DEFAULT_USER_SETTINGS };
    }
    return parsed.data;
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

  getMistakeProgress(): MistakeProgress {
    const raw = this.backend.getItem(STORAGE_KEYS.MISTAKE_PROGRESS);
    if (!raw) return {};
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      this.quarantineCorrupt(STORAGE_KEYS.MISTAKE_PROGRESS, raw);
      return {};
    }
    const parsed = MistakeProgressSchema.safeParse(parsedJson);
    if (!parsed.success) {
      this.quarantineCorrupt(STORAGE_KEYS.MISTAKE_PROGRESS, raw);
      return {};
    }
    return parsed.data;
  }

  saveMistakeProgress(progress: MistakeProgress): MistakeProgress {
    const validated = MistakeProgressSchema.parse(progress);
    this.writeJson(STORAGE_KEYS.MISTAKE_PROGRESS, validated);
    return validated;
  }

  getWritingProgress(): WritingProgress {
    const raw = this.backend.getItem(STORAGE_KEYS.WRITING_PROGRESS);
    if (!raw) return {};
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(raw);
    } catch {
      this.quarantineCorrupt(STORAGE_KEYS.WRITING_PROGRESS, raw);
      return {};
    }
    const parsed = WritingProgressSchema.safeParse(parsedJson);
    if (!parsed.success) {
      this.quarantineCorrupt(STORAGE_KEYS.WRITING_PROGRESS, raw);
      return {};
    }
    return parsed.data;
  }

  saveWritingProgress(progress: WritingProgress): WritingProgress {
    const validated = WritingProgressSchema.parse(progress);
    this.writeJson(STORAGE_KEYS.WRITING_PROGRESS, validated);
    return validated;
  }

  clearAllUserData(): void {
    Object.values(STORAGE_KEYS).forEach((key) => {
      if (key !== STORAGE_KEYS.SCHEMA_VERSION) {
        this.backend.removeItem(key);
      }
    });
    this.backend.setItem(STORAGE_KEYS.SCHEMA_VERSION, String(CURRENT_SCHEMA_VERSION));
    void clearIndexedDB();
  }
}
