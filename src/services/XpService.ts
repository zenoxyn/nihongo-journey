import { XP_CONFIG } from '@/src/config/gamification';
import type { LocalStorageAdapter } from '@/src/persistence';
import type { XpEvent, XpEventType } from '@/src/types/user';
import { generateId } from './ids';
import { getLocalDateString } from './timezone';

export interface AwardXpInput {
  eventType: XpEventType;
  xp: number;
  idempotencyKey: string;
  sourceType: string | null;
  sourceId: string | null;
  occurredAt: string;
  timezone: string;
}

export class XpService {
  constructor(private readonly storage: LocalStorageAdapter) {}

  getEvents(): XpEvent[] {
    return this.storage.getXpEvents();
  }

  awardIfNew(input: AwardXpInput): XpEvent | null {
    const events = this.storage.getXpEvents();
    if (events.some((e) => e.idempotencyKey === input.idempotencyKey)) {
      return null;
    }
    const localDate = getLocalDateString(input.occurredAt, input.timezone);
    const created: XpEvent = {
      id: generateId('xp'),
      eventType: input.eventType,
      xp: input.xp,
      idempotencyKey: input.idempotencyKey,
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      occurredAt: input.occurredAt,
      localDate,
    };
    this.storage.saveXpEvents([...events, created]);
    return created;
  }

  awardReviewXp(reviewLogId: string, occurredAt: string, timezone: string): XpEvent | null {
    const localDate = getLocalDateString(occurredAt, timezone);
    const events = this.storage.getXpEvents();
    const idempotencyKey = `review:${reviewLogId}`;
    if (events.some((e) => e.idempotencyKey === idempotencyKey)) {
      return null;
    }
    const todayReviewXp = events
      .filter((e) => e.eventType === 'review_rated' && e.localDate === localDate)
      .reduce((sum, e) => sum + e.xp, 0);

    if (todayReviewXp >= XP_CONFIG.REVIEW_DAILY_CAP) {
      return null;
    }

    return this.awardIfNew({
      eventType: 'review_rated',
      xp: XP_CONFIG.REVIEW_RATED,
      idempotencyKey,
      sourceType: 'review_log',
      sourceId: reviewLogId,
      occurredAt,
      timezone,
    });
  }

  getTotalXp(): number {
    return this.storage.getXpEvents().reduce((sum, e) => sum + e.xp, 0);
  }

  getTodayXp(nowUtc: string, timezone: string): number {
    const today = getLocalDateString(nowUtc, timezone);
    return this.storage
      .getXpEvents()
      .filter((e) => e.localDate === today)
      .reduce((sum, e) => sum + e.xp, 0);
  }
}
