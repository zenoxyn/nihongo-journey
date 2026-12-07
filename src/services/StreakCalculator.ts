import type { LessonProgress, QuizAttempt, ReviewLog, XpEvent } from '@/src/types/user';
import { addLocalDaysToDateString, getLocalDateString } from './timezone';

export interface StreakSummary {
  currentStreak: number;
  longestStreak: number;
  activeToday: boolean;
  activeDates: string[];
}

export function calculateStreak(
  input: {
    xpEvents: XpEvent[];
    reviewLogs: ReviewLog[];
    progress: LessonProgress[];
    attempts: QuizAttempt[];
  },
  nowUtc: string,
  timezone: string
): StreakSummary {
  const activeSet = new Set<string>();

  for (const e of input.xpEvents) {
    activeSet.add(e.localDate);
  }
  for (const log of input.reviewLogs) {
    activeSet.add(getLocalDateString(log.reviewedAt, timezone));
  }
  for (const p of input.progress) {
    if (p.completedAt) activeSet.add(getLocalDateString(p.completedAt, timezone));
    if (p.contentCompletedAt) activeSet.add(getLocalDateString(p.contentCompletedAt, timezone));
  }
  for (const a of input.attempts) {
    if (a.submittedAt) activeSet.add(getLocalDateString(a.submittedAt, timezone));
  }

  const activeDates = [...activeSet].sort();
  if (activeDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, activeToday: false, activeDates: [] };
  }

  const todayLocal = getLocalDateString(nowUtc, timezone);
  const yesterdayLocal = addLocalDaysToDateString(todayLocal, -1);
  const activeToday = activeSet.has(todayLocal);

  let currentStreak = 0;
  let cursor = activeToday ? todayLocal : activeSet.has(yesterdayLocal) ? yesterdayLocal : null;
  while (cursor && activeSet.has(cursor)) {
    currentStreak++;
    cursor = addLocalDaysToDateString(cursor, -1);
  }

  let longestStreak = 0;
  let run = 0;
  let prevDate: string | null = null;
  for (const d of activeDates) {
    if (prevDate && addLocalDaysToDateString(prevDate, 1) === d) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDate = d;
  }

  return {
    currentStreak,
    longestStreak,
    activeToday,
    activeDates,
  };
}
