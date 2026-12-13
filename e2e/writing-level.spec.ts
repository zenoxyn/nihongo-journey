import { expect, test } from '@playwright/test';

test('pemilih level: loncat ke 4 menghilangkan panduan, kembali ke 1 memulihkannya (kana)', async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'nihongo:writingProgress',
      JSON.stringify({
        'あ': { level: 3, attempts: 5, passes: 2, consecutiveFails: 0, lastPracticedAt: '2026-11-20T01:00:00.000Z' },
      }),
    );
  });
  await page.goto('/kana?script=hiragana&char=CHR-HIR-001&trace=1');

  const picker = page
    .getByRole('group', { name: 'Pilih level menulis' })
    .filter({ visible: true });
  await expect(picker.getByRole('button', { name: 'Level menulis 3 dari 4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Jump straight to level 4 (blank writing): no guide path may remain.
  await picker.getByRole('button', { name: 'Level menulis 4 dari 4', exact: true }).click();
  await expect(picker.getByRole('button', { name: 'Level menulis 4 dari 4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  const tracerSvg = page.locator('svg[aria-label^="Area latihan menulis"]:visible');
  await expect(tracerSvg.locator('path')).toHaveCount(0);

  // Back down to level 1: the faint guide path returns.
  await picker.getByRole('button', { name: 'Level menulis 1 dari 4', exact: true }).click();
  await expect(picker.getByRole('button', { name: 'Level menulis 1 dari 4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(tracerSvg.locator('path[opacity="0.25"]')).toHaveCount(1);
});

test('pemilih level di halaman kanji', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'nihongo:writingProgress',
      JSON.stringify({
        '水': { level: 2, attempts: 3, passes: 1, consecutiveFails: 0, lastPracticedAt: '2026-11-20T01:00:00.000Z' },
      }),
    );
  });
  await page.goto('/kanji/KAN-006');
  const picker = page.getByRole('group', { name: 'Pilih level menulis' });
  await expect(picker.getByRole('button', { name: 'Level menulis 2 dari 4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await picker.getByRole('button', { name: 'Level menulis 1 dari 4', exact: true }).click();
  await expect(picker.getByRole('button', { name: 'Level menulis 1 dari 4', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
