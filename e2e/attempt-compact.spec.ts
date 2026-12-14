import { expect, test, type Locator, type Page } from '@playwright/test';

const LESSON_ID = 'LES-WS-002';
const EVALUATION_PATH = `/lessons/${LESSON_ID}/evaluation`;
const PRACTICE_PATH = `/lessons/${LESSON_ID}/practice`;
const DESKTOP_VIEWPORT = { width: 1280, height: 720 };
const MOBILE_VIEWPORT = { width: 390, height: 844 };

/**
 * Compact-attempt proof (audit/attempt-compact-plan.md §3-4):
 * - The first multiple-choice question of LES-WS-002 is found by scanning
 *   the question palette ("Soal N"), the same way persistence.spec.ts does,
 *   because practice starts with flashcards before the first choice question.
 * - Palette buttons are activated with a DOM click instead of
 *   Playwright's locator.click(): on mobile the palette sits far below the
 *   fold, so a locator click would auto-scroll the page and destroy the
 *   very thing under test (scrollY === 0). A DOM click navigates the
 *   attempt without scrolling; the Next button itself is then measured
 *   with boundingBox() BEFORE any click/tap on it, so nothing in this spec
 *   scrolls it into view (no mouse.wheel, no scrollIntoView).
 * - The Next button must lie fully inside the viewport at scrollY === 0,
 *   and tapping/clicking it must move the active question (the palette
 *   tile carrying aria-current="step" changes).
 */

/** First available choice radiogroup on the page, if any. */
function choiceGroup(page: Page): Locator {
  return page
    .getByRole('radiogroup', { name: 'Pilihan jawaban' })
    .or(page.getByRole('radiogroup', { name: 'Pilihan benar atau salah' }));
}

/**
 * Scan palette buttons "Soal 1", "Soal 2", … until a choice question shows.
 * Returns the display number of that first choice question.
 */
async function gotoFirstChoiceQuestion(page: Page): Promise<number> {
  const group = choiceGroup(page);
  for (let n = 1; n <= 12; n += 1) {
    const navButton = page.getByRole('button', {
      // "$" matters: a plain accessible name is exactly "Soal 6" (no trailing
      // space/paren), while "(terjawab)"/flagged suffixes follow answered ones.
      // The end anchor also keeps "Soal 1" from matching "Soal 10".
      name: new RegExp(`^Soal ${n}($|\\s|\\()`),
    });
    if ((await navButton.count()) === 0) break;
    // DOM click: navigates without scrolling the page (see header comment).
    await navButton.first().evaluate((el) => (el as HTMLElement).click());
    try {
      const firstOption = group.locator('button').first();
      await expect(firstOption).toBeVisible({ timeout: 1000 });
      return n;
    } catch {
      // Flashcard / typing / matching question: no choice radiogroup. Keep scanning.
    }
  }
  throw new Error('No choice question (radiogroup) found in the first 12 questions');
}

/**
 * Assert (without any preceding click on the button, so Playwright cannot
 * auto-scroll it into view) that Berikutnya is fully inside the viewport
 * while the page is still at scrollY === 0. Returns the bounding box.
 */
async function expectNextFullyInViewportAtTop(
  page: Page,
  viewportHeight: number,
  label: string,
) {
  const scrollY = await page.evaluate(() => window.scrollY);
  expect(scrollY, `${label}: page must still be at scrollY 0 when measured`).toBe(0);

  const nextBtn = page.getByTestId('next-question-btn');
  await expect(nextBtn).toBeVisible();
  // Re-check scrollY after the visibility wait: toBeVisible must not have
  // scrolled either (it never does, but the measurement below is only
  // meaningful at the top of the page).
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  const box = await nextBtn.boundingBox();
  expect(box, `${label}: Berikutnya must have a bounding box`).not.toBeNull();
  console.log(
    `attempt-compact ${label} boundingBox=${JSON.stringify(box)} viewportHeight=${viewportHeight} scrollY=${scrollY}`,
  );
  expect(box!.y, `${label}: Berikutnya top must be >= 0`).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height, `${label}: Berikutnya bottom must be <= viewport height`).toBeLessThanOrEqual(
    viewportHeight,
  );
  return box!;
}

