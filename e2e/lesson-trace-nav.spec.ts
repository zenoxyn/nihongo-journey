import { expect, test } from '@playwright/test';

test('dari lesson WS-002: Latihan menulis あ membuka /kana terpilih dengan tracer dan tombol kembali', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/lessons/LES-WS-002');
  await expect(page.getByRole('heading', { name: 'Materi Terkait & Kartu Pengulangan' })).toBeVisible();

  // Kartu pertama di seksi Materi Terkait adalah あ (CHR-HIR-001).
  const related = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: /Materi Terkait/ }) });
  // Seksi collapsible: buka toggle sebelum mencari tautan kartu.
  // Nama berubah menjadi "Sembunyikan" setelah dibuka; cocokkan kedua label.
  const toggle = related.getByRole('button', { name: /Lihat materi terkait|Sembunyikan/ });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await related.getByRole('link', { name: 'Latihan menulis' }).first().click();

  await expect(page).toHaveURL(
    /\/kana\?script=hiragana&char=CHR-HIR-001&from=%2Flessons%2FLES-WS-002&trace=1/,
  );

  // Panel desktop menampilkan あ yang terpilih dan tracer sudah terbuka
  // (あ memiliki 3 goresan).
  await expect(page.locator('aside').getByText('あ', { exact: true })).toBeVisible();
  await expect(page.getByText('Goresan 1 dari 3').first()).toBeVisible();

  const back = page.getByRole('link', { name: /Kembali ke pelajaran/ }).first();
  await expect(back).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(/\/lessons\/LES-WS-002$/);

  expect(pageErrors).toEqual([]);
});

test('dari lesson KAN-001: Latihan menulis kanji pertama membuka tracer dan link kembali', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/lessons/LES-KAN-001');
  await expect(page.getByRole('heading', { name: /Materi Terkait/ })).toBeVisible();

  // Kartu pertama di seksi Materi Terkait adalah KAN-001 (一, 1 goresan).
  const related = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: /Materi Terkait/ }) });
  // Seksi collapsible: buka toggle sebelum mencari tautan kartu.
  // Nama berubah menjadi "Sembunyikan" setelah dibuka; cocokkan kedua label.
  const toggle = related.getByRole('button', { name: /Lihat materi terkait|Sembunyikan/ });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await related.getByRole('link', { name: 'Latihan menulis' }).first().click();

  await expect(page).toHaveURL(
    /\/kanji\/KAN-001\?trace=1&from=%2Flessons%2FLES-KAN-001/,
  );
  await expect(page.getByText('Goresan 1 dari 1')).toBeVisible();

  const back = page.getByRole('link', { name: /Kembali ke pelajaran/ });
  await expect(back).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(/\/lessons\/LES-KAN-001$/);

  expect(pageErrors).toEqual([]);
});

test('tanpa param: /kana polos tetap seperti semula (tidak ada tombol kembali)', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/kana');
  await expect(page.getByRole('heading', { name: /Tabel Hiragana/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Kembali ke pelajaran/ })).toHaveCount(0);

  // Tanpa deep-link tidak ada karakter terpilih / tracer terbuka otomatis.
  await expect(page.getByText('Goresan 1 dari')).toHaveCount(0);

  expect(pageErrors).toEqual([]);
});
