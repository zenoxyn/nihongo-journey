import { expect, test } from '@playwright/test';

const scrollY = (page: import('@playwright/test').Page) =>
  page.evaluate(() => window.scrollY);

test('pelajaran discroll ke Materi Terkait → Latihan menulis あ: /kana di atas; Kembali ke pelajaran memulihkan posisi seksi', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/lessons/LES-WS-002');
  const related = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: /Materi Terkait/ }) });
  await expect(related).toBeVisible();

  // Posisi awal setara pengguna yang sudah men-scroll jauh ke seksi bawah.
  await related.scrollIntoViewIfNeeded();
  await expect
    .poll(() => scrollY(page), { timeout: 5_000 })
    .toBeGreaterThan(0);

  // Seksi Materi Terkait kini collapsible (default tertutup): buka toggle
  // di dalam seksi yang sama sebelum mengklik tautan.
  // Nama berubah menjadi "Sembunyikan" setelah dibuka; cocokkan kedua label.
  const toggle = related.getByRole('button', { name: /Lihat materi terkait|Sembunyikan/ });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');

  // Kartu pertama di seksi Materi Terkait adalah あ (CHR-HIR-001).
  await related.getByRole('link', { name: 'Latihan menulis' }).first().click();

  await expect(page).toHaveURL(
    /\/kana\?script=hiragana&char=CHR-HIR-001&from=%2Flessons%2FLES-WS-002&trace=1/,
  );
  await expect(page.getByRole('heading', { name: /Tabel Hiragana/ })).toBeVisible();
  await expect
    .poll(() => scrollY(page), { timeout: 5_000 })
    .toBe(0);

  await page.getByRole('link', { name: /Kembali ke pelajaran/ }).first().click();

  await expect(page).toHaveURL(/\/lessons\/LES-WS-002$/);
  await expect(page.getByRole('heading', { name: /Materi Terkait/ })).toBeVisible();
  // Link kembali adalah PUSH ke pathname lesson yang sama: posisi seksi
  // pulih (bukan ke atas). Poll memberi toleransi chunk lazy + layout effect.
  await expect
    .poll(() => scrollY(page), { timeout: 5_000 })
    .toBeGreaterThan(0);

  expect(pageErrors).toEqual([]);
});

test('dari bawah home, link sidebar ke /path mendarat di atas', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/');
  // Tunggu Dashboard lazy selesai dimuat sebelum scroll — fallback
  // Suspense masih pendek sehingga scroll ke bawah belum bermakna.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  await page.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
  });
  await expect
    .poll(() => scrollY(page), { timeout: 5_000 })
    .toBeGreaterThan(0);

  // Desktop sidebar (viewport Desktop Chrome >= lg).
  await page.locator('aside').getByRole('link', { name: /Jalur Belajar/ }).click();

  await expect(page).toHaveURL(/\/path$/);
  await expect
    .poll(() => scrollY(page), { timeout: 5_000 })
    .toBe(0);

  expect(pageErrors).toEqual([]);
});
