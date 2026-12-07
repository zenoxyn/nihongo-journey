import { ACHIEVEMENT_DEFINITIONS, HIRAGANA_LESSON_IDS } from '@/src/config/gamification';
import { getAssessmentById } from '@/src/content/contentRegistry';
import type { LocalStorageAdapter } from '@/src/persistence';
import type { UserAchievement } from '@/src/types/user';
import { generateId } from './ids';
import { isLessonMastered } from './MasteryEvaluator';
import { calculateStreak } from './StreakCalculator';

export class AchievementService {
  constructor(private readonly storage: LocalStorageAdapter) {}

  getUnlocked(): UserAchievement[] {
    return this.storage.getAchievements();
  }

  evaluateAndUnlock(nowUtc: string): UserAchievement[] {
    const settings = this.storage.getSettings();
    const progress = this.storage.getProgress();
    const attempts = this.storage.getAttempts();
    const reviewLogs = this.storage.getReviewLogs();
    const xpEvents = this.storage.getXpEvents();
    const existing = this.storage.getAchievements();
    const existingKeys = new Set(existing.map((a) => a.achievementKey));

    const completedLessonIds = new Set(
      progress.filter((p) => p.completedAt !== null).map((p) => p.lessonId)
    );

    const hasMastered = progress.some((p) =>
      isLessonMastered(p, settings.masteryThresholdPercent)
    );

    const streak = calculateStreak(
      { xpEvents, reviewLogs, progress, attempts },
      nowUtc,
      settings.timezone
    );

    const hiraganaDone = HIRAGANA_LESSON_IDS.every((id) => completedLessonIds.has(id));

    const hasSimulation = attempts.some((a) => {
      if (a.status !== 'submitted' && a.status !== 'expired') return false;
      const assess = getAssessmentById(a.assessmentId);
      return assess?.assessmentType === 'simulation';
    });

    const checks: Record<string, boolean> = {
      first_lesson: completedLessonIds.size >= 1,
      first_mastery: hasMastered,
      streak_7: streak.currentStreak >= 7 || streak.longestStreak >= 7,
      hiragana_complete: hiraganaDone,
      reviews_100: reviewLogs.length >= 100,
      first_simulation: hasSimulation,
    };

    const newlyUnlocked: UserAchievement[] = [];
    for (const def of ACHIEVEMENT_DEFINITIONS) {
      if (!existingKeys.has(def.key) && checks[def.key]) {
        newlyUnlocked.push({
          id: generateId('ach'),
          achievementKey: def.key,
          unlockedAt: nowUtc,
        });
      }
    }

    if (newlyUnlocked.length > 0) {
      this.storage.saveAchievements([...existing, ...newlyUnlocked]);
    }
    return newlyUnlocked;
  }
}
