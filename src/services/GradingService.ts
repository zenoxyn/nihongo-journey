import type { AssessmentSection, Question } from '@/src/types/content';
import type { AttemptResponse, QuestionSnapshot } from '@/src/types/user';

export function normalizeTypingText(value: string): string {
  return value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function stripMacrons(str: string): string {
  return str
    .replace(/[āĀ]/g, 'a')
    .replace(/[īĪ]/g, 'i')
    .replace(/[ūŪ]/g, 'u')
    .replace(/[ēĒ]/g, 'e')
    .replace(/[ōŌ]/g, 'o');
}

export function createQuestionSnapshot(question: Question): QuestionSnapshot {
  return {
    contentKey: question.contentKey,
    questionType: question.questionType,
    prompt: question.prompt,
    options: question.options,
    context: question.context,
    passageId: question.passageId,
    assessmentSectionId: question.assessmentSectionId,
    romajiIsContent: question.romajiIsContent,
    correctAnswer: question.correctAnswer,
    acceptedAnswers: question.acceptedAnswers,
    acceptedOrders: question.acceptedOrders,
    explanation: question.explanation,
    contentHash: question.contentHash,
  };
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function normalizeBooleanResponse(val: unknown): 'true' | 'false' | null {
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  if (typeof val === 'string') {
    const t = val.trim().toLowerCase();
    if (t === 'true' || t === 'benar') return 'true';
    if (t === 'false' || t === 'salah') return 'false';
  }
  return null;
}

export function isResponseAnswered(questionType: QuestionSnapshot['questionType'], response: unknown): boolean {
  if (questionType === 'flashcard') return false;
  if (response === null || response === undefined) return false;
  if (typeof response === 'string') return response.trim().length > 0;
  if (Array.isArray(response)) return response.length > 0;
  if (typeof response === 'object') return Object.keys(response as Record<string, unknown>).length > 0;
  return true;
}

export function getMatchingExpectedKeys(snapshot: QuestionSnapshot): string[] {
  const opts = snapshot.options as { left?: unknown[] } | null;
  if (opts && typeof opts === 'object' && Array.isArray(opts.left) && opts.left.length > 0) {
    return opts.left.map(String);
  }
  if (snapshot.correctAnswer && typeof snapshot.correctAnswer === 'object' && !Array.isArray(snapshot.correctAnswer)) {
    return Object.keys(snapshot.correctAnswer as Record<string, unknown>);
  }
  return [];
}

export function isMatchingResponseComplete(snapshot: QuestionSnapshot, response: unknown): boolean {
  if (typeof response !== 'object' || response === null || Array.isArray(response)) {
    return false;
  }
  const actual = response as Record<string, unknown>;
  const expectedKeys = getMatchingExpectedKeys(snapshot);
  if (expectedKeys.length === 0) return Object.keys(actual).length > 0;
  return expectedKeys.every((key) => {
    const val = actual[key];
    return typeof val === 'string' ? val.trim().length > 0 : val !== null && val !== undefined;
  });
}

export function isQuestionCompleteForInstantFeedback(
  snapshot: QuestionSnapshot,
  response: unknown
): boolean {
  if (snapshot.questionType === 'flashcard') return false;
  if (snapshot.questionType === 'matching') {
    return isMatchingResponseComplete(snapshot, response);
  }
  return isResponseAnswered(snapshot.questionType, response);
}

export function gradeQuestionResponse(
  snapshot: QuestionSnapshot,
  userResponse: unknown
): boolean | null {
  if (snapshot.questionType === 'flashcard') {
    return null;
  }
  if (!isResponseAnswered(snapshot.questionType, userResponse)) {
    return null;
  }

  switch (snapshot.questionType) {
    case 'true_false': {
      const expected = normalizeBooleanResponse(snapshot.correctAnswer);
      const actual = normalizeBooleanResponse(userResponse);
      if (expected === null || actual === null) return false;
      return expected === actual;
    }

    case 'typing_answer': {
      const actual = normalizeTypingText(String(userResponse));
      const candidates = new Set<string>();
      const addCandidate = (raw: unknown) => {
        if (raw === null || raw === undefined) return;
        const norm = normalizeTypingText(String(raw));
        candidates.add(norm);
        candidates.add(stripMacrons(norm));
      };
      addCandidate(snapshot.correctAnswer);
      if (Array.isArray(snapshot.acceptedAnswers)) {
        for (const a of snapshot.acceptedAnswers) addCandidate(a);
      }
      return candidates.has(actual) || candidates.has(stripMacrons(actual));
    }

    case 'matching': {
      if (typeof userResponse !== 'object' || userResponse === null || Array.isArray(userResponse)) {
        return false;
      }
      if (typeof snapshot.correctAnswer !== 'object' || snapshot.correctAnswer === null) {
        return false;
      }
      const expected = snapshot.correctAnswer as Record<string, unknown>;
      const actual = userResponse as Record<string, unknown>;
      const expectedKeys = Object.keys(expected);
      if (expectedKeys.length === 0) return false;
      for (const k of expectedKeys) {
        if (String(actual[k] ?? '').trim() !== String(expected[k]).trim()) {
          return false;
        }
      }
      return Object.keys(actual).length === expectedKeys.length;
    }

    case 'sentence_arrangement': {
      if (!Array.isArray(userResponse)) return false;
      const normalizedActual = userResponse.map((t) => String(t).trim());
      const validOrders: unknown[][] = [];
      if (Array.isArray(snapshot.correctAnswer)) {
        validOrders.push(snapshot.correctAnswer);
      }
      if (Array.isArray(snapshot.acceptedOrders)) {
        for (const order of snapshot.acceptedOrders) {
          if (Array.isArray(order)) validOrders.push(order);
        }
      }
      return validOrders.some(
        (order) =>
          order.length === normalizedActual.length &&
          order.every((tok, idx) => String(tok).trim() === normalizedActual[idx])
      );
    }

    default: {
      // multiple_choice, character_recognition, vocabulary_recall, reading, fill_in_blank,
      // reading_comprehension, listening_comprehension
      return String(userResponse).trim() === String(snapshot.correctAnswer).trim();
    }
  }
}

export interface AttemptSummary {
  scorableCount: number;
  answeredScorableCount: number;
  correctCount: number;
  scorePercent: number;
  sectionScores: Record<string, number> | null;
}

export function computeAttemptSummary(
  responses: AttemptResponse[],
  sections: AssessmentSection[] = []
): AttemptSummary {
  const scorable = responses.filter((r) => r.questionSnapshot.questionType !== 'flashcard');
  const scorableCount = scorable.length;
  let answeredScorableCount = 0;
  let correctCount = 0;

  for (const r of scorable) {
    if (isResponseAnswered(r.questionSnapshot.questionType, r.response)) {
      answeredScorableCount++;
    }
    const graded = gradeQuestionResponse(r.questionSnapshot, r.response);
    if (graded === true) {
      correctCount++;
    }
  }

  const scorePercent =
    scorableCount > 0 ? Math.round((correctCount / scorableCount) * 1000) / 10 : 0;

  let sectionScores: Record<string, number> | null = null;
  if (sections.length > 0) {
    sectionScores = {};
    for (const sec of sections) {
      const secQuestionIds = new Set(sec.questionIds ?? []);
      const secItems = scorable.filter(
        (r) =>
          r.questionSnapshot.assessmentSectionId === sec.contentKey ||
          secQuestionIds.has(r.questionId)
      );
      if (secItems.length === 0) {
        sectionScores[sec.contentKey] = 0;
      } else {
        const secCorrect = secItems.filter(
          (r) => gradeQuestionResponse(r.questionSnapshot, r.response) === true
        ).length;
        sectionScores[sec.contentKey] = Math.round((secCorrect / secItems.length) * 1000) / 10;
      }
    }
  }

  return {
    scorableCount,
    answeredScorableCount,
    correctCount,
    scorePercent,
    sectionScores,
  };
}
