import type { LocalStorageAdapter } from '@/src/persistence';
import type {
  AttemptResponse,
  MistakeProgressEntry,
  QuestionSnapshot,
} from '@/src/types/user';

export interface MistakeNotebookItem {
  questionId: string;
  snapshot: QuestionSnapshot;
  wrongCount: number;
  lastWrongAt: string | null;
  lastWrongResponse: AttemptResponse;
}

export type MistakeItem = MistakeNotebookItem;

function parseTimestampMs(value: string | null | undefined): number | null {
  if (typeof value !== 'string' || value.trim() === '') return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Chronological comparison for answeredAt values: null/invalid timestamps
 * sort last (treated as the newest position in an ascending sort).
 */
function compareAnsweredAt(
  a: string | null | undefined,
  b: string | null | undefined
): number {
  const aMs = parseTimestampMs(a);
  const bMs = parseTimestampMs(b);
  if (aMs === null && bMs === null) return 0;
  if (aMs === null) return 1;
  if (bMs === null) return -1;
  return aMs - bMs;
}

function isSnapshotScorable(snapshot: QuestionSnapshot): boolean {
  // QuestionSnapshot does not carry the Question.isScorable flag; DATA-010
  // defines scorability as "not a flashcard".
  return snapshot.questionType !== 'flashcard';
}

export class MistakeNotebookService {
  constructor(private readonly storage: LocalStorageAdapter) {}

  listMistakes(): MistakeNotebookItem[] {
    const responses = this.storage.getResponses();
    const progress = this.storage.getMistakeProgress();

    const byQuestion = new Map<string, AttemptResponse[]>();
    for (const response of responses) {
      if (!isSnapshotScorable(response.questionSnapshot)) continue;
      if (response.response === null || response.response === undefined) continue;
      const group = byQuestion.get(response.questionId);
      if (group) {
        group.push(response);
      } else {
        byQuestion.set(response.questionId, [response]);
      }
    }

    const items: MistakeNotebookItem[] = [];
    for (const [questionId, group] of byQuestion.entries()) {
      const chronological = [...group].sort((a, b) =>
        compareAnsweredAt(a.answeredAt, b.answeredAt)
      );
      const wrongResponses = chronological.filter((r) => r.isCorrect === false);
      if (wrongResponses.length === 0) continue;

      const lastWrongResponse = wrongResponses[wrongResponses.length - 1];
      const lastWrongAt = lastWrongResponse.answeredAt;
      const lastResponse = chronological[chronological.length - 1];
      const entry = progress[questionId];

      // A successful notebook retry at/after the last wrong answer removes
      // the question, even though the stored attempt response is still the
      // (older) wrong one.
      if (
        entry?.lastResult === 'correct' &&
        compareAnsweredAt(entry.lastAttemptAt, lastWrongAt) >= 0
      ) {
        continue;
      }

      const lastIsWrong = lastResponse?.isCorrect === false;
      const progressIsNewerWrong =
        entry?.lastResult === 'wrong' &&
        compareAnsweredAt(entry.lastAttemptAt, lastWrongAt) > 0;

      if (!lastIsWrong && !progressIsNewerWrong) continue;

      items.push({
        questionId,
        snapshot: lastWrongResponse.questionSnapshot,
        wrongCount: wrongResponses.length,
        lastWrongAt,
        lastWrongResponse,
      });
    }

    items.sort((a, b) => {
      // Newest wrong answer first; unknown timestamps go last here.
      if (a.lastWrongAt === null && b.lastWrongAt === null) return 0;
      if (a.lastWrongAt === null) return 1;
      if (b.lastWrongAt === null) return -1;
      return compareAnsweredAt(b.lastWrongAt, a.lastWrongAt);
    });

    return items;
  }

  recordRetryResult(
    questionId: string,
    correct: boolean,
    nowUtc: string
  ): MistakeProgressEntry {
    const progress = this.storage.getMistakeProgress();
    const existing: MistakeProgressEntry =
      progress[questionId] ?? {
        wrongAttempts: 0,
        correctedAttempts: 0,
        lastAttemptAt: nowUtc,
        lastResult: correct ? 'correct' : 'wrong',
      };
    const entry: MistakeProgressEntry = {
      wrongAttempts: existing.wrongAttempts + (correct ? 0 : 1),
      correctedAttempts: existing.correctedAttempts + (correct ? 1 : 0),
      lastAttemptAt: nowUtc,
      lastResult: correct ? 'correct' : 'wrong',
    };
    this.storage.saveMistakeProgress({ ...progress, [questionId]: entry });
    return entry;
  }
}
