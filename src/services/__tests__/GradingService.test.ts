import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeAttemptSummary,
  gradeQuestionResponse,
  isQuestionCompleteForInstantFeedback,
} from '@/src/services/GradingService';
import type { AttemptResponse, QuestionSnapshot } from '@/src/types/user';

function makeSnapshot(overrides: Partial<QuestionSnapshot>): QuestionSnapshot {
  return {
    contentKey: 'QST-TEST-1',
    questionType: 'multiple_choice',
    prompt: 'Test prompt',
    options: ['a', 'b'],
    context: null,
    passageId: null,
    assessmentSectionId: null,
    romajiIsContent: false,
    correctAnswer: 'a',
    acceptedAnswers: null,
    acceptedOrders: null,
    explanation: 'Penjelasan',
    contentHash: 'hash',
    ...overrides,
  };
}

test('GradingService handles typing_answer NFKC normalization, case-insensitivity, and macrons', () => {
  const snap = makeSnapshot({
    questionType: 'typing_answer',
    correctAnswer: 'tōkyō',
    acceptedAnswers: ['tōkyō', 'tokyo', 'とうきょう'],
    romajiIsContent: true,
  });
  assert.equal(gradeQuestionResponse(snap, '  TOKYO '), true);
  assert.equal(gradeQuestionResponse(snap, 'ＴＯＫＹＯ'), true);
  assert.equal(gradeQuestionResponse(snap, 'tōkyō'), true);
  assert.equal(gradeQuestionResponse(snap, 'とうきょう'), true);
  assert.equal(gradeQuestionResponse(snap, 'osaka'), false);
});

test('GradingService handles matching and sentence_arrangement all-or-nothing', () => {
  const matchSnap = makeSnapshot({
    questionType: 'matching',
    options: { left: ['あ', 'い', 'う'], right: ['a', 'i', 'u'] },
    correctAnswer: { 'あ': 'a', 'い': 'i', 'う': 'u' },
  });
  assert.equal(gradeQuestionResponse(matchSnap, { 'あ': 'a', 'い': 'i', 'う': 'u' }), true);
  assert.equal(gradeQuestionResponse(matchSnap, { 'あ': 'a', 'い': 'u', 'う': 'i' }), false);
  assert.equal(gradeQuestionResponse(matchSnap, { 'あ': 'a', 'い': 'i' }), false);

  assert.equal(isQuestionCompleteForInstantFeedback(matchSnap, null), false);
  assert.equal(isQuestionCompleteForInstantFeedback(matchSnap, {}), false);
  assert.equal(isQuestionCompleteForInstantFeedback(matchSnap, { 'あ': 'a' }), false);
  assert.equal(isQuestionCompleteForInstantFeedback(matchSnap, { 'あ': 'a', 'い': 'i' }), false);
  assert.equal(isQuestionCompleteForInstantFeedback(matchSnap, { 'あ': 'a', 'い': 'i', 'う': '   ' }), false);
  assert.equal(isQuestionCompleteForInstantFeedback(matchSnap, { 'あ': 'a', 'い': 'i', 'う': 'u' }), true);

  const arrSnap = makeSnapshot({
    questionType: 'sentence_arrangement',
    correctAnswer: ['私は', '毎日', 'パンを', '食べます。'],
    acceptedOrders: [
      ['私は', '毎日', 'パンを', '食べます。'],
      ['毎日', '私は', 'パンを', '食べます。'],
    ],
  });
  assert.equal(gradeQuestionResponse(arrSnap, ['毎日', '私は', 'パンを', '食べます。']), true);
  assert.equal(gradeQuestionResponse(arrSnap, ['パンを', '私は', '毎日', '食べます。']), false);
});

test('GradingService excludes flashcard from scorableCount and computes simulation sectionScores', () => {
  const responses: AttemptResponse[] = [
    {
      id: 'r1',
      attemptId: 'a1',
      questionId: 'q1',
      position: 1,
      presentedOptions: null,
      response: null,
      isCorrect: null,
      answeredAt: null,
      timeSpentMs: null,
      questionSnapshot: makeSnapshot({ questionType: 'flashcard', assessmentSectionId: 'SIM-001-A' }),
    },
    {
      id: 'r2',
      attemptId: 'a1',
      questionId: 'q2',
      position: 2,
      presentedOptions: ['true', 'false'],
      response: 'true',
      isCorrect: null,
      answeredAt: '2026-11-20T00:00:00.000Z',
      timeSpentMs: 1000,
      questionSnapshot: makeSnapshot({
        questionType: 'true_false',
        correctAnswer: 'true',
        assessmentSectionId: 'SIM-001-A',
      }),
    },
    {
      id: 'r3',
      attemptId: 'a1',
      questionId: 'q3',
      position: 3,
      presentedOptions: ['x', 'y'],
      response: 'y',
      isCorrect: null,
      answeredAt: '2026-11-20T00:01:00.000Z',
      timeSpentMs: 1000,
      questionSnapshot: makeSnapshot({
        questionType: 'multiple_choice',
        correctAnswer: 'x',
        assessmentSectionId: 'SIM-001-B',
      }),
    },
  ];

  const summary = computeAttemptSummary(responses, [
    { contentKey: 'SIM-001-A', assessmentId: 'SIM-001', title: 'A', position: 1, suggestedMinutes: 15, questionIds: ['q1', 'q2'] },
    { contentKey: 'SIM-001-B', assessmentId: 'SIM-001', title: 'B', position: 2, suggestedMinutes: 15, questionIds: ['q3'] },
  ]);

  assert.equal(summary.scorableCount, 2);
  assert.equal(summary.correctCount, 1);
  assert.equal(summary.scorePercent, 50);
  assert.deepEqual(summary.sectionScores, { 'SIM-001-A': 100, 'SIM-001-B': 0 });
});
