import type { Lesson } from '@/src/types/content';
import type { LessonProgress } from '@/src/types/user';

export type LessonDisplayState = 'not_started' | 'in_progress' | 'completed' | 'mastered';

export function isLessonMastered(
  progress: LessonProgress | undefined,
  masteryThresholdPercent: number
): boolean {
  if (!progress || progress.completedAt === null) return false;
  if (progress.bestEvaluationPercent === null) return false;
  return progress.bestEvaluationPercent >= masteryThresholdPercent;
}

export function getLessonDisplayState(
  progress: LessonProgress | undefined,
  masteryThresholdPercent: number
): LessonDisplayState {
  if (!progress) return 'not_started';
  if (isLessonMastered(progress, masteryThresholdPercent)) return 'mastered';
  if (progress.completedAt !== null) return 'completed';
  return 'in_progress';
}

export function applyLessonOpened(
  existing: LessonProgress | undefined,
  lessonId: string,
  nowUtc: string
): LessonProgress {
  if (!existing) {
    return {
      lessonId,
      status: 'in_progress',
      firstOpenedAt: nowUtc,
      lastOpenedAt: nowUtc,
      contentCompletedAt: null,
      evaluationSubmittedAt: null,
      completedAt: null,
      bestEvaluationPercent: null,
      bestAttemptId: null,
    };
  }
  return {
    ...existing,
    lastOpenedAt: nowUtc,
  };
}

export function applyContentCompleted(
  existing: LessonProgress | undefined,
  lesson: Lesson,
  nowUtc: string
): LessonProgress {
  const base = applyLessonOpened(existing, lesson.contentKey, nowUtc);
  const contentCompletedAt = base.contentCompletedAt ?? nowUtc;
  const shouldComplete = !lesson.hasEvaluation || base.evaluationSubmittedAt !== null;
  const completedAt = shouldComplete ? (base.completedAt ?? nowUtc) : base.completedAt;
  return {
    ...base,
    contentCompletedAt,
    completedAt,
    status: completedAt !== null ? 'completed' : 'in_progress',
  };
}

export function applyEvaluationSubmitted(
  existing: LessonProgress | undefined,
  lesson: Lesson,
  attemptId: string | null,
  scorePercent: number,
  nowUtc: string
): LessonProgress {
  const base = applyLessonOpened(existing, lesson.contentKey, nowUtc);
  const evaluationSubmittedAt = base.evaluationSubmittedAt ?? nowUtc;
  const prevBest = base.bestEvaluationPercent;
  const isNewBest = prevBest === null || scorePercent > prevBest;
  const bestEvaluationPercent = isNewBest ? scorePercent : prevBest;
  const bestAttemptId = isNewBest && attemptId !== null ? attemptId : base.bestAttemptId;

  const shouldComplete = !lesson.hasEvaluation || base.contentCompletedAt !== null;
  const completedAt = shouldComplete ? (base.completedAt ?? nowUtc) : base.completedAt;

  return {
    ...base,
    evaluationSubmittedAt,
    bestEvaluationPercent,
    bestAttemptId,
    completedAt,
    status: completedAt !== null ? 'completed' : 'in_progress',
  };
}
