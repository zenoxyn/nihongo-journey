import { expect, test } from '@playwright/test';

test.describe('reading gloss (WS8)', () => {
  test('clicking the first glossed word on LES-RDG-001 shows its meaning inline', async ({
    page,
  }) => {
    await page.goto('/lessons/LES-RDG-001');

    const glossButton = page.locator('button[data-gloss-surface]').first();
    await expect(glossButton).toBeVisible();
    const surface = await glossButton.getAttribute('data-gloss-surface');
    expect(surface).toBeTruthy();

    await glossButton.click();

    const panel = page.locator('[data-gloss-panel="true"]');
    await expect(panel).toBeVisible();
    await expect(panel).toContainText(surface ?? '');
    // Exactly one gloss is active at a time.
    await expect(panel).toHaveCount(1);
  });

  test('furigana renders above glossed words and can be turned off in Settings', async ({
    page,
  }) => {
    await page.goto('/lessons/LES-RDG-001');

    // Default on: glossed words carry their kana reading in <ruby><rt>.
    const reading = page.locator('ruby rt').first();
    await expect(reading).toBeVisible();
    expect(((await reading.innerText()) ?? '').trim().length).toBeGreaterThan(0);

    await page.goto('/settings');
    await page.getByRole('checkbox', { name: /Tampilkan Furigana/ }).uncheck();

    await page.goto('/lessons/LES-RDG-001');
    await expect(page.locator('button[data-gloss-surface]').first()).toBeVisible();
    await expect(page.locator('ruby rt')).toHaveCount(0);
  });

  test('new WS8 passages render at the end of the lesson after scrolling', async ({ page }) => {
    await page.goto('/lessons/LES-RDG-001');

    const newTitle = page.getByText('Tanda di sekolah', { exact: true }).first();
    await newTitle.scrollIntoViewIfNeeded();
    await expect(newTitle).toBeVisible();

    const newContent = page
      .getByText('Ruang kelas / Perpustakaan / Kantor administrasi')
      .first();
    await newContent.scrollIntoViewIfNeeded();
    await expect(newContent).toBeVisible();

    await expect(page.getByText('Tanda di kota', { exact: true }).first()).toBeVisible();
  });
});
