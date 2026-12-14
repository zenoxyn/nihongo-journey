import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import {
  ALL_QUESTION_MODULE_IDS,
  loadAllAssessments,
  loadPassages,
  loadQuestionsForModules,
} from '@/src/content/contentRegistry';
import { createMemoryStorage, LocalStorageAdapter } from '@/src/persistence';
import { AttemptService } from '@/src/services/AttemptService';
import { isLessonMastered } from '@/src/services/MasteryEvaluator';
import { ProgressService } from '@/src/services/ProgressService';
import { SettingsService } from '@/src/services/SettingsService';
import { XpService } from '@/src/services/XpService';

// Questions are lazy-loaded per module; preload all datasets once so the
// synchronous AttemptService.startOrResume calls below can resolve them.
before(async () => {
  await loadQuestionsForModules([...ALL_QUESTION_MODULE_IDS]);
  await loadPassages();
  await loadAllAssessments();
});

function createServices() {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  return {
    storage,
    progress: new ProgressService(storage),
    attempts: new AttemptService(storage),
    settings: new SettingsService(storage),
    xp: new XpService(storage),
  };
}

test('Lesson completion requires content + evaluation for normal lessons, and only content for LES-JLP-001..004', () => {
  const { progress, attempts, settings } = createServices();
  const t1 = '2026-11-20T01:00:00.000Z';

  // Opening creates in_progress without completion
  const opened = progress.openLesson('LES-WS-001', t1);
  assert.equal(opened.status, 'in_progress');
  assert.equal(opened.completedAt, null);

  // Content completed alone does NOT complete LES-WS-001 (hasEvaluation=true)
  const afterContent = progress.markContentCompleted('LES-WS-001', t1);
  assert.equal(afterContent.newlyCompleted, false);
  assert.equal(afterContent.progress.completedAt, null);

  // Submitting evaluation with 100% completes and masters LES-WS-001
  const loaded = attempts.startOrResume('EVAL-LES-WS-001', t1);
  for (const r of loaded.responses) {
    attempts.saveResponse(loaded.attempt.id, r.questionId, r.questionSnapshot.correctAnswer, 1000, t1);
  }
  const submitted = attempts.submitAttempt(loaded.attempt.id, t1);
  assert.equal(submitted.attempt.scorePercent, 100);

  const p = progress.getLessonProgress('LES-WS-001')!;
  assert.equal(p.status, 'completed');
  assert.ok(p.completedAt !== null);
  assert.equal(isLessonMastered(p, settings.getSettings().masteryThresholdPercent), true);

  // Submitting a worse attempt later (0%) never lowers bestEvaluationPercent
  const loaded2 = attempts.startOrResume('EVAL-LES-WS-001', '2026-11-20T02:00:00.000Z');
  attempts.submitAttempt(loaded2.attempt.id, '2026-11-20T02:01:00.000Z');
  const pAfter = progress.getLessonProgress('LES-WS-001')!;
  assert.equal(pAfter.bestEvaluationPercent, 100);

  // Dynamic mastery threshold change
  settings.updateSettings({ masteryThresholdPercent: 95 });
  assert.equal(isLessonMastered(pAfter, 95), true);

  // LES-JLP-001 (hasEvaluation = false) completes on contentCompleted
  progress.openLesson('LES-JLP-001', t1);
  const jlpRes = progress.markContentCompleted('LES-JLP-001', t1);
  assert.equal(jlpRes.newlyCompleted, true);
  assert.equal(jlpRes.progress.status, 'completed');
  assert.equal(jlpRes.xpAwarded, 20);
});

