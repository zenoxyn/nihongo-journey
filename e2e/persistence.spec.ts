import { expect, test, type Locator, type Page } from '@playwright/test';

const LESSON_ID = 'LES-WS-002';
const LESSON_PATH = `/lessons/${LESSON_ID}`;
const PRACTICE_PATH = `${LESSON_PATH}/practice`;

/**
 * UI observed in the current app (used to adapt the generic instructions):
 * - Lesson practice for LES-WS-002 starts with flashcard questions
 *   (QST-WS-0011..0015, no response is saved), so the first question that
 *   actually persists a response is the first multiple-choice question.
 *   The helper below scans the question palette ("Soal N") for the first
 *   radiogroup of choices instead of assuming question 1 is multiple choice.
 * - Choice options are buttons inside a radiogroup labelled
 *   "Pilihan jawaban" (today possibly suffixed with ": <prompt>").
 *   They may carry role="radio" + aria-checked="true" when selected;
 *   older builds only marked them visually. Assertions below accept
 *   either the checked radio or the practice feedback banner / the
 *   "Terjawab: n/…" counter, all of which only appear for a saved answer
 *   in lesson_practice (instant feedback).
 * - AttemptPage persists the active question index per attempt
 *   (localStorage `nihongo:activeIndex:<attemptId>`), so after a reload it
 *   re-opens directly on the last-viewed (answered) question — no palette
 *   navigation needed to prove the saved answer survived.
 */

async function gotoPractice(page: Page): Promise<void> {
  await page.goto(PRACTICE_PATH);
  await expect(page.getByRole('heading', { name: /Latihan:/ })).toBeVisible();
  await expect(page.getByText(/Terjawab:/)).toBeVisible();
}

/** First available choice radiogroup on the page, if any. */
function choiceGroup(page: Page): Locator {
  return page
    .getByRole('radiogroup', { name: 'Pilihan jawaban' })
    .or(page.getByRole('radiogroup', { name: 'Pilihan benar atau salah' }));
}

/** Scan palette buttons "Soal 1", "Soal 2", … until a choice question shows. */
async function gotoFirstChoiceQuestion(page: Page): Promise<Locator> {
  const group = choiceGroup(page);
  for (let n = 1; n <= 12; n += 1) {
    const navButton = page.getByRole('button', {
      // "$" matters: a plain accessible name is exactly "Soal 6" (no trailing
      // space/paren), while "(terjawab)"/flagged suffixes follow answered ones.
      // The end anchor also keeps "Soal 1" from matching "Soal 10".
      name: new RegExp(`^Soal ${n}($|\\s|\\()`),
    });
    if ((await navButton.count()) === 0) break;
    await navButton.first().click();
    try {
      const firstOption = group.locator('button').first();
      await expect(firstOption).toBeVisible({ timeout: 1000 });
      return firstOption;
    } catch {
      // Flashcard / typing / matching question: no choice radiogroup. Keep scanning.
    }
  }
  throw new Error('No choice question (radiogroup) found in the first 12 practice questions');
}

function normalizeOptionText(raw: string): string {
  // Option buttons render "<position> <answer>", e.g. "1 a".
  return raw.replace(/\s+/g, ' ').trim().replace(/^\d+\s+/, '');
}

