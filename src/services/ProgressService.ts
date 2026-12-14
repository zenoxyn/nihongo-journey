import { XP_CONFIG } from '@/src/config/gamification';
import {
  contentModules,
  getAssessmentById,
  getLessonById,
  getLessonsByModule,
  getLessonsByUnit,
  getUnitsByModule,
  lessons,
} from '@/src/content/contentRegistry';
import type { LocalStorageAdapter } from '@/src/persistence';
import type { ContentModule, ContentUnit } from '@/src/types/content';
import type { LessonProgress } from '@/src/types/user';
import { AchievementService } from './AchievementService';
import {
  applyContentCompleted,
  applyEvaluationSubmitted,
  applyLessonOpened,
  isLessonMastered,
} from './MasteryEvaluator';
import { XpService } from './XpService';

export interface ModuleProgressSummary {
  module: ContentModule;
  totalLessons: number;
  completedLessons: number;
  masteredLessons: number;
  inProgressLessons: number;
  percentCompleted: number;
}

export interface UnitProgressSummary {
  unit: ContentUnit;
  totalLessons: number;
  completedLessons: number;
  masteredLessons: number;
}

export interface RecentActivityItem {
  id: string;
  kind: 'lesson' | 'assessment' | 'review';
  title: string;
  subtitle: string;
  timestamp: string;
  href: string;
}

export class ProgressService {
  private readonly xpService: XpService;
  private readonly achievementService: AchievementService;

  constructor(private readonly storage: LocalStorageAdapter) {
    this.xpService = new XpService(storage);
    this.achievementService = new AchievementService(storage);
  }

  getAllProgress(): LessonProgress[] {
    return this.storage.getProgress();
  }

  getLessonProgress(lessonId: string): LessonProgress | undefined {
    return this.storage.getProgress().find((p) => p.lessonId === lessonId);
  }

  openLesson(lessonId: string, nowUtc: string): LessonProgress {
    const list = this.storage.getProgress();
    const idx = list.findIndex((p) => p.lessonId === lessonId);
    const updated = applyLessonOpened(idx >= 0 ? list[idx] : undefined, lessonId, nowUtc);
    const next = idx >= 0 ? list.map((p, i) => (i === idx ? updated : p)) : [...list, updated];
    this.storage.saveProgress(next);
    return updated;
  }

  markContentCompleted(lessonId: string, nowUtc: string): {
    progress: LessonProgress;
    newlyCompleted: boolean;
    xpAwarded: number;
  } {
    const lesson = getLessonById(lessonId);
    if (!lesson) {
      throw new Error(`Lesson ${lessonId} tidak ditemukan`);
    }
    const list = this.storage.getProgress();
    const idx = list.findIndex((p) => p.lessonId === lessonId);
    const prev = idx >= 0 ? list[idx] : undefined;
    const wasCompleted = Boolean(prev?.completedAt);
    const updated = applyContentCompleted(prev, lesson, nowUtc);
    const next = idx >= 0 ? list.map((p, i) => (i === idx ? updated : p)) : [...list, updated];
    this.storage.saveProgress(next);

    const newlyCompleted = !wasCompleted && updated.completedAt !== null;
    let xpAwarded = 0;
    if (newlyCompleted) {
      const settings = this.storage.getSettings();
      const ev = this.xpService.awardIfNew({
        eventType: 'lesson_completed',
        xp: XP_CONFIG.LESSON_COMPLETED,
        idempotencyKey: `lesson_completed:${lessonId}`,
        sourceType: 'lesson',
        sourceId: lessonId,
        occurredAt: nowUtc,
        timezone: settings.timezone,
      });
      if (ev) xpAwarded += ev.xp;
      this.achievementService.evaluateAndUnlock(nowUtc);
    }

    return { progress: updated, newlyCompleted, xpAwarded };
  }

