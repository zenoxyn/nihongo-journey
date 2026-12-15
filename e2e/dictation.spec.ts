import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

// Read via fs: a static JSON import would need an import attribute under Node ESM.
const listeningScriptsJson = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'src/data/datasets/questions/listening-scripts.json'),
    'utf8',
  ),
) as unknown;

// Expectation is read from the data itself: LST-001, lines[0].japanese
// (currently 'おばあさん', a single-line script).
const firstScript = (listeningScriptsJson as unknown as Array<{
  contentKey: string;
  title: string;
  lines: Array<{ japanese: string }>;
}>).find((script) => script.contentKey === 'LST-001');
if (!firstScript || firstScript.lines.length === 0) {
  throw new Error('LST-001 with at least one line not found in listening-scripts.json');
}
const FIRST_TARGET = firstScript.lines[0].japanese;
const FIRST_TITLE = firstScript.title;

test.describe('latihan dengar (dictation + shadowing)', () => {
  test('correct dictation answer shows Benar and score; recorder failure is handled gracefully', async ({
    page,
  }) => {
    // Enter via the sidebar nav link registered for /dictation.
    await page.goto('/');
    await page.getByRole('link', { name: 'Latihan Mendengar dan Menulis' }).first().click();
    await expect(page).toHaveURL(/\/dictation$/);
    await expect(page.getByRole('heading', { name: 'Latihan Dengar' })).toBeVisible();

    // Script list shows the first script (title + lesson) from the registry,
    // loaded lazily via loadPassages().
    await expect(page.getByRole('button', { name: new RegExp(`Pilih ${FIRST_TITLE}`) }).first()).toBeVisible();
    await page.getByRole('button', { name: new RegExp(`Pilih ${FIRST_TITLE}`) }).first().click();

    const firstInput = page.getByLabel('Tuliskan kalimat 1', { exact: true });
    await expect(firstInput).toBeVisible();

    // Before checking, the answer key is not shown as visible text.
    await expect(page.getByText(FIRST_TARGET, { exact: true })).toHaveCount(0);

    await firstInput.fill(FIRST_TARGET);
    await page.getByRole('button', { name: 'Periksa', exact: true }).click();

    await expect(page.getByText('Benar', { exact: true })).toBeVisible();
    await expect(page.getByText('Skor: 1/1')).toBeVisible();
    // The correct text is revealed only after checking.
    await expect(page.getByText(/Jawaban benar:/)).toBeVisible();
    await expect(page.getByText(FIRST_TARGET, { exact: true }).first()).toBeVisible();

    // Shadowing: clicking record must never crash the page. In headless
    // Chromium getUserMedia typically fails (no microphone device), so we
    // expect the friendly error message when it does; if a fake device
    // happens to grant access, assert only that recording started and can
    // be stopped — never that a recording succeeded end to end.
    await page.getByRole('button', { name: /Rekam suaramu/ }).first().click();
    const recordingError = page.getByText(
      /Izin mikrofon|tidak mendukung perekaman|Perekaman suara gagal/
    );
    const stopButton = page.getByRole('button', { name: /Berhenti merekam/ });
    await expect(recordingError.or(stopButton)).toBeVisible({ timeout: 10_000 });
    if (await stopButton.isVisible()) {
      await stopButton.click();
      await expect(stopButton).toHaveCount(0);
    } else {
      await expect(recordingError.first()).toBeVisible();
    }
    // Page is still alive and usable after the recorder outcome.
    await expect(page.getByRole('heading', { name: 'Latihan Dengar' })).toBeVisible();
    await expect(firstInput).toBeVisible();
  });

  test('wrong dictation answer shows Salah, score 0/1, and the correct text', async ({ page }) => {
    await page.goto('/dictation');
    await expect(page.getByRole('heading', { name: 'Latihan Dengar' })).toBeVisible();
    await page.getByRole('button', { name: new RegExp(`Pilih ${FIRST_TITLE}`) }).first().click();

    const firstInput = page.getByLabel('Tuliskan kalimat 1', { exact: true });
    await expect(firstInput).toBeVisible();
    await firstInput.fill('これはちがいます');
    await page.getByRole('button', { name: 'Periksa', exact: true }).click();

    await expect(page.getByText('Salah', { exact: true })).toBeVisible();
    await expect(page.getByText('Skor: 0/1')).toBeVisible();
    await expect(page.getByText(FIRST_TARGET, { exact: true }).first()).toBeVisible();
  });
});
