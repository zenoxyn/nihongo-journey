import { getDefaultStorageBackend, type StorageBackend } from '@/src/persistence/StorageBackend';
import type { AssessmentSection, Lesson } from '@/src/types/content';
import type { AttemptResponse } from '@/src/types/user';

export function shuffleItems<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickRandomIndex(
  length: number,
  excludeIndex?: number,
  rng: () => number = Math.random
): number {
  if (length <= 1) return 0;
  const candidate = Math.floor(rng() * length);
  if (excludeIndex !== undefined && candidate === excludeIndex) {
    return (candidate + 1) % length;
  }
  return candidate;
}

export function getNextLessonInPath(
  currentLessonId: string,
  allLessons: readonly Lesson[]
): Lesson | null {
  const ordered = [...allLessons].sort((a, b) => a.pathPosition - b.pathPosition);
  const idx = ordered.findIndex((l) => l.contentKey === currentLessonId);
  if (idx === -1 || idx + 1 >= ordered.length) return null;
  return ordered[idx + 1];
}

export interface OrderedExamQuestion {
  item: AttemptResponse;
  displayNumber: number;
  section?: AssessmentSection;
}

export function orderResponsesForExam(
  responses: readonly AttemptResponse[],
  sections: readonly AssessmentSection[]
): OrderedExamQuestion[] {
  if (!sections || sections.length === 0) {
    return [...responses]
      .sort((a, b) => a.position - b.position)
      .map((item, idx) => ({
        item,
        displayNumber: idx + 1,
      }));
  }

  const orderedSections = [...sections].sort((a, b) => a.position - b.position);
  const seen = new Set<string>();
  const result: OrderedExamQuestion[] = [];

  for (const sec of orderedSections) {
    const secSet = new Set(sec.questionIds ?? []);
    const matched = responses
      .filter(
        (r) =>
          !seen.has(r.id) &&
          (r.questionSnapshot.assessmentSectionId === sec.contentKey || secSet.has(r.questionId))
      )
      .sort((a, b) => a.position - b.position);

    for (const item of matched) {
      seen.add(item.id);
      result.push({
        item,
        displayNumber: result.length + 1,
        section: sec,
      });
    }
  }

  // Append any remaining responses not matched to a section
  for (const item of [...responses].sort((a, b) => a.position - b.position)) {
    if (!seen.has(item.id)) {
      result.push({
        item,
        displayNumber: result.length + 1,
      });
    }
  }

  return result;
}

export function getExamFlagStorageKey(attemptId: string): string {
  return `nihongo:exam-flags:${attemptId}`;
}

export function readFlaggedQuestions(
  attemptId: string,
  backend: StorageBackend = getDefaultStorageBackend()
): string[] {
  if (!attemptId) return [];
  try {
    const raw = backend.getItem(getExamFlagStorageKey(attemptId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

export function saveFlaggedQuestions(
  attemptId: string,
  questionIds: readonly string[],
  backend: StorageBackend = getDefaultStorageBackend()
): string[] {
  const unique = Array.from(new Set(questionIds.filter((id) => typeof id === 'string')));
  if (!attemptId) return unique;
  try {
    backend.setItem(getExamFlagStorageKey(attemptId), JSON.stringify(unique));
  } catch {
    // Ignore storage quota errors
  }
  return unique;
}

export function toggleFlaggedQuestion(
  current: readonly string[],
  questionId: string
): string[] {
  if (current.includes(questionId)) {
    return current.filter((id) => id !== questionId);
  }
  return [...current, questionId];
}

export function getActiveIndexStorageKey(attemptId: string): string {
  return `nihongo:activeIndex:${attemptId}`;
}

/**
 * Read the persisted active question index for an attempt.
 * Returns 0 for a missing/corrupt/non-integer value, clamped to
 * `[0, questionCount - 1]` when `questionCount` is provided.
 */
export function readActiveIndex(
  attemptId: string,
  backend: StorageBackend = getDefaultStorageBackend(),
  questionCount?: number
): number {
  if (!attemptId) return 0;
  let parsed = 0;
  try {
    const raw = backend.getItem(getActiveIndexStorageKey(attemptId));
    if (!raw) return 0;
    const value = JSON.parse(raw);
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) return 0;
    parsed = value;
  } catch {
    return 0;
  }
  if (questionCount !== undefined && questionCount > 0) {
    return Math.min(parsed, questionCount - 1);
  }
  return parsed;
}

export function saveActiveIndex(
  attemptId: string,
  index: number,
  backend: StorageBackend = getDefaultStorageBackend()
): void {
  if (!attemptId || !Number.isInteger(index) || index < 0) return;
  try {
    backend.setItem(getActiveIndexStorageKey(attemptId), JSON.stringify(index));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearActiveIndex(
  attemptId: string,
  backend: StorageBackend = getDefaultStorageBackend()
): void {
  if (!attemptId) return;
  try {
    backend.removeItem(getActiveIndexStorageKey(attemptId));
  } catch {
    // Ignore storage errors
  }
}

export function resolveAttemptBackHref(params: {
  from?: unknown;
  assessment: {
    contentKey: string;
    assessmentType: string;
    lessonId?: string | null;
    moduleId?: string | null;
  };
}): string {
  const { from, assessment } = params;
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//')) {
    return from;
  }
  if (assessment.lessonId) return `/lessons/${assessment.lessonId}`;
  if (assessment.assessmentType === 'simulation') return `/simulator/${assessment.contentKey}`;
  if (assessment.assessmentType === 'module_exam' && assessment.moduleId) {
    return `/modules/${assessment.moduleId}`;
  }
  return '/practice';
}
