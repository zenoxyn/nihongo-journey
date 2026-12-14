import type { ReviewRating } from '@/src/types/user';

export interface RatingScheduleRule {
  stateAfter: 'learning' | 'review';
  intervalDays: number;
  delayMinutes?: number;
  label: string;
  intervalHint: string;
}

export const REVIEW_CONFIG = {
  batchSize: 20,
  ratings: {
    again: {
      stateAfter: 'learning',
      intervalDays: 0,
      delayMinutes: 10,
      label: 'Lagi',
      intervalHint: '10 menit',
    },
    hard: {
      stateAfter: 'review',
      intervalDays: 1,
      label: 'Sulit',
      intervalHint: '1 hari',
    },
    good: {
      stateAfter: 'review',
      intervalDays: 3,
      label: 'Baik',
      intervalHint: '3 hari',
    },
    easy: {
      stateAfter: 'review',
      intervalDays: 7,
      label: 'Mudah',
      intervalHint: '7 hari',
    },
  } satisfies Record<ReviewRating, RatingScheduleRule>,
} as const;

/**
 * Adaptive (SM-2-lite) interval growth, derived solely from fields the
 * ReviewCard schema already stores (`intervalDays`, `lapseCount`) so no
 * storage migration or backup-format change is needed: old cards and old
 * backups keep working, and their next rating simply starts growing from
 * whatever interval they already have.
 *
 * First review of a card keeps the historic bases (Hard 1d, Good 3d,
 * Easy 7d) so the early learning curve is unchanged. Once a card's
 * interval passes its base, a successful rating multiplies it: Good by
 * an ease factor that shrinks with lapses, Easy by ease × 1.3, Hard by
 * 1.2. Intervals are capped at {@link MAX_INTERVAL_DAYS}.
 */
export const MAX_INTERVAL_DAYS = 365;

export interface ReviewCardScheduleInput {
  intervalDays: number;
  lapseCount: number;
}

/** Ease multiplier for a Good rating: 2.2 for a never-lapsed card, −0.1 per lapse, floored at 1.3. */
export function easeFactorForLapses(lapseCount: number): number {
  return Math.max(1.3, 2.2 - 0.1 * Math.max(0, lapseCount));
}

function growInterval(previousDays: number, multiplier: number): number {
  const grown = Math.round(previousDays * multiplier);
  return Math.min(MAX_INTERVAL_DAYS, Math.max(previousDays + 1, grown));
}

/**
 * Next interval (in days) when `card` is rated `rating` now.
 * `again` always returns 0 (the card re-enters the learning step and is
 * rescheduled by minutes, see REVIEW_CONFIG.ratings.again.delayMinutes).
 */
export function computeNextIntervalDays(
  card: ReviewCardScheduleInput,
  rating: ReviewRating,
): number {
  const previous = Math.max(0, Math.floor(card.intervalDays) || 0);
  switch (rating) {
    case 'again':
      return 0;
    case 'hard':
      return previous <= 1 ? 1 : growInterval(previous, 1.2);
    case 'good':
      return previous < 3 ? 3 : growInterval(previous, easeFactorForLapses(card.lapseCount));
    case 'easy':
      return previous < 7
        ? 7
        : growInterval(previous, easeFactorForLapses(card.lapseCount) * 1.3);
    default:
      return 0;
  }
}

/** Human-readable due hint for a rating button, computed for this specific card. */
export function formatIntervalHint(
  card: ReviewCardScheduleInput,
  rating: ReviewRating,
): string {
  if (rating === 'again') return REVIEW_CONFIG.ratings.again.intervalHint;
  const days = computeNextIntervalDays(card, rating);
  return days === 1 ? '1 hari' : `${days} hari`;
}
