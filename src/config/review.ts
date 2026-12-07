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
