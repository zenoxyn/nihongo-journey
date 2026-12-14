import { z } from 'zod';
import { QuestionTypeSchema } from './content';

export function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const ThemeModeSchema = z.enum(['light', 'dark', 'system']);

export const UserSettingsSchema = z.object({
  showRomaji: z.boolean(),
  // Default 'auto' so settings/backups predating this field still parse.
  romajiMode: z.enum(['auto', 'always', 'never']).default('auto'),
  showReadingLine: z.boolean(),
  // Default true so settings/backups predating this field still parse.
  showFurigana: z.boolean().default(true),
  theme: ThemeModeSchema.default('light'),
  timezone: z.string().refine(isValidTimezone, {
    message: 'Zona waktu IANA tidak valid',
  }),
  masteryThresholdPercent: z
    .number()
    .int()
    .min(1, 'Ambang batas minimal 1%')
    .max(100, 'Ambang batas maksimal 100%'),
  schemaVersion: z.number().int().positive(),
});

export const LessonProgressSchema = z.object({
  lessonId: z.string().min(1),
  status: z.enum(['in_progress', 'completed']),
  firstOpenedAt: z.string().min(1),
  lastOpenedAt: z.string().min(1),
  contentCompletedAt: z.string().nullable(),
  evaluationSubmittedAt: z.string().nullable(),
  completedAt: z.string().nullable(),
  bestEvaluationPercent: z.number().nullable(),
  bestAttemptId: z.string().nullable(),
});

export const QuizAttemptSchema = z.object({
  id: z.string().min(1),
  assessmentId: z.string().min(1),
  status: z.enum(['in_progress', 'submitted', 'expired', 'abandoned']),
  startedAt: z.string().min(1),
  expiresAt: z.string().nullable(),
  submittedAt: z.string().nullable(),
  scorableCount: z.number().int().nonnegative(),
  correctCount: z.number().int().nonnegative().nullable(),
  scorePercent: z.number().nullable(),
  sectionScores: z.record(z.string(), z.number()).nullable(),
});

export const QuestionSnapshotSchema = z.object({
  contentKey: z.string().min(1),
  questionType: QuestionTypeSchema,
  prompt: z.string().min(1),
  options: z.unknown().nullable(),
  context: z.unknown().nullable(),
  passageId: z.string().nullable(),
  assessmentSectionId: z.string().nullable(),
  romajiIsContent: z.boolean(),
  correctAnswer: z.unknown(),
  acceptedAnswers: z.array(z.unknown()).nullable(),
  acceptedOrders: z.array(z.array(z.unknown())).nullable(),
  explanation: z.string().min(1),
  contentHash: z.string().min(1),
});

export const AttemptResponseSchema = z.object({
  id: z.string().min(1),
  attemptId: z.string().min(1),
  questionId: z.string().min(1),
  position: z.number().int().nonnegative(),
  presentedOptions: z.array(z.string()).nullable(),
  response: z.unknown().nullable(),
  isCorrect: z.boolean().nullable(),
  answeredAt: z.string().nullable(),
  timeSpentMs: z.number().int().nonnegative().nullable(),
  questionSnapshot: QuestionSnapshotSchema,
});

export const ReviewCardSchema = z.object({
  id: z.string().min(1),
  targetType: z.enum(['vocabulary', 'kanji', 'kana', 'personal', 'grammar']),
  targetId: z.string().min(1),
  state: z.enum(['new', 'learning', 'review']),
  dueAt: z.string().min(1),
  lastReviewedAt: z.string().nullable(),
  intervalDays: z.number().int().nonnegative(),
  reviewCount: z.number().int().nonnegative(),
  lapseCount: z.number().int().nonnegative(),
  suspendedAt: z.string().nullable(),
});

export const ReviewLogSchema = z.object({
  id: z.string().min(1),
  reviewCardId: z.string().min(1),
  rating: z.enum(['again', 'hard', 'good', 'easy']),
  reviewedAt: z.string().min(1),
  dueBefore: z.string().min(1),
  dueAfter: z.string().min(1),
  intervalDaysAfter: z.number().int().nonnegative(),
  stateAfter: z.enum(['learning', 'review']),
  durationMs: z.number().int().nonnegative().nullable(),
});

export const PersonalVocabularySchema = z.object({
  id: z.string().min(1),
  word: z.string().min(1, 'Kata wajib diisi'),
  reading: z.string().nullable(),
  meaningId: z.string().min(1, 'Arti bahasa Indonesia wajib diisi'),
  notes: z.string().nullable(),
  // User-written example sentence ("Kalimatku", F10). Default null so
  // entries/backups predating this field still parse.
  ownSentence: z.string().nullable().default(null),
  vocabularyEntryId: z.string().nullable(),
  deletedAt: z.string().nullable(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

export const XpEventSchema = z.object({
  id: z.string().min(1),
  eventType: z.enum([
    'lesson_completed',
    'lesson_mastered',
    'evaluation_first',
    'attempt_submitted',
    'review_rated',
  ]),
  xp: z.number().int().nonnegative(),
  idempotencyKey: z.string().min(1),
  sourceType: z.string().nullable(),
  sourceId: z.string().nullable(),
  occurredAt: z.string().min(1),
  localDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export const UserAchievementSchema = z.object({
  id: z.string().min(1),
  achievementKey: z.string().min(1),
  unlockedAt: z.string().min(1),
});

export const MistakeProgressEntrySchema = z.object({
  wrongAttempts: z.number().int().nonnegative(),
  correctedAttempts: z.number().int().nonnegative(),
  lastAttemptAt: z.string().min(1),
  lastResult: z.enum(['wrong', 'correct']),
});

export const MistakeProgressSchema = z.record(z.string(), MistakeProgressEntrySchema);

export const WritingProgressEntrySchema = z.object({
  level: z.number().int().min(1).max(4),
  attempts: z.number().int().nonnegative(),
  passes: z.number().int().nonnegative(),
  consecutiveFails: z.number().int().nonnegative(),
  lastPracticedAt: z.string().min(1).nullable(),
});

export const WritingProgressSchema = z.record(z.string(), WritingProgressEntrySchema);

export const ExportDataSchema = z.object({
  version: z.number().int().positive(),
  exportedAt: z.string().min(1),
  settings: UserSettingsSchema,
  progress: z.array(LessonProgressSchema),
  attempts: z.array(QuizAttemptSchema),
  responses: z.array(AttemptResponseSchema),
  reviewCards: z.array(ReviewCardSchema),
  reviewLogs: z.array(ReviewLogSchema),
  personalVocab: z.array(PersonalVocabularySchema),
  xpEvents: z.array(XpEventSchema),
  achievements: z.array(UserAchievementSchema),
  mistakeProgress: MistakeProgressSchema.optional().default({}),
  writingProgress: WritingProgressSchema.optional().default({}),
  appTheme: z.enum(['default', 'rpg', 'travel']).optional(),
  appThemeMode: z.enum(['light', 'dark']).optional(),
  themeMode: z.enum(['light', 'dark']).optional(),
});
