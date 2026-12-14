import { computeNextIntervalDays, REVIEW_CONFIG } from '@/src/config/review';
import { getLessonById } from '@/src/content/contentRegistry';
import type { LocalStorageAdapter } from '@/src/persistence';
import type { ReviewCard, ReviewLog, ReviewRating, ReviewTargetType } from '@/src/types/user';
import { AchievementService } from './AchievementService';
import { generateId } from './ids';
import { addDaysUtc, addMinutesUtc, getEndOfLocalDayUtc } from './timezone';
import { XpService } from './XpService';

export interface DueCounts {
  dueNow: number;
  dueToday: number;
  next7Days: number;
  totalActive: number;
}

export class ReviewScheduler {
  private readonly xpService: XpService;
  private readonly achievementService: AchievementService;

  constructor(private readonly storage: LocalStorageAdapter) {
    this.xpService = new XpService(storage);
    this.achievementService = new AchievementService(storage);
  }

  getAllCards(): ReviewCard[] {
    return this.storage.getReviewCards();
  }

  getActiveCards(): ReviewCard[] {
    return this.storage.getReviewCards().filter((c) => c.suspendedAt === null);
  }

  findCardByTarget(targetType: ReviewTargetType, targetId: string): ReviewCard | undefined {
    return this.storage
      .getReviewCards()
      .find((c) => c.targetType === targetType && c.targetId === targetId && c.suspendedAt === null);
  }

  enrollCard(
    targetType: ReviewTargetType,
    targetId: string,
    nowUtc: string,
    reactivateIfSuspended = true
  ): { card: ReviewCard; created: boolean } {
    const cards = this.storage.getReviewCards();
    const active = cards.find(
      (c) => c.targetType === targetType && c.targetId === targetId && c.suspendedAt === null
    );
    if (active) {
      return { card: active, created: false };
    }

    const suspendedIdx = cards.findIndex(
      (c) => c.targetType === targetType && c.targetId === targetId && c.suspendedAt !== null
    );
    if (suspendedIdx >= 0 && reactivateIfSuspended) {
      const reactivated: ReviewCard = {
        ...cards[suspendedIdx],
        suspendedAt: null,
        dueAt: nowUtc,
      };
      this.storage.saveReviewCards(cards.map((c, i) => (i === suspendedIdx ? reactivated : c)));
      return { card: reactivated, created: true };
    }

    const newCard: ReviewCard = {
      id: generateId('rc'),
      targetType,
      targetId,
      state: 'new',
      dueAt: nowUtc,
      lastReviewedAt: null,
      intervalDays: 0,
      reviewCount: 0,
      lapseCount: 0,
      suspendedAt: null,
    };
    this.storage.saveReviewCards([...cards, newCard]);
    return { card: newCard, created: true };
  }

  enrollFromLesson(lessonId: string, nowUtc: string): number {
    const lesson = getLessonById(lessonId);
    if (!lesson) return 0;
    let enrolledCount = 0;
    for (const link of lesson.contentLinks) {
      const existingAny = this.storage
        .getReviewCards()
        .some((c) => c.targetType === link.targetType && c.targetId === link.targetId);
      if (!existingAny) {
        const res = this.enrollCard(link.targetType, link.targetId, nowUtc, false);
        if (res.created) enrolledCount++;
      }
    }
    return enrolledCount;
  }

  suspendByTarget(targetType: ReviewTargetType, targetId: string, nowUtc: string): void {
    const cards = this.storage.getReviewCards();
    let changed = false;
    const next = cards.map((c) => {
      if (c.targetType === targetType && c.targetId === targetId && c.suspendedAt === null) {
        changed = true;
        return { ...c, suspendedAt: nowUtc };
      }
      return c;
    });
    if (changed) {
      this.storage.saveReviewCards(next);
    }
  }

  getDueQueue(nowUtc: string, batchSize = REVIEW_CONFIG.batchSize): ReviewCard[] {
    return this.storage
      .getReviewCards()
      .filter((c) => c.suspendedAt === null && c.dueAt <= nowUtc)
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
      .slice(0, batchSize);
  }

  getDueCounts(nowUtc: string, timezone: string): DueCounts {
    const active = this.getActiveCards();
    const endOfTodayUtc = getEndOfLocalDayUtc(nowUtc, timezone);
    const next7EndUtc = addDaysUtc(endOfTodayUtc, 7);

    let dueNow = 0;
    let dueToday = 0;
    let next7Days = 0;

    for (const c of active) {
      if (c.dueAt <= nowUtc) dueNow++;
      if (c.dueAt <= endOfTodayUtc) dueToday++;
      if (c.dueAt > endOfTodayUtc && c.dueAt <= next7EndUtc) next7Days++;
    }

    return {
      dueNow,
      dueToday,
      next7Days,
      totalActive: active.length,
    };
  }

  rateCard(
    cardId: string,
    rating: ReviewRating,
    durationMs: number | null,
    nowUtc: string
  ): { card: ReviewCard; log: ReviewLog; xpAwarded: number } {
    const cards = this.storage.getReviewCards();
    const idx = cards.findIndex((c) => c.id === cardId);
    if (idx === -1) {
      throw new Error(`Kartu review ${cardId} tidak ditemukan`);
    }
    const card = cards[idx];
    const rule = REVIEW_CONFIG.ratings[rating];
    // Adaptive growth (see computeNextIntervalDays): repeat successful
    // ratings stretch the interval instead of resetting to a flat base,
    // while 'again' drops back to the learning step.
    const nextIntervalDays = computeNextIntervalDays(card, rating);
    const dueAfter =
      'delayMinutes' in rule && rule.delayMinutes
        ? addMinutesUtc(nowUtc, rule.delayMinutes)
        : addDaysUtc(nowUtc, nextIntervalDays);

    const updatedCard: ReviewCard = {
      ...card,
      state: rule.stateAfter,
      dueAt: dueAfter,
      lastReviewedAt: nowUtc,
      intervalDays: nextIntervalDays,
      reviewCount: card.reviewCount + 1,
      lapseCount: rating === 'again' ? card.lapseCount + 1 : card.lapseCount,
    };

    const log: ReviewLog = {
      id: generateId('rlog'),
      reviewCardId: card.id,
      rating,
      reviewedAt: nowUtc,
      dueBefore: card.dueAt,
      dueAfter,
      intervalDaysAfter: nextIntervalDays,
      stateAfter: rule.stateAfter,
      durationMs,
    };

    this.storage.saveReviewCards(cards.map((c, i) => (i === idx ? updatedCard : c)));
    this.storage.saveReviewLogs([...this.storage.getReviewLogs(), log]);

    const settings = this.storage.getSettings();
    const xpEvent = this.xpService.awardReviewXp(log.id, nowUtc, settings.timezone);
    this.achievementService.evaluateAndUnlock(nowUtc);

    return {
      card: updatedCard,
      log,
      xpAwarded: xpEvent?.xp ?? 0,
    };
  }
}