/** Assert the palette tile for display number `n` carries aria-current="step". */
async function expectActivePaletteTile(page: Page, n: number): Promise<void> {
  const tile = page.getByTestId(`nav-question-${n}`);
  await expect
    .poll(async () => tile.getAttribute('aria-current'), {
      message: `palette tile Soal ${n} should be the active step`,
    })
    .toBe('step');
}

test.describe('attempt compact navigation', () => {
  test('desktop 1280x720: Berikutnya fully in viewport at scrollY 0 on evaluation, header < 170px', async ({
    page,
  }) => {
    await page.setViewportSize(DESKTOP_VIEWPORT);

    await page.goto(EVALUATION_PATH);
    await expect(page.getByRole('heading', { name: /Evaluasi:/ })).toBeVisible();
    await expect(page.getByText(/Terjawab:/)).toBeVisible();

    const displayNumber = await gotoFirstChoiceQuestion(page);
    await expectActivePaletteTile(page, displayNumber);

    // Compact assessment header: < 170px tall on desktop.
    const header = page.locator('header').filter({ hasText: 'EVAL-LES-WS-002' });
    const headerBox = await header.boundingBox();
    expect(headerBox, 'assessment header must have a bounding box').not.toBeNull();
    console.log(`attempt-compact desktop header boundingBox=${JSON.stringify(headerBox)}`);
    expect(headerBox!.height).toBeLessThan(170);

    // The core proof: measure BEFORE clicking Berikutnya. No wheel/scroll
    // calls anywhere in this spec, and the button is already visible, so
    // the click below does not need to scroll either.
    await expectNextFullyInViewportAtTop(page, DESKTOP_VIEWPORT.height, 'desktop');

    await page.getByTestId('next-question-btn').click();

    // Active question moved to the next palette tile.
    await expectActivePaletteTile(page, displayNumber + 1);
    const previousTile = page.getByTestId(`nav-question-${displayNumber}`);
    await expect
      .poll(async () => previousTile.getAttribute('aria-current'))
      .toBeNull();
  });

  test('desktop short viewport 1280x420: sticky bar is pulled into view at scrollY 0', async ({
    page,
  }) => {
    // Same evaluation question, but a viewport shorter than the natural
    // position of the nav bar: on the 720p layout its bottom sits at
    // ~518px, i.e. below this fold. The sticky bottom-4 bar must shift it
    // up within its column so it is fully visible without any scroll.
    const shortViewport = { width: 1280, height: 420 };
    await page.setViewportSize(shortViewport);

    await page.goto(EVALUATION_PATH);
    await expect(page.getByRole('heading', { name: /Evaluasi:/ })).toBeVisible();
    await expect(page.getByText(/Terjawab:/)).toBeVisible();

    const displayNumber = await gotoFirstChoiceQuestion(page);
    await expectActivePaletteTile(page, displayNumber);

    await expectNextFullyInViewportAtTop(page, shortViewport.height, 'desktop-short');

    await page.getByTestId('next-question-btn').click();
    await expectActivePaletteTile(page, displayNumber + 1);
  });

  test.describe('mobile', () => {
    test.use({ viewport: MOBILE_VIEWPORT, hasTouch: true });

    test('mobile 390x844: Berikutnya fully in viewport at scrollY 0 on practice, tap moves question', async ({
      page,
    }) => {
      await page.goto(PRACTICE_PATH);
      await expect(page.getByRole('heading', { name: /Latihan:/ })).toBeVisible();
      await expect(page.getByText(/Terjawab:/)).toBeVisible();

      const displayNumber = await gotoFirstChoiceQuestion(page);
      await expectActivePaletteTile(page, displayNumber);

      // Measure BEFORE tapping; page must still be at scrollY 0 (the
      // palette scan above uses DOM clicks specifically to keep it there).
      const box = await expectNextFullyInViewportAtTop(
        page,
        MOBILE_VIEWPORT.height,
        'mobile',
      );

      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);

      await expectActivePaletteTile(page, displayNumber + 1);
      const previousTile = page.getByTestId(`nav-question-${displayNumber}`);
      await expect
        .poll(async () => previousTile.getAttribute('aria-current'))
        .toBeNull();
    });
  });
});
