import { expect, test, type Locator, type Page } from '@playwright/test';

const LESSON_ID = 'LES-WS-002';
const PRACTICE_PATH = `/lessons/${LESSON_ID}/practice`;

/**
 * Adapted from e2e/persistence.spec.ts: lesson practice for LES-WS-002
 * starts with flashcard questions that persist no response, so the first
 * question that actually saves an answer is the first choice question found
 * by scanning the "Soal N" palette. Choice options are buttons inside a
 * radiogroup labelled "Pilihan jawaban" (possibly suffixed with the prompt)
 * or "Pilihan benar atau salah" for true/false questions. In
 * lesson_practice the instant-feedback banner ("Jawaban Benar" /
 * "Belum Tepat") only appears for a saved answer, and clicking another
 * option overwrites that saved answer.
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
      name: new RegExp(`^Soal ${n}($|\\s|\\()`),
    });
    if ((await navButton.count()) === 0) break;
    await navButton.first().click();
    try {
      await expect(group.locator('button').first()).toBeVisible({ timeout: 1000 });
      return group;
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

/**
 * Try the options of the first choice question until the practice
 * instant-feedback banner shows "Belum Tepat" — that wrong answer is
 * persisted, which is exactly what the mistake notebook derives from.
 */
async function answerWrongChoice(page: Page): Promise<void> {
  const group = await gotoFirstChoiceQuestion(page);
  const options = group.locator('button');
  const count = await options.count();
  expect(count).toBeGreaterThan(1);

  for (let i = 0; i < count; i += 1) {
    await options.nth(i).click();
    await expect(page.getByText(/Jawaban Benar|Belum Tepat/).first()).toBeVisible();
    if (await page.getByText('Belum Tepat').isVisible()) return;
    // It was the correct option: clicking another option overwrites the
    // saved answer, so keep trying until a wrong one sticks.
  }
  throw new Error('Could not persist a wrong answer: every option was accepted as correct');
}

test.describe('mistake notebook (Buku Salah)', () => {
  test('wrong practice answer appears in /mistakes and a correct retry removes it', async ({
    page,
  }) => {
    await gotoPractice(page);
    await answerWrongChoice(page);
    await expect(page.getByText('Belum Tepat').first()).toBeVisible();

    await page.goto('/mistakes');

    await expect(page.getByRole('heading', { name: 'Buku Salah' })).toBeVisible();
    await expect(page.getByText(/Salah 1 kali/)).toBeVisible();
    await expect(page.getByText(/Jawabanmu:/)).toBeVisible();

    const correctLine = page.locator('p').filter({ hasText: 'Jawaban benar:' }).first();
    await expect(correctLine).toBeVisible();
    const correctText = (await correctLine.innerText())
      .replace(/^\s*Jawaban benar:\s*/, '')
      .trim();
    expect(correctText.length).toBeGreaterThan(0);

    await page.getByRole('button', { name: /Latihan ulang/ }).first().click();

    const group = choiceGroup(page);
    const options = group.locator('button');
    await expect(options.first()).toBeVisible();

    // Choose the option the Buku Salah card marked as the correct answer.
    let clickedByText = false;
    const optionCount = await options.count();
    for (let i = 0; i < optionCount; i += 1) {
      const optionText = normalizeOptionText(await options.nth(i).innerText());
      if (optionText === correctText) {
        await options.nth(i).click();
        clickedByText = true;
        break;
      }
    }
    if (!clickedByText) {
      // Fallback: try options until the item leaves the list.
      for (let i = 0; i < optionCount; i += 1) {
        await options.nth(i).click();
        try {
          await expect(page.getByText(/Tidak ada kesalahan/).first()).toBeVisible({
            timeout: 1500,
          });
          break;
        } catch {
          // Wrong retry (item stays): keep trying the remaining options.
        }
      }
    }

    await expect(page.getByText(/Tidak ada kesalahan/).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Latihan ulang/ })).toHaveCount(0);
  });

  test('empty state is friendly and links to practice', async ({ page }) => {
    await page.goto('/');

    // Desktop sidebar link (first matching link in DOM order).
    await page.getByRole('link', { name: 'Buku Salah' }).first().click();

    await expect(page).toHaveURL(/\/mistakes$/);
    await expect(page.getByRole('heading', { name: 'Buku Salah' })).toBeVisible();
    await expect(page.getByText(/Tidak ada kesalahan/).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Latihan/ }).first()).toBeVisible();
  });
});
