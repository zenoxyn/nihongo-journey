import { expect, test } from '@playwright/test';

test.describe('tes penempatan (/placement)', () => {
  test('new learners see the placement promo on the dashboard and can start the test', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.getByTestId('placement-promo')).toBeVisible({ timeout: 15_000 });
    await page.getByTestId('placement-promo').getByRole('link', { name: /Mulai Tes/ }).click();

    await expect(page).toHaveURL(/\/placement$/);
    await expect(
      page.getByRole('heading', { name: /Tes Penempatan/ })
    ).toBeVisible({ timeout: 15_000 });

    await page.getByTestId('placement-start-btn').click();
    await expect(page.getByTestId('placement-progress')).toContainText(/Soal 1 dari \d+/, {
      timeout: 30_000,
    });
  });

  test('practice hub links to the placement test', async ({ page }) => {
    await page.goto('/practice');
    await expect(page.getByRole('link', { name: /Tes Penempatan/ }).first()).toBeVisible({
      timeout: 15_000,
    });
  });
});
