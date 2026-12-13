import { expect, test } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true });

const ROUTES = [
  '/',
  '/path',
  '/kana',
  '/dictionary',
  '/lessons/LES-WS-002',
  '/lessons/LES-KAN-001',
  '/kanji/KAN-013',
  '/review',
  '/practice',
  '/simulator',
  '/progress',
  '/settings',
];

test('tidak ada overflow horizontal di viewport HP kecil', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  for (const viewport of [
    { width: 360, height: 740 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    for (const route of ROUTES) {
      await page.goto(route);
      await expect(page.locator('#root')).not.toBeEmpty();
      const overflow = await page.evaluate(() => ({
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
      }));
      expect(
        overflow.scrollWidth,
        `${route} @${viewport.width}px scrollWidth=${overflow.scrollWidth} innerWidth=${overflow.innerWidth}`,
      ).toBeLessThanOrEqual(overflow.innerWidth + 1);
    }
  }
  expect(pageErrors).toEqual([]);
});

test('tap pada opsi jawaban bekerja di HP', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/lessons/LES-WS-002/practice');
  await expect(page.getByRole('heading', { name: /Latihan:/ })).toBeVisible();

  const group = page
    .getByRole('radiogroup', { name: 'Pilihan jawaban' })
    .or(page.getByRole('radiogroup', { name: 'Pilihan benar atau salah' }));

  // Scan palette for the first choice question (early ones are flashcards).
  let tapped = false;
  for (let n = 1; n <= 12 && !tapped; n += 1) {
    const navButton = page.getByRole('button', {
      name: new RegExp(`^Soal ${n}($|\\s|\\()`),
    });
    if ((await navButton.count()) === 0) break;
    await navButton.first().click();
    const firstOption = group.locator('button').first();
    if (await firstOption.isVisible().catch(() => false)) {
      const box = await firstOption.boundingBox();
      if (!box) throw new Error('Option has no bounding box to tap');
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      tapped = true;
    }
  }

  expect(tapped).toBe(true);
  await expect(page.getByText(/Terjawab:\s*1\//)).toBeVisible();
  await expect(page.getByText(/Jawaban Benar|Belum Tepat/)).toBeVisible();
});

test('TTS: tombol bicara punya judul yang jujur soal ketersediaan suara Jepang', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/kana');
  await expect(page.getByRole('heading', { name: /Tabel Hiragana/ })).toBeVisible();

  // Pilih karakter pertama agar panel detail (dengan SpeechButton) muncul.
  const kanaButton = page.getByRole('button', { name: /^あ/ }).first();
  await kanaButton.click();

  // Desktop panel also renders a (hidden on mobile) speech button; use the visible one.
  const speechButton = page.locator('button[data-testid^="tts-btn-"]:visible').first();
  await expect(speechButton).toBeVisible();
  const title = await speechButton.getAttribute('title');
  expect(title ?? '').toMatch(/Text-to-Speech|pelafalan|Suara bahasa Jepang/);
  expect(pageErrors).toEqual([]);
});
