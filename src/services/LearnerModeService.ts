export interface LearnerActivitySignals {
  progressCount: number; // progressList.length
  totalXp: number; // services.xp.getTotalXp()
  attemptCount: number; // storage.getAttempts().length
  reviewDueCount: number; // dueCounts.dueNow
}

export function isBrandNewLearner(signals: LearnerActivitySignals): boolean {
  return (
    signals.progressCount === 0 &&
    signals.totalXp === 0 &&
    signals.attemptCount === 0 &&
    signals.reviewDueCount === 0
  );
}
