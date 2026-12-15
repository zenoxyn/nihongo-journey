import { expect, test, type Page } from '@playwright/test';

const SIM_ID = 'SIM-001';

/**
 * Section layout after the OP rebalance (total 70 questions, 90 minutes
 * following the official JLPT N5 part durations):
 * 文字・語彙 20 · 文法 15 · 読解 15 · 聴解 20.
 * On the attempt page only the current question's section banner is shown
 * ("Bagian {position}: {title}" + "Soal {n} dari 70"), so the per-section
 * counts are verified through the question palette boundaries: the first
 * question of each section (1, 21, 36, 51) and the last question of the
 * previous section (20, 35, 50), plus question 70 existing and 71 not.
 */
const SECTIONS = [
  { position: 1, title: '文字・語彙 (Aksara dan Kosakata)', count: 20, first: 1 },
  { position: 2, title: '文法 (Tata Bahasa)', count: 15, first: 21 },
  { position: 3, title: '読解 (Membaca)', count: 15, first: 36 },
  { position: 4, title: '聴解 (Mendengarkan)', count: 20, first: 51 },
] as const;

async function expectSectionAt(
  page: Page,
  questionNumber: number,
  section: (typeof SECTIONS)[number],
): Promise<void> {
  await page.getByTestId(`nav-question-${questionNumber}`).click();
  await expect(
    page.getByText(`Bagian ${section.position}: ${section.title}`),
  ).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(`Soal ${questionNumber} dari 70`)).toBeVisible();
}

async function startSimulation(page: Page): Promise<void> {
  await page.goto(`/simulator/${SIM_ID}`);
  await expect(page.getByRole('heading', { name: /Simulasi Ujian N5 #1/ })).toBeVisible();
  await page.getByRole('link', { name: /Mulai Simulasi/ }).click();
  await expect(page).toHaveURL(new RegExp(`/assessments/${SIM_ID}/attempt$`));
  await expect(page.getByText('Soal 1 dari 70')).toBeVisible({ timeout: 15_000 });
}

test.describe('simulator N5 (WS5)', () => {
  test('SIM-001 attempt shows 4 sections with 20/15/15/20 questions', async ({ page }) => {
    await page.goto(`/simulator/${SIM_ID}`);
    await expect(page.getByRole('heading', { name: /Simulasi Ujian N5 #1/ })).toBeVisible();

    // Detail page section structure lists the rebalanced counts.
    await expect(page.getByText(/20 soal · ±20 menit/)).toBeVisible();
    await expect(page.getByText(/15 soal · ±20 menit/).first()).toBeVisible();
    await expect(page.getByText(/20 soal · ±30 menit/)).toBeVisible();

    await page.getByRole('link', { name: /Mulai Simulasi/ }).click();
    await expect(page).toHaveURL(new RegExp(`/assessments/${SIM_ID}/attempt$`));
    await expect(page.getByText('Soal 1 dari 70')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Daftar Soal' })).toBeVisible();

    // Palette spans exactly 70 questions.
    await expect(page.getByTestId('nav-question-70')).toBeVisible();
    await expect(page.getByTestId('nav-question-71')).toHaveCount(0);

    // First question of every section opens on that section's banner.
    for (const section of SECTIONS) {
      await expectSectionAt(page, section.first, section);
    }

    // Last question of every section still belongs to that section, which
    // pins the counts to 20/15/15/20 (20|21, 35|36, 50|51 boundaries above).
    for (const section of SECTIONS) {
      await expectSectionAt(page, section.first + section.count - 1, section);
    }
  });

  test('strict timer mode shows the per-section countdown on the attempt page', async ({ page }) => {
    await page.goto(`/simulator/${SIM_ID}`);
    await expect(page.getByRole('heading', { name: /Simulasi Ujian N5 #1/ })).toBeVisible();
    await page.getByTestId('strict-timer-toggle').check();
    await page.getByRole('link', { name: /Mulai Simulasi/ }).click();
    await expect(page).toHaveURL(new RegExp(`/assessments/${SIM_ID}/attempt\\?strict=1$`));
    await expect(page.getByTestId('strict-section-timer')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId('strict-section-timer')).toContainText(/Sisa bagian:/);
  });

  test('empty submission shows per-section diagnosis and weakest-section recommendation', async ({
    page,
  }) => {
    await startSimulation(page);

    await page.getByTestId('submit-attempt-btn').click();

    await expect(page.getByText('Hasil Penilaian')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Skor Per Bagian')).toBeVisible();

    // Every section scores 0%, so every chip reads "Belum lulus bagian ini".
    for (const section of SECTIONS) {
      await expect(
        page.getByTestId(`section-status-${SIM_ID}-${'ABCD'[section.position - 1]}`),
      ).toHaveText('Belum lulus bagian ini');
    }

    // All sections tie at 0%: the weakest (first by position) is 文字・語彙,
    // whose recommendation links to the vocabulary module MOD-002.
    const recommendation = page.getByTestId('section-recommendation');
    await expect(recommendation).toBeVisible();
    await expect(recommendation).toContainText('Bagian terlemah');
    await expect(recommendation.getByRole('link')).toHaveAttribute(
      'href',
      '/modules/MOD-002',
    );
  });
});
