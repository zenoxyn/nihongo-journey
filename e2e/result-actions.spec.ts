import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// Seed a finished EVAL-LES-WS-002 attempt built from the real datasets so the
// result card renders exactly as after a real submission (100% score).
const assessments = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'src/data/datasets/examinations/lesson-practice-eval.json'),
    'utf8',
  ),
) as Array<Record<string, unknown>>;
const evaluation = assessments.find((a) => a.contentKey === 'EVAL-LES-WS-002') as {
  questionIds: string[];
};
const questions = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'src/data/datasets/questions/questions-module-01.json'),
    'utf8',
  ),
) as Array<Record<string, unknown>>;
const questionById = new Map(questions.map((q) => [q.contentKey as string, q]));

const responses = evaluation.questionIds.map((qid, i) => {
  const q = questionById.get(qid) as Record<string, unknown>;
  return {
    id: `resp-${i}`,
    attemptId: 'att-test-result',
    questionId: qid,
    position: i + 1,
    presentedOptions: null,
    response: q.correctAnswer,
    isCorrect: q.isScorable ? true : null,
    answeredAt: '2026-12-13T01:00:00.000Z',
    timeSpentMs: 1000,
    questionSnapshot: {
      contentKey: q.contentKey,
      questionType: q.questionType,
      prompt: q.prompt,
      options: q.options,
      context: q.context,
      passageId: q.passageId,
      assessmentSectionId: q.assessmentSectionId,
      romajiIsContent: q.romajiIsContent,
      correctAnswer: q.correctAnswer,
      acceptedAnswers: q.acceptedAnswers,
      acceptedOrders: q.acceptedOrders,
      explanation: q.explanation,
      contentHash: q.contentHash,
    },
  };
});
const scorableCount = responses.filter(
  (r) => (questionById.get(r.questionId) as { isScorable?: boolean })?.isScorable,
).length;
const attempt = {
  id: 'att-test-result',
  assessmentId: 'EVAL-LES-WS-002',
  status: 'submitted',
  startedAt: '2026-12-13T01:00:00.000Z',
  expiresAt: null,
  submittedAt: '2026-12-13T01:05:00.000Z',
  scorableCount,
  correctCount: scorableCount,
  scorePercent: 100,
  sectionScores: null,
};

async function seedFinishedAttempt(page: import('@playwright/test').Page): Promise<void> {
  await page.addInitScript(
    ({ att, resps }) => {
      localStorage.setItem('nihongo:attempts', JSON.stringify([att]));
      localStorage.setItem('nihongo:responses', JSON.stringify(resps));
    },
    { att: attempt, resps: responses },
  );
}

test('desktop: Ulangi, Kembali, dan Lesson Berikutnya sejajar satu baris', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await seedFinishedAttempt(page);
  await page.goto('/attempts/att-test-result');

  const retry = page.getByRole('button', { name: /Ulangi Asesmen/ });
  const back = page.getByRole('link', { name: /Kembali ke Pelajaran/ });
  const next = page.getByTestId('attempt-next-lesson-btn');
  await expect(next).toBeVisible();

  const [retryBox, backBox, nextBox] = await Promise.all([
    retry.boundingBox(),
    back.boundingBox(),
    next.boundingBox(),
  ]);
  expect(retryBox).not.toBeNull();
  expect(backBox).not.toBeNull();
  expect(nextBox).not.toBeNull();
  const centerY = (b: { y: number; height: number }) => b.y + b.height / 2;
  expect(Math.abs(centerY(retryBox!) - centerY(backBox!))).toBeLessThanOrEqual(6);
  expect(Math.abs(centerY(backBox!) - centerY(nextBox!))).toBeLessThanOrEqual(6);
  // Left-to-right order: Ulangi, Kembali, Berikutnya.
  expect(retryBox!.x).toBeLessThan(backBox!.x);
  expect(backBox!.x).toBeLessThan(nextBox!.x);
});

test('mobile: ketiga aksi hasil terlihat tanpa overflow horizontal', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seedFinishedAttempt(page);
  await page.goto('/attempts/att-test-result');

  const next = page.getByTestId('attempt-next-lesson-btn');
  await next.scrollIntoViewIfNeeded();
  await expect(next).toBeVisible();
  const box = await next.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(391);
});