test('AttemptService enforces single in_progress attempt, instant practice feedback, and lazy simulation timeout expiry', () => {
  const { attempts, xp } = createServices();
  const t0 = '2026-11-20T03:00:00.000Z';

  // BR-006: startOrResume returns same attempt
  const prac1 = attempts.startOrResume('PRAC-LES-WS-002', t0);
  const prac2 = attempts.startOrResume('PRAC-LES-WS-002', t0);
  assert.equal(prac1.attempt.id, prac2.attempt.id);

  // BR-008: lesson_practice gives immediate feedback on saveResponse
  const scorableQ = prac1.responses.find((r) => r.questionSnapshot.questionType !== 'flashcard')!;
  const saved = attempts.saveResponse(
    prac1.attempt.id,
    scorableQ.questionId,
    scorableQ.questionSnapshot.correctAnswer,
    500,
    t0
  );
  assert.equal(saved.savedResponse.isCorrect, true);

  // BR-010: Simulation lazy expiry after 90 minutes (official N5 duration)
  const sim = attempts.startOrResume('SIM-001', t0);
  assert.ok(sim.attempt.expiresAt !== null);
  assert.equal(sim.assessment.sections.length, 4);

  // Answer first 35 scorable questions (>= 50% of 70)
  for (const r of sim.responses.slice(0, 35)) {
    attempts.saveResponse(sim.attempt.id, r.questionId, r.questionSnapshot.correctAnswer, 1000, '2026-11-20T03:10:00.000Z');
  }

  // Simulate time jumping past 90 minutes (e.g. +91 min)
  const afterTimeout = attempts.getAttemptById(sim.attempt.id, '2026-11-20T04:31:00.000Z')!;
  assert.equal(afterTimeout.attempt.status, 'expired');
  assert.equal(afterTimeout.attempt.submittedAt, sim.attempt.expiresAt);
  assert.equal(afterTimeout.attempt.correctCount, 35);
  assert.ok(xp.getTotalXp() >= 25);
});

test('AttemptService defers instant practice feedback on matching until all 3 pairs are selected', () => {
  const { attempts } = createServices();
  const t0 = '2026-11-20T05:00:00.000Z';

  const prac = attempts.startOrResume('PRAC-LES-WS-001', t0);
  const matchingQ = prac.responses.find((r) => r.questionSnapshot.questionType === 'matching');
  assert.ok(matchingQ, 'PRAC-LES-WS-001 should include a matching question');

  const expected = matchingQ.questionSnapshot.correctAnswer as Record<string, string>;
  const keys = Object.keys(expected);
  assert.equal(keys.length, 3);

  const afterOne = attempts.saveResponse(
    prac.attempt.id,
    matchingQ.questionId,
    { [keys[0]]: expected[keys[0]] },
    400,
    t0
  );
  assert.equal(afterOne.savedResponse.isCorrect, null);

  const afterTwo = attempts.saveResponse(
    prac.attempt.id,
    matchingQ.questionId,
    { [keys[0]]: expected[keys[0]], [keys[1]]: expected[keys[1]] },
    800,
    t0
  );
  assert.equal(afterTwo.savedResponse.isCorrect, null);

  const afterThreeCorrect = attempts.saveResponse(
    prac.attempt.id,
    matchingQ.questionId,
    expected,
    1200,
    t0
  );
  assert.equal(afterThreeCorrect.savedResponse.isCorrect, true);

  const afterThreeWrong = attempts.saveResponse(
    prac.attempt.id,
    matchingQ.questionId,
    { [keys[0]]: expected[keys[1]], [keys[1]]: expected[keys[0]], [keys[2]]: expected[keys[2]] },
    1600,
    t0
  );
  assert.equal(afterThreeWrong.savedResponse.isCorrect, false);
});

test('ProgressService.markEvaluated completes a hasEvaluation lesson (placement path)', () => {
  const { progress } = createServices();
  const t1 = '2026-11-20T06:00:00.000Z';

  // Without an evaluation record, content completion alone must not complete
  // a hasEvaluation lesson — markEvaluated records it, then completes.
  const res = progress.markEvaluated('LES-WS-001', 88, t1);
  assert.equal(res.newlyCompleted, true);
  assert.equal(res.xpAwarded, 20);
  assert.ok(res.progress.completedAt !== null);
  assert.ok(res.progress.contentCompletedAt !== null);
  assert.ok(res.progress.evaluationSubmittedAt !== null);
  assert.equal(res.progress.bestEvaluationPercent, 88);

  // Re-applying is idempotent for XP/completion, but a better score raises best.
  const again = progress.markEvaluated('LES-WS-001', 95, '2026-11-20T07:00:00.000Z');
  assert.equal(again.newlyCompleted, false);
  assert.equal(again.xpAwarded, 0);
  assert.equal(again.progress.bestEvaluationPercent, 95);

  const stored = progress.getLessonProgress('LES-WS-001')!;
  assert.equal(stored.status, 'completed');
  assert.equal(stored.bestEvaluationPercent, 95);
});

