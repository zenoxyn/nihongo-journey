import { expect, test } from '@playwright/test';

/**
 * WS16 — printable grammar cheat sheet at /grammar/cheat-sheet.
 * NOTE: the route itself is registered in App.tsx by a parallel agent
 * (WS11/supervisor integration); this spec only covers the page content.
 */
test.describe('cheat sheet grammar (WS16)', () => {
  test('cheat sheet page shows its title, first pattern, an example, and the print button', async ({
    page,
  }) => {
    await page.goto('/grammar/cheat-sheet');

    await expect(
      page.getByRole('heading', { name: 'Ringkasan Tata Bahasa' }),
    ).toBeVisible();

    // First pattern in the registry (GRA-001) renders with structure + example.
    const firstItem = page.locator('.cheat-sheet-item').first();
    await expect(firstItem).toBeVisible();
    await expect(firstItem).toContainText('GRA-001');
    await expect(firstItem).toContainText('私は毎朝パンを食べます');

    const printButton = page.getByRole('button', { name: /Cetak/ });
    await expect(printButton).toBeVisible();
    await expect(printButton).toHaveClass(/no-print/);
  });

  test('grammar page links to the cheat sheet', async ({ page }) => {
    await page.goto('/grammar');

    const link = page.getByRole('link', { name: /Ringkasan Tata Bahasa/ }).first();
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', '/grammar/cheat-sheet');
  });
});
