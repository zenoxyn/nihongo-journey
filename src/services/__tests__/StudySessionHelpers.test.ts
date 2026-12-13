import assert from 'node:assert/strict';
import test from 'node:test';
import { getNextLessonById, lessons } from '@/src/content/contentRegistry';
import { createMemoryStorage } from '@/src/persistence';
import {
  clearActiveIndex,
  getActiveIndexStorageKey,
  getNextLessonInPath,
  orderResponsesForExam,
  pickRandomIndex,
  readActiveIndex,
  readFlaggedQuestions,
  resolveAttemptBackHref,
  saveActiveIndex,
  saveFlaggedQuestions,
  shuffleItems,
  toggleFlaggedQuestion,
} from '@/src/services/StudySessionHelpers';
import type { AssessmentSection } from '@/src/types/content';
import type { AttemptResponse } from '@/src/types/user';

test('shuffleItems returns a new shuffled array without mutating source and pickRandomIndex avoids excludeIndex', () => {
  const src = [1, 2, 3, 4, 5];
  const out = shuffleItems(src, () => 0.15);
  assert.deepEqual(src, [1, 2, 3, 4, 5]);
  assert.equal(out.length, 5);
  assert.deepEqual([...out].sort((a, b) => a - b), [1, 2, 3, 4, 5]);

  // If rng selects excludeIndex, pickRandomIndex advances to a different index
  const idx = pickRandomIndex(4, 2, () => 0.55); // floor(0.55 * 4) = 2 -> advances to 3
  assert.equal(idx, 3);
  assert.equal(pickRandomIndex(1, 0), 0);
});

test('getNextLessonInPath and getNextLessonById resolve sequential lessons and return null at end', () => {
  const first = lessons.find((l) => l.pathPosition === 1)!;
  const second = getNextLessonById(first.contentKey);
  assert.ok(second);
  assert.equal(second.pathPosition, 2);

  const last = [...lessons].sort((a, b) => a.pathPosition - b.pathPosition)[lessons.length - 1];
  assert.equal(getNextLessonInPath(last.contentKey, lessons), null);
  assert.equal(getNextLessonById('NON_EXISTENT'), null);
});

test('orderResponsesForExam orders sectioned simulations by section position and flat assessments by position', () => {
  const makeResp = (id: string, qid: string, pos: number, secId?: string): AttemptResponse => ({
    id,
    attemptId: 'att_1',
    questionId: qid,
    position: pos,
    presentedOptions: null,
    response: null,
    isCorrect: null,
    answeredAt: null,
    timeSpentMs: null,
    questionSnapshot: {
      contentKey: qid,
      questionType: 'multiple_choice',
      prompt: qid,
      context: null,
      passageId: null,
      options: ['a', 'b'],
      correctAnswer: 'a',
      acceptedAnswers: null,
      acceptedOrders: null,
      explanation: 'exp',
      romajiIsContent: false,
      assessmentSectionId: secId ?? null,
      contentHash: 'hash',
    },
  });

  const sections: AssessmentSection[] = [
    {
      contentKey: 'SEC-2',
      assessmentId: 'SIM-001',
      title: 'Tata Bahasa',
      position: 2,
      suggestedMinutes: 10,
      questionIds: ['Q3'],
    },
    {
      contentKey: 'SEC-1',
      assessmentId: 'SIM-001',
      title: 'Kosakata',
      position: 1,
      suggestedMinutes: 10,
      questionIds: ['Q1', 'Q2'],
    },
  ];

  const responses = [
    makeResp('r3', 'Q3', 1, 'SEC-2'),
    makeResp('r1', 'Q1', 2, 'SEC-1'),
    makeResp('r2', 'Q2', 3, 'SEC-1'),
  ];

  const ordered = orderResponsesForExam(responses, sections);
  assert.deepEqual(
    ordered.map((o) => [o.displayNumber, o.item.questionId, o.section?.contentKey]),
    [
      [1, 'Q1', 'SEC-1'],
      [2, 'Q2', 'SEC-1'],
      [3, 'Q3', 'SEC-2'],
    ]
  );
});

