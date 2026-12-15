import { expect, test, type Page } from '@playwright/test';

/**
 * Spec perilaku baru plan audit/mobile-simplicity-plan.md §8.3 no. 1–8.
 * Profil baru = context bersih tanpa seed localStorage (kecuali kasus tema).
 * CTA hero dashboard tidak punya testid; ditemukan lewat link di section
 * hero pertama yang teksnya berisi label aksi tema
 * (default "Buka Pelajaran #n", rpg "Mulai Quest #n", travel "Berangkat ke #n").
 */

const HERO_CTA_NAME = /Buka Pelajaran|Mulai Quest|Berangkat ke|Mulai belajar/;

function heroCta(page: Page) {
  return page.locator('section').first().getByRole('link', { name: HERO_CTA_NAME });
}

function trackPageErrors(page: Page): string[] {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  return pageErrors;
}

async function expectHeroCtaInViewport(
  page: Page,
  viewport: { width: number; height: number },
) {
  // Tunggu hero selesai dimuat (Dashboard lazy) sebelum ukur boundingBox.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const cta = heroCta(page);
  await expect(cta).toBeVisible();

  const scrollY = await page.evaluate(() => window.scrollY);
  expect(scrollY).toBe(0);

  const box = await cta.boundingBox();
  expect(box, 'hero CTA boundingBox').not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height + 1);
  return cta;
}

async function expectNewProfileDashboard(page: Page) {
  await expect(page.getByTestId('study-stats-card')).toHaveCount(0);
  await expect(page.getByTestId('backup-reminder')).toHaveCount(0);
  await expect(page.getByText(/Akses Cepat/)).toHaveCount(0);
}

/** Local (browser-timezone) calendar date `days` from today, as yyyy-mm-dd. */
function plusDaysIso(days: number): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const month = String(target.getMonth() + 1).padStart(2, '0');
  const day = String(target.getDate()).padStart(2, '0');
  return `${target.getFullYear()}-${month}-${day}`;
}

// --- Kasus 1: profil baru 390×844 -------------------------------------------

test('1: profil baru di 390x844 — CTA hero terlihat tanpa scroll, tanpa kartu statistik/banner/Akses Cepat', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page);
  const viewport = { width: 390, height: 844 };
  await page.setViewportSize(viewport);

  await page.goto('/');
  await expectHeroCtaInViewport(page, viewport);
  await expectNewProfileDashboard(page);

  expect(pageErrors).toEqual([]);
});

// --- Kasus 2: profil baru 360×740 & 1280×720 --------------------------------

test('2: profil baru di 360x740 dan 1280x720 — CTA hero terlihat tanpa scroll, tanpa overflow horizontal', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page);

  for (const viewport of [
    { width: 360, height: 740 },
    { width: 1280, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/');
    await expectHeroCtaInViewport(page, viewport);
    await expectNewProfileDashboard(page);

    const overflow = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(
      overflow.scrollWidth,
      `@${viewport.width}x${viewport.height} scrollWidth=${overflow.scrollWidth} innerWidth=${overflow.innerWidth}`,
    ).toBeLessThanOrEqual(overflow.innerWidth + 1);
  }

  expect(pageErrors).toEqual([]);
});

// --- Kasus 3: bottom nav mobile ---------------------------------------------

test('3: bottom nav 390x844 berlabel Beranda/Jalur/Review/Kamus/Lainnya; Kamus dan CTA hero menavigasi dengan benar', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  const bottomNav = page.getByRole('navigation', { name: 'Navigasi bawah' });
  await expect(bottomNav).toBeVisible();

  const labels = await bottomNav.evaluate((el) =>
    Array.from(el.querySelectorAll('a, button')).map((node) =>
      (node.textContent ?? '').replace(/\s+/g, ' ').trim(),
    ),
  );
  expect(labels).toEqual(['Beranda', 'Jalur', 'Review', 'Kamus', 'Lainnya']);

  await bottomNav.getByRole('link', { name: 'Kamus' }).click();
  await expect(page).toHaveURL(/\/dictionary$/);

  await page.goto('/');
  const cta = await expectHeroCtaInViewport(page, { width: 390, height: 844 });
  await cta.click();
  await expect(page).toHaveURL(/\/lessons\/[^/]+$/);

  expect(pageErrors).toEqual([]);
});

// --- Kasus 4: tanggal target profil baru ------------------------------------

test('4: tanggal target tampil sebagai countdown di dashboard; cakupan hanya di /progress', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: /Pengaturan/ })).toBeVisible();

  const dateInput = page.getByLabel('Tanggal target ujian JLPT');
  await expect(dateInput).toBeVisible();
  await dateInput.fill(plusDaysIso(30));
  await page.getByTestId('target-date-save').click();
  await expect(
    page.getByRole('status').filter({ hasText: /Tanggal target ujian disimpan/ }),
  ).toBeVisible();

  await page.goto('/');
  await expect(page.getByText(/\d+ hari lagi/)).toBeVisible();
  await expect(page.getByText(/Kosakata yang sedang diulang/)).toHaveCount(0);

  await page.goto('/progress');
  await expect(page.getByText(/Kosakata yang sedang diulang/)).toBeVisible();

  expect(pageErrors).toEqual([]);
});

