import type { QuestionType } from './content';

export const STORAGE_KEYS = {
  SETTINGS: 'nihongo:settings',
  PROGRESS: 'nihongo:progress',
  ATTEMPTS: 'nihongo:attempts',
  RESPONSES: 'nihongo:responses',
  REVIEW_CARDS: 'nihongo:reviewCards',
  REVIEW_LOGS: 'nihongo:reviewLogs',
  PERSONAL_VOCAB: 'nihongo:personalVocab',
  MISTAKE_PROGRESS: 'nihongo:mistakeProgress',
  WRITING_PROGRESS: 'nihongo:writingProgress',
  XP_EVENTS: 'nihongo:xpEvents',
  ACHIEVEMENTS: 'nihongo:achievements',
  SCHEMA_VERSION: 'nihongo:schemaVersion',
  IMPORT_BACKUP: 'nihongo:importBackup',
} as const;

export const CURRENT_SCHEMA_VERSION = 1;

export type ThemeMode = 'light' | 'dark' | 'system';

export type RomajiMode = 'auto' | 'always' | 'never';

export interface UserSettings {
  showRomaji: boolean;
  /**
   * Romaji fade (F8): 'auto' hides romaji lines on advanced (L3) passages,
   * 'always' follows showRomaji everywhere, 'never' hides romaji lines
   * everywhere (content romaji in questions is unaffected).
   */
  romajiMode: RomajiMode;
  showReadingLine: boolean;
  /** Inline <ruby> furigana above glossed words in reading passages. */
  showFurigana: boolean;
  theme: ThemeMode;
  timezone: string;
  masteryThresholdPercent: number;
  schemaVersion: number;
}

export interface LessonProgress {
  lessonId: string;
  status: 'in_progress' | 'completed';
  firstOpenedAt: string;
  lastOpenedAt: string;
  contentCompletedAt: string | null;
  evaluationSubmittedAt: string | null;
  completedAt: string | null;
  bestEvaluationPercent: number | null;
  bestAttemptId: string | null;
}

export interface QuizAttempt {
  id: string;
  assessmentId: string;
  status: 'in_progress' | 'submitted' | 'expired' | 'abandoned';
  startedAt: string;
  expiresAt: string | null;
  submittedAt: string | null;
  scorableCount: number;
  correctCount: number | null;
  scorePercent: number | null;
  sectionScores: Record<string, number> | null;
}

export interface QuestionSnapshot {
  contentKey: string;
  questionType: QuestionType;
  prompt: string;
  options: unknown | null;
  context: unknown | null;
  passageId: string | null;
  assessmentSectionId: string | null;
  romajiIsContent: boolean;
  correctAnswer: unknown;
  acceptedAnswers: unknown[] | null;
  acceptedOrders: unknown[][] | null;
  explanation: string;
  contentHash: string;
}

export interface AttemptResponse {
  id: string;
  attemptId: string;
  questionId: string;
  position: number;
  presentedOptions: string[] | null;
  response: unknown | null;
  isCorrect: boolean | null;
  answeredAt: string | null;
  timeSpentMs: number | null;
  questionSnapshot: QuestionSnapshot;
}

export type ReviewTargetType = 'vocabulary' | 'kanji' | 'kana' | 'personal' | 'grammar';
export type ReviewRating = 'again' | 'hard' | 'good' | 'easy';

export interface ReviewCard {
  id: string;
  targetType: ReviewTargetType;
  targetId: string;
  state: 'new' | 'learning' | 'review';
  dueAt: string;
  lastReviewedAt: string | null;
  intervalDays: number;
  reviewCount: number;
  lapseCount: number;
  suspendedAt: string | null;
}

export interface ReviewLog {
  id: string;
  reviewCardId: string;
  rating: ReviewRating;
  reviewedAt: string;
  dueBefore: string;
  dueAfter: string;
  intervalDaysAfter: number;
  stateAfter: 'learning' | 'review';
  durationMs: number | null;
}

export interface PersonalVocabulary {
  id: string;
  word: string;
  reading: string | null;
  meaningId: string;
  notes: string | null;
  /** Kalimat contoh buatan pengguna sendiri (F10), tampil di kartu review. */
  ownSentence: string | null;
  vocabularyEntryId: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type XpEventType =
  | 'lesson_completed'
  | 'lesson_mastered'
  | 'evaluation_first'
  | 'attempt_submitted'
  | 'review_rated';

export interface XpEvent {
  id: string;
  eventType: XpEventType;
  xp: number;
  idempotencyKey: string;
  sourceType: string | null;
  sourceId: string | null;
  occurredAt: string;
  localDate: string;
}

export interface UserAchievement {
  id: string;
  achievementKey: string;
  unlockedAt: string;
}

export interface MistakeProgressEntry {
  wrongAttempts: number;
  correctedAttempts: number;
  lastAttemptAt: string;
  lastResult: 'wrong' | 'correct';
}

export type MistakeProgress = Record<string, MistakeProgressEntry>;

export interface WritingProgressEntry {
  level: number;
  attempts: number;
  passes: number;
  consecutiveFails: number;
  lastPracticedAt: string | null;
}

/**
 * Per-character writing progress (WS11). Keys are the character itself
 * (e.g. 'あ', '水') because the tracer works per character across kana and
 * kanji, and a single glyph is unique across both scripts.
 */
export type WritingProgress = Record<string, WritingProgressEntry>;

export interface ExportData {
  version: number;
  exportedAt: string;
  settings: UserSettings;
  progress: LessonProgress[];
  attempts: QuizAttempt[];
  responses: AttemptResponse[];
  reviewCards: ReviewCard[];
  reviewLogs: ReviewLog[];
  personalVocab: PersonalVocabulary[];
  xpEvents: XpEvent[];
  achievements: UserAchievement[];
  mistakeProgress?: MistakeProgress;
  writingProgress?: WritingProgress;
  appTheme?: 'default' | 'rpg' | 'travel';
  appThemeMode?: 'light' | 'dark';
  themeMode?: 'light' | 'dark';
}