  /**
   * Record an evaluation result for a lesson (mirroring AttemptService's
   * lesson_evaluation finalization) and complete the lesson. Used by the
   * placement test, where there is no real attempt: the caller may pass a
   * synthetic attemptId or null (bestAttemptId then stays unchanged).
   * XP is the same idempotent `lesson_completed` award as
   * markContentCompleted — it is never double-awarded.
   */
  markEvaluated(
    lessonId: string,
    percent: number,
    nowUtc: string,
    attemptId: string | null = null
  ): {
    progress: LessonProgress;
    newlyCompleted: boolean;
    xpAwarded: number;
  } {
    const lesson = getLessonById(lessonId);
    if (!lesson) {
      throw new Error(`Lesson ${lessonId} tidak ditemukan`);
    }
    const list = this.storage.getProgress();
    const idx = list.findIndex((p) => p.lessonId === lessonId);
    const prev = idx >= 0 ? list[idx] : undefined;
    const wasCompleted = Boolean(prev?.completedAt);
    // Same evaluation fields as a real evaluation submit, then content
    // completion so `completedAt` is set via applyContentCompleted's rule
    // (hasEvaluation lessons complete once evaluationSubmittedAt is set).
    const afterEvaluation = applyEvaluationSubmitted(prev, lesson, attemptId, percent, nowUtc);
    const updated = applyContentCompleted(afterEvaluation, lesson, nowUtc);
    const next = idx >= 0 ? list.map((p, i) => (i === idx ? updated : p)) : [...list, updated];
    this.storage.saveProgress(next);

    const newlyCompleted = !wasCompleted && updated.completedAt !== null;
    let xpAwarded = 0;
    if (newlyCompleted) {
      const settings = this.storage.getSettings();
      const ev = this.xpService.awardIfNew({
        eventType: 'lesson_completed',
        xp: XP_CONFIG.LESSON_COMPLETED,
        idempotencyKey: `lesson_completed:${lessonId}`,
        sourceType: 'lesson',
        sourceId: lessonId,
        occurredAt: nowUtc,
        timezone: settings.timezone,
      });
      if (ev) xpAwarded += ev.xp;
      this.achievementService.evaluateAndUnlock(nowUtc);
    }

    return { progress: updated, newlyCompleted, xpAwarded };
  }

  getModuleSummaries(masteryThresholdPercent: number): ModuleProgressSummary[] {
    const progressMap = new Map(this.storage.getProgress().map((p) => [p.lessonId, p]));
    return contentModules.map((module) => {
      const modLessons = getLessonsByModule(module.contentKey);
      let completedLessons = 0;
      let masteredLessons = 0;
      let inProgressLessons = 0;
      for (const l of modLessons) {
        const p = progressMap.get(l.contentKey);
        if (!p) continue;
        if (p.completedAt !== null) {
          completedLessons++;
          if (isLessonMastered(p, masteryThresholdPercent)) masteredLessons++;
        } else {
          inProgressLessons++;
        }
      }
      const totalLessons = modLessons.length;
      const percentCompleted =
        totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
      return {
        module,
        totalLessons,
        completedLessons,
        masteredLessons,
        inProgressLessons,
        percentCompleted,
      };
    });
  }

  getUnitSummaries(moduleId: string, masteryThresholdPercent: number): UnitProgressSummary[] {
    const progressMap = new Map(this.storage.getProgress().map((p) => [p.lessonId, p]));
    return getUnitsByModule(moduleId).map((unit) => {
      const unitLessons = getLessonsByUnit(unit.contentKey);
      let completedLessons = 0;
      let masteredLessons = 0;
      for (const l of unitLessons) {
        const p = progressMap.get(l.contentKey);
        if (p?.completedAt) {
          completedLessons++;
          if (isLessonMastered(p, masteryThresholdPercent)) masteredLessons++;
        }
      }
      return {
        unit,
        totalLessons: unitLessons.length,
        completedLessons,
        masteredLessons,
      };
    });
  }

  getGlobalSummary(masteryThresholdPercent: number) {
    const list = this.storage.getProgress();
    const completed = list.filter((p) => p.completedAt !== null).length;
    const mastered = list.filter((p) => isLessonMastered(p, masteryThresholdPercent)).length;
    const inProgress = list.filter((p) => p.completedAt === null).length;
    return {
      totalLessons: lessons.length,
      completedLessons: completed,
      masteredLessons: mastered,
      inProgressLessons: inProgress,
      percentCompleted: lessons.length > 0 ? Math.round((completed / lessons.length) * 100) : 0,
    };
  }

  getRecentActivity(limit = 10): RecentActivityItem[] {
    const items: RecentActivityItem[] = [];
    for (const p of this.storage.getProgress()) {
      const les = getLessonById(p.lessonId);
      if (!les) continue;
      items.push({
        id: `prog:${p.lessonId}`,
        kind: 'lesson',
        title: les.title,
        subtitle: p.completedAt ? 'Lesson selesai' : 'Sedang dipelajari',
        timestamp: p.completedAt ?? p.lastOpenedAt,
        href: `/lessons/${les.contentKey}`,
      });
    }
    for (const a of this.storage.getAttempts()) {
      if (a.status !== 'submitted' && a.status !== 'expired') continue;
      const assess = getAssessmentById(a.assessmentId);
      if (!assess) continue;
      items.push({
        id: `att:${a.id}`,
        kind: 'assessment',
        title: assess.title,
        subtitle: `Skor ${Math.round(a.scorePercent ?? 0)}% (${a.correctCount ?? 0}/${a.scorableCount})`,
        timestamp: a.submittedAt ?? a.startedAt,
        href: `/attempts/${a.id}`,
      });
    }
    return items
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, limit);
  }
}
