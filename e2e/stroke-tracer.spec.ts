import { expect, test } from '@playwright/test';

test('latihan menulis kana: tombol membuka tracer dan progres goresan terlihat', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/kana');
  await expect(page.getByRole('heading', { name: /Tabel Hiragana/ })).toBeVisible();

  // あ has 3 strokes in stroke-order.json.
  await page.getByRole('button', { name: /^あ/ }).first().click();

  // Desktop and mobile panels both exist in the DOM; the desktop one is
  // first and is the visible one at this viewport.
  await page.getByRole('button', { name: 'Latihan menulis' }).first().click();

  await expect(page.getByText('Goresan 1 dari 3').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ulangi goresan' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lewati goresan ini' }).first()).toBeVisible();

  // Skipping advances to the next stroke without requiring a drawing.
  await page.getByRole('button', { name: 'Lewati goresan ini' }).first().click();
  await expect(page.getByText('Goresan 2 dari 3').first()).toBeVisible();

  expect(pageErrors).toEqual([]);
});

test('latihan menulis kanji 駅 (KAN-013): tracer tampil di bawah diagram', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/kanji/KAN-013');
  await expect(page.getByText('Urutan Goresan', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Latihan menulis' }).click();

  // 駅 has 14 strokes in stroke-order.json.
  await expect(page.getByText('Goresan 1 dari 14')).toBeVisible();

  await page.getByRole('button', { name: 'Lewati goresan ini' }).click();
  await expect(page.getByText('Goresan 2 dari 14')).toBeVisible();

  expect(pageErrors).toEqual([]);
});
