import { expect, test } from '@playwright/test';

test('level menulis terlihat dan bisa diulang dari level 1 (kana)', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'nihongo:writingProgress',
      JSON.stringify({
        'あ': { level: 3, attempts: 5, passes: 2, consecutiveFails: 0, lastPracticedAt: '2026-11-20T01:00:00.000Z' },
      }),
    );
  });
  await page.goto('/kana?script=hiragana&char=CHR-HIR-001&trace=1');
  await expect(page.getByText('Level menulis: 3 dari 4').filter({ visible: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ulangi dari level 1' }).filter({ visible: true }).click();
  await expect(page.getByText('Level menulis: 1 dari 4').filter({ visible: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ulangi dari level 1' })).toHaveCount(0);
});

test('level menulis terlihat dan bisa diulang dari level 1 (kanji)', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'nihongo:writingProgress',
      JSON.stringify({
        '水': { level: 2, attempts: 3, passes: 1, consecutiveFails: 0, lastPracticedAt: '2026-11-20T01:00:00.000Z' },
      }),
    );
  });
  await page.goto('/kanji/KAN-006');
  await expect(page.getByText('Level menulis: 2 dari 4')).toBeVisible();
  await page.getByRole('button', { name: 'Ulangi dari level 1' }).click();
  await expect(page.getByText('Level menulis: 1 dari 4')).toBeVisible();
});