/** Answer the first choice option of the first choice question; return its answer text. */
async function answerFirstChoice(page: Page): Promise<string> {
  const firstOption = await gotoFirstChoiceQuestion(page);
  const chosenText = normalizeOptionText(await firstOption.innerText());
  await firstOption.click();
  await expect(page.getByText(/Terjawab:\s*1\//)).toBeVisible();
  await expect(page.getByText(/Jawaban Benar|Belum Tepat/)).toBeVisible();
  return chosenText;
}

test.describe('persistence', () => {
  test('a. smoke: lesson heading and stroke-order diagram are visible', async ({ page }) => {
    await page.goto(LESSON_PATH);

    await expect(
      page.getByRole('heading', { name: /Hiragana: baris/ }),
    ).toBeVisible();

    const diagram = page.getByRole('img', { name: /goresan/ }).first();
    await diagram.scrollIntoViewIfNeeded();
    await expect(diagram).toBeVisible();
  });

  test('b. resume after reload: answered choice stays answered', async ({ page }) => {
    await gotoPractice(page);
    const chosenText = await answerFirstChoice(page);

    await page.reload();

    // AttemptPage re-opens directly on the last-viewed question (the one
    // just answered), without any palette click: the instant-feedback
    // banner for the saved answer must be visible immediately, alongside
    // the answered counter and (when present) the aria-checked radio for
    // the chosen option.
    await expect(page.getByRole('heading', { name: /Latihan:/ })).toBeVisible();
    await expect(page.getByText(/Terjawab:\s*1\//)).toBeVisible();

    const feedback = page.getByText(/Jawaban Benar|Belum Tepat/);
    await expect(feedback).toBeVisible();

    const group = choiceGroup(page);
    await expect(group).toBeVisible();
    const checkedRadio = page
      .locator('[role="radio"][aria-checked="true"]')
      .filter({ hasText: chosenText });
    // Tolerant: a checked radio is the strongest signal, but the feedback
    // banner above (only shown for a complete saved response) also counts.
    // ".first()": when both are present the union resolves to 2 elements,
    // which would trip strict-mode for a plain toBeVisible().
    await expect(checkedRadio.or(feedback).first()).toBeVisible();
  });

  test('c. corrupt import is rejected and settings page stays functional', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: /Pengaturan/ })).toBeVisible();

    await page.locator('input[type="file"]').first().setInputFiles({
      name: 'corrupt.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{ bukan json', 'utf-8'),
    });

    const errorToast = page
      .getByRole('status')
      .filter({ hasText: /tidak dapat dibaca|tidak valid/i });
    await expect(errorToast).toBeVisible();

    await expect(page.getByRole('heading', { name: /Pengaturan/ })).toBeVisible();
  });

  test('d. quota exceeded while answering shows "Gagal menyimpan"', async ({ page }) => {
    // Remove IndexedDB before app boot so the hybrid backend degrades to
    // LocalStorage-only mode: that is the mode where a quota throw must
    // surface as an error instead of silently overflowing to IndexedDB.
    await page.addInitScript(() => {
      Object.defineProperty(window, 'indexedDB', { value: undefined, configurable: true });
    });
    await gotoPractice(page);
    const firstOption = await gotoFirstChoiceQuestion(page);

    // Only writes to keys containing "responses" (nihongo:responses) fail.
    await page.evaluate(() => {
      const originalSetItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function setItem(key: string, value: string) {
        if (key.includes('responses')) {
          throw new DOMException('QuotaExceededError', 'QuotaExceededError');
        }
        return originalSetItem.call(this, key, value);
      };
    });

    await firstOption.click();

    await expect(page.getByText(/Gagal menyimpan/).first()).toBeVisible();
  });

  test('e. two tabs: answering in one tab warns the other tab', async ({ page, context }) => {
    const pageB = await context.newPage();

    try {
      await gotoPractice(page);
      await gotoPractice(pageB);

      // Put both tabs on the first choice question before answering, so tab B
      // is already loaded when tab A writes (storage-event guard).
      await gotoFirstChoiceQuestion(page);
      await gotoFirstChoiceQuestion(pageB);

      const firstOption = choiceGroup(page).locator('button').first();
      await firstOption.click();
      await expect(page.getByText(/Terjawab:\s*1\//)).toBeVisible();

      const alertWithTabText = pageB.getByRole('alert').filter({ hasText: /tab lain/i });
      const reloadButton = pageB.getByRole('button', { name: /Muat ulang/i });
      // ".first()": the alert contains the reload button, so the union can
      // resolve to both elements and trip strict-mode otherwise.
      await expect(alertWithTabText.or(reloadButton).first()).toBeVisible({ timeout: 10_000 });
    } finally {
      await pageB.close();
    }
  });
});
