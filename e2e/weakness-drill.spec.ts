import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

/**
 * Fokus Kelemahan (`/weakness-drill`): seeded responses (3 salah, 1 benar)
 * pada satu soal kanji nyata harus menghasilkan deteksi kelemahan dan
 * sesi yang bisa dimainkan sampai tombol Berikutnya muncul.
 */

interface SeedQuestion {
  contentKey: string;
  questionType: string;
  prompt: string;
  options: unknown;
  context: unknown;
  passageId: string | null;
  romajiIsContent: boolean;
  correctAnswer: unknown;
  acceptedAnswers: unknown[] | null;
  acceptedOrders: unknown[][] | null;
  explanation: string;
  contentHash: string;
  category: string;
}

function loadAllQuestions(): SeedQuestion[] {
  const all: SeedQuestion[] = [];
  for (let m = 1; m <= 6; m++) {
    const file = path.join(
      process.cwd(),
      `src/data/datasets/questions/questions-module-0${m}.json`
    );
    all.push(...(JSON.parse(fs.readFileSync(file, 'utf8')) as SeedQuestion[]));
  }
  return all;
}

function loadSeedQuestion(): SeedQuestion {
  const file = path.join(
    process.cwd(),
    'src/data/datasets/questions/questions-module-04.json'
  );
  const questions = JSON.parse(fs.readFileSync(file, 'utf8')) as SeedQuestion[];
  const q = questions.find((x) => x.questionType === 'character_recognition');
  if (!q) throw new Error('no character_recognition seed question found');
  return q;
}

/** Answer whatever question type the drill happens to show first. */
async function answerFirstDrillQuestion(page: Page): Promise<void> {
  // The presenter renders the prompt as a bare div containing the exact
  // prompt text; match divs by exact equality to avoid substring collisions
  // with unrelated short prompts (e.g. flashcard words elsewhere in datasets).
  const divTexts = await page.evaluate(() =>
    Array.from(document.querySelectorAll('div'))
      .map((d) => d.innerText?.trim())
      .filter((t): t is string => Boolean(t))
  );
  const shown = loadAllQuestions().find((q) => divTexts.includes(q.prompt));
  expect(shown, 'drill question prompt should be identifiable in datasets').toBeTruthy();

  const q = shown!;
  if (q.questionType === 'typing_answer') {
    await page.getByPlaceholder(/Ketik jawaban/).fill(String(q.correctAnswer));
    await page.getByTestId('typing-save-btn').click();
    return;
  }
  if (q.questionType === 'true_false') {
    await page
      .getByRole('button', { name: q.correctAnswer === 'true' ? /Benar/ : /Salah/ })
      .first()
      .click();
    return;
  }
  // Choice-style types render radio option buttons containing the option text.
  const answerText = String(q.correctAnswer);
  await page.getByRole('radio').filter({ hasText: answerText }).first().click();
}

test.describe('fokus kelemahan (/weakness-drill)', () => {
  test('seeded wrong answers produce a playable drill session', async ({ page }) => {
    const seed = loadSeedQuestion();
    const snapshot = {
      contentKey: seed.contentKey,
      questionType: seed.questionType,
      prompt: seed.prompt,
      options: seed.options,
      context: seed.context,
      passageId: seed.passageId,
      assessmentSectionId: null,
      romajiIsContent: seed.romajiIsContent,
      correctAnswer: seed.correctAnswer,
      acceptedAnswers: seed.acceptedAnswers,
      acceptedOrders: seed.acceptedOrders,
      explanation: seed.explanation,
      contentHash: seed.contentHash,
    };
    const responses = [false, false, false, true].map((isCorrect, i) => ({
      id: `seed-resp-${i}`,
      attemptId: 'seed-attempt',
      questionId: seed.contentKey,
      position: i + 1,
      presentedOptions: null,
      response: isCorrect ? seed.correctAnswer : '__SALAH__',
      isCorrect,
      answeredAt: '2026-12-01T00:00:00.000Z',
      timeSpentMs: 1000,
      questionSnapshot: snapshot,
    }));

    await page.addInitScript((stored: string) => {
      window.localStorage.setItem('nihongo:responses', stored);
    }, JSON.stringify(responses));

    await page.goto('/weakness-drill');
    await expect(
      page.getByRole('heading', { name: /Fokus Kelemahan/ })
    ).toBeVisible({ timeout: 15_000 });

    // Weakness detected from seeded responses (category skill listed).
    await expect(page.getByText(/Kelemahan terdeteksi/)).toBeVisible();
    await page.getByTestId('weakness-start-btn').click();

    await expect(page.getByTestId('weakness-progress')).toContainText('Soal 1 dari');
    await answerFirstDrillQuestion(page);
    await expect(page.getByTestId('weakness-next-btn')).toBeVisible();
  });

  test('empty state offers a link to practice when there is no data', async ({ page }) => {
    await page.goto('/weakness-drill');
    await expect(
      page.getByRole('heading', { name: /Fokus Kelemahan/ })
    ).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Belum ada data jawaban/)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('link', { name: /Ke Latihan/ })).toBeVisible({ timeout: 15_000 });
  });
});
