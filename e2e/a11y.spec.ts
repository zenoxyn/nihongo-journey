import { expect, test } from '@playwright/test';

test('skip link memindahkan fokus ke konten utama', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skipLink = page.getByRole('link', { name: 'Lewati ke konten' });
  await expect(skipLink).toBeVisible();
  await page.keyboard.press('Enter');
  const activeId = await page.evaluate(() => document.activeElement?.id ?? '');
  expect(activeId).toBe('konten-utama');
});

test('drawer mobile adalah dialog yang bisa ditutup dengan Escape', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const trigger = page.getByRole('button', { name: /menu/i }).first();
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Menu navigasi' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
});

test('flashcard tidak memiliki kontrol interaktif bersarang dan punya tombol balik', async ({
  page,
}) => {
  await page.goto('/lessons/LES-WS-002/flashcards');
  await expect(page.locator('button button')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /balik/i }).first()).toBeVisible();
});
