import { lessons as allLessons } from '@/src/content/contentRegistry';
import type { Lesson } from '@/src/types/content';
import type { LessonProgress } from '@/src/types/user';

export function checkPrerequisites(
  lesson: Lesson,
  progressMap: Map<string, LessonProgress>
): { met: boolean; missingIds: string[] } {
  const missingIds = lesson.prerequisites.filter((preId) => {
    const p = progressMap.get(preId);
    return !p || p.completedAt === null;
  });
  return { met: missingIds.length === 0, missingIds };
}

export function getRecommendedLessons(
  progressList: LessonProgress[],
  limit = 3,
  lessons: Lesson[] = allLessons
): Lesson[] {
  const progressMap = new Map(progressList.map((p) => [p.lessonId, p]));
  const incomplete = lessons
    .filter((l) => {
      const p = progressMap.get(l.contentKey);
      return !p || p.completedAt === null;
    })
    .sort((a, b) => a.pathPosition - b.pathPosition);

  if (incomplete.length === 0) return [];

  const ready = incomplete.filter((l) => checkPrerequisites(l, progressMap).met);
  if (ready.length >= limit) return ready.slice(0, limit);

  const readySet = new Set(ready.map((l) => l.contentKey));
  const remaining = incomplete.filter((l) => !readySet.has(l.contentKey));
  return [...ready, ...remaining].slice(0, limit);
}
