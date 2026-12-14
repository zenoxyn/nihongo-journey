import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildPlacementSession,
  scorePlacement,
  type PlacementQuestionLike,
} from '@/src/services/PlacementTest';

const identity = <T>(arr: readonly T[]): T[] => [...arr];

function q(
  contentKey: string,
  lessonId: string | null,
  difficulty: string,
  questionType = 'multiple_choice'
): PlacementQuestionLike {
  return { contentKey, lessonId, difficulty, questionType };
}

const moduleOf = (lessonId: string): string | null => {
  if (lessonId.startsWith('L1')) return 'MOD-001';
  if (lessonId.startsWith('L2')) return 'MOD-002';
  return null;
};

test('buildPlacementSession: stratifikasi difficulty per modul, tipe non-choice disaring', () => {
  const pool: PlacementQuestionLike[] = [
    // MOD-001: 4 easy, 4 medium, 3 hard (+ pengecoh)
    ...[1, 2, 3, 4].map((i) => q(`E${i}`, 'L1-a', 'easy')),
    ...[1, 2, 3, 4].map((i) => q(`M${i}`, 'L1-a', 'medium')),
    ...[1, 2, 3].map((i) => q(`H${i}`, 'L1-a', 'hard')),
    q('FLASH', 'L1-a', 'easy', 'flashcard'),
    q('MTCH', 'L1-a', 'easy', 'matching'),
    q('TYP', 'L1-a', 'medium', 'typing_answer'),
    q('NOLSN', null, 'easy'),
    q('OTHER', 'L9-a', 'easy'),
    // MOD-002: hanya 2 easy + 1 hard (kurang dari rencana → isi dari sisa)
    q('V-E1', 'L2-a', 'easy'),
    q('V-E2', 'L2-a', 'easy'),
    q('V-H1', 'L2-a', 'hard', 'character_recognition'),
  ];
  const session = buildPlacementSession(pool, moduleOf, identity);

  const mod1 = session.filter((s) => s.moduleId === 'MOD-001').map((s) => s.question.contentKey);
  assert.equal(mod1.length, 8);
  assert.equal(mod1.filter((k) => k.startsWith('E')).length, 3);
  assert.equal(mod1.filter((k) => k.startsWith('M')).length, 3);
  assert.equal(mod1.filter((k) => k.startsWith('H')).length, 2);
  assert.ok(!mod1.includes('FLASH') && !mod1.includes('MTCH') && !mod1.includes('TYP'));

  const mod2 = session.filter((s) => s.moduleId === 'MOD-002').map((s) => s.question.contentKey);
  assert.deepEqual(new Set(mod2), new Set(['V-E1', 'V-E2', 'V-H1']));

  // Urutan modul mengikuti MOD-001..MOD-005
  const order = session.map((s) => s.moduleId);
  assert.deepEqual(order, [...order].sort());
});

test('scorePlacement: rekomendasi modul pertama di bawah ambang 75%', () => {
  const answers = [
    // MOD-001: 8/8 lolos
    ...Array.from({ length: 8 }, () => ({ moduleId: 'MOD-001', correct: true })),
    // MOD-002: 5/8 = 63% di bawah ambang
    ...Array.from({ length: 8 }, (_, i) => ({ moduleId: 'MOD-002', correct: i < 5 })),
    // MOD-003: 0 jawaban (total 0 → tidak eligible)
  ];
  const outcome = scorePlacement(answers);
  assert.equal(outcome.results[0]?.eligibleToSkip, true);
  assert.equal(outcome.results[1]?.percent, 63);
  assert.equal(outcome.results[1]?.eligibleToSkip, false);
  assert.equal(outcome.recommendedModuleId, 'MOD-002');
  assert.equal(outcome.allPassed, false);
});

test('scorePlacement: semua lolos merekomendasikan MOD-006', () => {
  const answers = ['MOD-001', 'MOD-002', 'MOD-003', 'MOD-004', 'MOD-005'].flatMap((moduleId) =>
    Array.from({ length: 8 }, () => ({ moduleId, correct: true }))
  );
  const outcome = scorePlacement(answers);
  assert.equal(outcome.allPassed, true);
  assert.equal(outcome.recommendedModuleId, 'MOD-006');
});

test('scorePlacement: sampel kecil (<4 soal) tidak eligible meski 100%', () => {
  const answers = [
    // MOD-001: 3/3 benar — terlalu sedikit untuk dinyatakan lolos
    ...Array.from({ length: 3 }, () => ({ moduleId: 'MOD-001', correct: true })),
    // MOD-002: 4/4 benar — memenuhi sampel minimum
    ...Array.from({ length: 4 }, () => ({ moduleId: 'MOD-002', correct: true })),
  ];
  const outcome = scorePlacement(answers);
  const mod1 = outcome.results.find((r) => r.moduleId === 'MOD-001');
  const mod2 = outcome.results.find((r) => r.moduleId === 'MOD-002');
  assert.equal(mod1?.total, 3);
  assert.equal(mod1?.percent, 100);
  assert.equal(mod1?.eligibleToSkip, false);
  assert.equal(mod2?.total, 4);
  assert.equal(mod2?.percent, 100);
  assert.equal(mod2?.eligibleToSkip, true);
  // Sampel kecil membuat MOD-001 jadi titik mulai, bukan MOD-003 dst.
  assert.equal(outcome.recommendedModuleId, 'MOD-001');
  assert.equal(outcome.allPassed, false);
});

test('scorePlacement: tepat 75% (6/8) eligible untuk dilewati', () => {
  const answers = Array.from({ length: 8 }, (_, i) => ({
    moduleId: 'MOD-003',
    correct: i < 6,
  }));
  const outcome = scorePlacement(answers);
  const mod3 = outcome.results.find((r) => r.moduleId === 'MOD-003');
  assert.equal(mod3?.percent, 75);
  assert.equal(mod3?.eligibleToSkip, true);
});
