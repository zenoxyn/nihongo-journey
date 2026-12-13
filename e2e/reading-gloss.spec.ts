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