test('Exam flag helpers persist per attempt and recover cleanly from corrupt storage', () => {
  const backend = createMemoryStorage();
  assert.deepEqual(readFlaggedQuestions('att_1', backend), []);

  const f1 = toggleFlaggedQuestion([], 'Q-001');
  const f2 = toggleFlaggedQuestion(f1, 'Q-002');
  saveFlaggedQuestions('att_1', f2, backend);
  assert.deepEqual(readFlaggedQuestions('att_1', backend), ['Q-001', 'Q-002']);

  const f3 = toggleFlaggedQuestion(f2, 'Q-001');
  saveFlaggedQuestions('att_1', f3, backend);
  assert.deepEqual(readFlaggedQuestions('att_1', backend), ['Q-002']);

  backend.setItem('nihongo:exam-flags:att_bad', '{not-json');
  assert.deepEqual(readFlaggedQuestions('att_bad', backend), []);
});

test('Active index helpers persist per attempt, clamp to question count, and recover from corrupt storage', () => {
  const backend = createMemoryStorage();
  assert.equal(getActiveIndexStorageKey('att_1'), 'nihongo:activeIndex:att_1');
  assert.equal(readActiveIndex('att_1', backend), 0);

  saveActiveIndex('att_1', 5, backend);
  assert.equal(readActiveIndex('att_1', backend), 5);
  // Another attempt is unaffected.
  assert.equal(readActiveIndex('att_2', backend), 0);

  // Clamped into the valid range when a question count is known.
  assert.equal(readActiveIndex('att_1', backend, 3), 2);
  assert.equal(readActiveIndex('att_1', backend, 10), 5);
  assert.equal(readActiveIndex('att_1', backend, 0), 5);

  saveActiveIndex('att_1', 0, backend);
  assert.equal(readActiveIndex('att_1', backend), 0);

  // Invalid values are ignored on save and read back as 0.
  saveActiveIndex('att_1', -1, backend);
  saveActiveIndex('att_1', 1.5, backend);
  assert.equal(readActiveIndex('att_1', backend), 0);

  backend.setItem('nihongo:activeIndex:att_bad', '{not-json');
  assert.equal(readActiveIndex('att_bad', backend), 0);
  backend.setItem('nihongo:activeIndex:att_bad2', '"5"');
  assert.equal(readActiveIndex('att_bad2', backend), 0);
  backend.setItem('nihongo:activeIndex:att_bad3', '-3');
  assert.equal(readActiveIndex('att_bad3', backend, 10), 0);

  saveActiveIndex('att_1', 4, backend);
  clearActiveIndex('att_1', backend);
  assert.equal(readActiveIndex('att_1', backend), 0);
  assert.equal(backend.getItem('nihongo:activeIndex:att_1'), null);
});

test('resolveAttemptBackHref honors origin route and falls back safely by assessment type', () => {
  // Explicit origin from Practice Hub overrides moduleId on module_exam or practice_set
  assert.equal(
    resolveAttemptBackHref({
      from: '/practice?modul=MOD-006',
      assessment: {
        contentKey: 'EXAM-MOD-006',
        assessmentType: 'module_exam',
        moduleId: 'MOD-006',
      },
    }),
    '/practice?modul=MOD-006'
  );

  // Explicit origin from Module detail keeps module return path
  assert.equal(
    resolveAttemptBackHref({
      from: '/modules/MOD-006',
      assessment: {
        contentKey: 'EXAM-MOD-006',
        assessmentType: 'module_exam',
        moduleId: 'MOD-006',
      },
    }),
    '/modules/MOD-006'
  );

  // Without origin state, practice_set returns to /practice even when moduleId is set
  assert.equal(
    resolveAttemptBackHref({
      assessment: {
        contentKey: 'PRAC-SET-018',
        assessmentType: 'practice_set',
        moduleId: 'MOD-006',
      },
    }),
    '/practice'
  );

  // Without origin state, module_exam falls back to its module page
  assert.equal(
    resolveAttemptBackHref({
      assessment: {
        contentKey: 'EXAM-MOD-006',
        assessmentType: 'module_exam',
        moduleId: 'MOD-006',
      },
    }),
    '/modules/MOD-006'
  );

  // Unsafe external origin strings are ignored
  assert.equal(
    resolveAttemptBackHref({
      from: '//evil.example.com',
      assessment: {
        contentKey: 'PRAC-LES-001',
        assessmentType: 'lesson_practice',
        lessonId: 'LES-WS-001',
      },
    }),
    '/lessons/LES-WS-001'
  );
});