// --- Kasus 5: CTA sticky lesson ---------------------------------------------

test('5: CTA sticky lesson terlihat di atas bottom nav pada scrollY 0; klik mengubah CTA menjadi evaluasi', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page);
  const viewport = { width: 390, height: 844 };
  await page.setViewportSize(viewport);

  await page.goto('/lessons/LES-WS-002');
  const cta = page.getByTestId('complete-content-btn');
  await expect(cta).toBeVisible();

  const scrollY = await page.evaluate(() => window.scrollY);
  expect(scrollY).toBe(0);

  const ctaBox = await cta.boundingBox();
  expect(ctaBox, 'sticky CTA boundingBox').not.toBeNull();
  expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(viewport.height + 1);

  const bottomNavBox = await page
    .getByRole('navigation', { name: 'Navigasi bawah' })
    .boundingBox();
  expect(bottomNavBox, 'bottom nav boundingBox').not.toBeNull();
  expect(ctaBox!.y + ctaBox!.height).toBeLessThanOrEqual(bottomNavBox!.y + 1);

  await cta.click();

  // Implementasi aktual (LessonPage handleCompleteContent): lesson ber-evaluasi
  // yang belum dikirim -> toast "Materi ditandai selesai..."; bila lesson langsung
  // selesai -> "Pelajaran selesai! +poin".
  await expect(
    page.getByRole('status').filter({ hasText: /Materi ditandai selesai|Pelajaran selesai/ }),
  ).toBeVisible();

  const primaryCta = page.getByTestId('lesson-primary-cta');
  await expect(primaryCta).toBeVisible();
  await expect(primaryCta).toContainText(/Kerjakan evaluasi/);

  expect(pageErrors).toEqual([]);
});

// --- Kasus 6: collapsible Materi Terkait ------------------------------------

test('6: Materi Terkait collapsible — toggle membuka tautan Latihan menulis ke /kana', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });

  await page.goto('/lessons/LES-WS-002');
  const related = page
    .locator('section')
    .filter({ has: page.getByRole('heading', { name: /Materi Terkait/ }) });
  await expect(related.getByRole('heading', { name: /Materi Terkait/ })).toBeVisible();

  await expect(related.getByRole('link', { name: 'Latihan menulis' })).toHaveCount(0);

  // Nama tombol berubah menjadi "Sembunyikan" setelah dibuka, jadi locator
  // harus cocok dengan kedua label agar assertion aria-expanded tetap valid.
  const toggle = related.getByRole('button', { name: /Lihat materi terkait|Sembunyikan/ });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');

  await related.getByRole('link', { name: 'Latihan menulis' }).first().click();
  await expect(page).toHaveURL(
    /\/kana\?script=hiragana&char=CHR-HIR-001&from=%2Flessons%2FLES-WS-002&trace=1/,
  );

  expect(pageErrors).toEqual([]);
});

// --- Kasus 7: drawer mobile berisi grup -------------------------------------

test('7: drawer mobile menampilkan grup Belajar/Latihan/Ujian & Progres dan bisa ditutup dengan Escape', async ({
  page,
}) => {
  const pageErrors = trackPageErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  // exact: tombol "Lainnya, buka menu navigasi" di bottom nav juga cocok substring.
  await page.getByRole('button', { name: 'Buka menu navigasi', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Menu navigasi' });
  await expect(dialog).toBeVisible();

  await expect(dialog.getByRole('heading', { name: 'Belajar' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Latihan' })).toBeVisible();
  await expect(dialog.getByRole('heading', { name: 'Ujian & Progres' })).toBeVisible();

  const kanaLink = dialog.getByRole('link', { name: 'Hiragana & Katakana' });
  await expect(kanaLink).toBeVisible();
  await expect(kanaLink).toHaveAttribute('href', '/kana');

  await expect(dialog.getByRole('link', { name: 'Buku Salah' })).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  expect(pageErrors).toEqual([]);
});

// --- Kasus 8: smoke tiga tema ------------------------------------------------

for (const themeId of ['default', 'rpg', 'travel'] as const) {
  test(`8: tema ${themeId} — CTA hero terlihat di 390x844 tanpa pageerror`, async ({ page }) => {
    const pageErrors = trackPageErrors(page);
    const viewport = { width: 390, height: 844 };
    await page.setViewportSize(viewport);

    await page.addInitScript((theme) => {
      localStorage.setItem('nihongo-journey-theme', theme);
    }, themeId);

    await page.goto('/');
    await expectHeroCtaInViewport(page, viewport);

    expect(pageErrors).toEqual([]);
  });
}
