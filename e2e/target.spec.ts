import { expect, test } from '@playwright/test';

/** Local (browser-timezone) calendar date `days` from today, as yyyy-mm-dd. */
function plusDaysIso(days: number): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const month = String(target.getMonth() + 1).padStart(2, '0');
  const day = String(target.getDate()).padStart(2, '0');
  return `${target.getFullYear()}-${month}-${day}`;
}

test.describe('target N5 dashboard & Anki export', () => {
  test('tanggal target yang disimpan tampil sebagai hitung mundur kompak di dashboard dan detail di Progres', async ({
    page,
  }) => {
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: /Pengaturan/ })).toBeVisible();

    const dateInput = page.getByLabel('Tanggal target ujian JLPT');
    await expect(dateInput).toBeVisible();
    await dateInput.fill(plusDaysIso(30));
    await page.getByTestId('target-date-save').click();
    await expect(
      page.getByRole('status').filter({ hasText: /Tanggal target ujian disimpan/ })
    ).toBeVisible();

    await page.goto('/');
    // Profil baru: hanya chip countdown kompak di dashboard, bukan kartu Target lengkap.
    // Exact day count depends on the runner timezone vs. the app timezone
    // (Asia/Jakarta default), so assert the countdown wording, not "30".
    await expect(page.getByText(/\d+ hari lagi/)).toBeVisible();

    await page.goto('/progress');
    const targetSection = page
      .locator('section')
      .filter({ has: page.getByRole('heading', { name: 'Target N5' }) });
    await expect(targetSection).toBeVisible();
    await expect(targetSection.getByText(/\d+ hari lagi/)).toBeVisible();
    await expect(targetSection.getByText(/Kosakata yang sedang diulang/)).toBeVisible();
  });

  test('Unduh Anki (CSV) pada profil kosong mengunduh CSV berisi header saja', async ({
    page,
  }) => {
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: /Pengaturan/ })).toBeVisible();

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Unduh Anki (CSV)' }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/^nihongo-anki-\d{8}\.csv$/);
    await expect(
      page.getByRole('status').filter({ hasText: /Belum ada kartu pengulangan/ })
    ).toBeVisible();
  });
});
