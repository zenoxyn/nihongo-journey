import type { LocalStorageAdapter } from '@/src/persistence';
import type { WritingProgress, WritingProgressEntry } from '@/src/types/user';

export type WritingSessionOutcome = 'clean-pass' | 'completed-with-skips' | 'failed';

export interface WritingProgressSummary {
  total: number;
  byLevel: Record<number, number>;
  mastered: number;
}

export const WRITING_MIN_LEVEL = 1;
export const WRITING_MAX_LEVEL = 4;

function parseTimestampMs(value: string | null | undefined): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Progressive writing practice progress (WS11), stored per character.
 *
 * Keys are the character itself (e.g. 'あ', '水'): the tracer works per
 * character across kana and kanji, and a single glyph is unique across both
 * scripts, so no separate kana/kanji namespace is needed.
 *
 * Levels 1..4: full trace guide -> start dots + stroke numbers -> stroke
 * numbers only -> blank. A character with no entry is level 1 when first
 * practiced.
 */
export class WritingProgressService {
  constructor(private readonly storage: LocalStorageAdapter) {}

  getProgress(): WritingProgress {
    return this.storage.getWritingProgress();
  }

  getEntry(char: string): WritingProgressEntry | undefined {
    return this.storage.getWritingProgress()[char];
  }

  getLevel(char: string): number {
    return this.storage.getWritingProgress()[char]?.level ?? WRITING_MIN_LEVEL;
  }

  recordSessionResult(
    char: string,
    outcome: WritingSessionOutcome,
    nowUtc: string,
  ): WritingProgressEntry {
    const progress = this.storage.getWritingProgress();
    const base: WritingProgressEntry = progress[char] ?? {
      level: WRITING_MIN_LEVEL,
      attempts: 0,
      passes: 0,
      consecutiveFails: 0,
      lastPracticedAt: null,
    };

    const entry: WritingProgressEntry = {
      level: base.level,
      attempts: base.attempts + 1,
      passes: base.passes,
      consecutiveFails: base.consecutiveFails,
      lastPracticedAt: nowUtc,
    };

    if (outcome === 'clean-pass') {
      entry.passes += 1;
      entry.consecutiveFails = 0;
      entry.level = Math.min(WRITING_MAX_LEVEL, base.level + 1);
    } else if (outcome === 'failed') {
      entry.consecutiveFails = base.consecutiveFails + 1;
      if (entry.consecutiveFails >= 2) {
        entry.level = Math.max(WRITING_MIN_LEVEL, base.level - 1);
        entry.consecutiveFails = 0;
      }
    } else {
      // completed-with-skips: counts as an attempt, no level change.
      entry.consecutiveFails = 0;
    }

    this.storage.saveWritingProgress({ ...progress, [char]: entry });
    return entry;
  }

  /** Back to guided tracing (level 1) — for when a character was forgotten. */
  resetLevel(char: string, nowUtc: string): WritingProgressEntry {
    return this.setLevel(char, WRITING_MIN_LEVEL, nowUtc);
  }

  /**
   * Manually choose a character's practice level (1..4) — e.g. jump straight
   * to blank writing (4) when the character is already memorized. Attempts
   * and pass history are preserved; only the level (and fail streak) change.
   */
  setLevel(char: string, level: number, nowUtc: string): WritingProgressEntry {
    const clamped = Math.min(
      WRITING_MAX_LEVEL,
      Math.max(WRITING_MIN_LEVEL, Math.trunc(level) || WRITING_MIN_LEVEL),
    );
    const progress = this.storage.getWritingProgress();
    const base: WritingProgressEntry = progress[char] ?? {
      level: WRITING_MIN_LEVEL,
      attempts: 0,
      passes: 0,
      consecutiveFails: 0,
      lastPracticedAt: null,
    };
    const entry: WritingProgressEntry = {
      ...base,
      level: clamped,
      consecutiveFails: 0,
      lastPracticedAt: nowUtc,
    };
    this.storage.saveWritingProgress({ ...progress, [char]: entry });
    return entry;
  }

  /**
   * Weakest characters first: lowest level, then least recently practiced
   * (never practiced — no entry / null timestamp — first within a level).
   */
  weakestChars(candidates: string[], limit: number): string[] {
    if (limit <= 0) return [];
    const progress = this.storage.getWritingProgress();
    const unique = [...new Set(candidates)];
    const decorated = unique.map((char, index) => {
      const entry = progress[char];
      return {
        char,
        index,
        level: entry?.level ?? WRITING_MIN_LEVEL,
        lastPracticedMs: parseTimestampMs(entry?.lastPracticedAt),
      };
    });
    decorated.sort((a, b) => {
      if (a.level !== b.level) return a.level - b.level;
      if (a.lastPracticedMs === null && b.lastPracticedMs === null) return a.index - b.index;
      if (a.lastPracticedMs === null) return -1;
      if (b.lastPracticedMs === null) return 1;
      if (a.lastPracticedMs !== b.lastPracticedMs) {
        return a.lastPracticedMs - b.lastPracticedMs;
      }
      return a.index - b.index;
    });
    return decorated.slice(0, limit).map((d) => d.char);
  }

  getSummaryForChars(chars: string[]): WritingProgressSummary {
    const unique = [...new Set(chars)];
    const byLevel: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    let mastered = 0;
    for (const char of unique) {
      const level = this.getLevel(char);
      byLevel[level] = (byLevel[level] ?? 0) + 1;
      if (level >= 3) mastered += 1;
    }
    return { total: unique.length, byLevel, mastered };
  }

  /** Alias kept for callers that use the shorter name. */
  getSummary(chars: string[]): WritingProgressSummary {
    return this.getSummaryForChars(chars);
  }
}
