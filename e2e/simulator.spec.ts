import { expect, test, type Page } from '@playwright/test';

const SIM_ID = 'SIM-001';

/**
 * Section layout after the WS5 rebalance (total 40 questions):
 * 文字・語彙 16 · 文法 10 · 読解 7 · 聴解 7.
 * On the attempt page only the current question's section banner is shown
 * ("Bagian {position}: {title}" + "Soal {n} dari 40"), so the per-section
 * counts are verified through the question palette boundaries: the first
 * question of each section (1, 17, 27, 34) and the last question of the
 * previous section (16, 26, 33), plus question 40 existing and 41 not.
 */
const SECTIONS = [
  { position: 1, title: '文字・語彙 (Aksara dan Kosakata)', count: 16, first: 1 },
  { position: 2, title: '文法 (Tata Bahasa)', count: 10, first: 17 },
  { position: 3, title: '読解 (Membaca)', count: 7, first: 27 },
  { position: 4, title: '聴解 (Menyimak, berbasis naskah)', count: 7, first: 34 },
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
  await expect(page.getByText(`Soal ${questionNumber} dari 40`)).toBeVisible();
}

async function startSimulation(page: Page): Promise<void> {
  await page.goto(`/simulator/${SIM_ID}`);
  await expect(page.getByRole('heading', { name: /Simulasi Ujian N5 #1/ })).toBeVisible();
  await page.getByRole('link', { name: /Mulai Simulasi/ }).click();
  await expect(page).toHaveURL(new RegExp(`/assessments/${SIM_ID}/attempt$`));
  await expect(page.getByText('Soal 1 dari 40')).toBeVisible({ timeout: 15_000 });
}

test.describe('simulator N5 (WS5)', () => {
  test('SIM-001 attempt shows 4 sections with 16/10/7/7 questions', async ({ page }) => {
    await page.goto(`/simulator/${SIM_ID}`);
    await expect(page.getByRole('heading', { name: /Simulasi Ujian N5 #1/ })).toBeVisible();

    // Detail page section structure lists the rebalanced counts.
    await expect(page.getByText(/16 soal/)).toBeVisible();
    await expect(page.getByText(/10 soal/)).toBeVisible();
    await expect(page.getByText(/7 soal/).first()).toBeVisible();

    await page.getByRole('link', { name: /Mulai Simulasi/ }).click();
    await expect(page).toHaveURL(new RegExp(`/assessments/${SIM_ID}/attempt$`));
    await expect(page.getByText('Soal 1 dari 40')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('heading', { name: 'Daftar Soal' })).toBeVisible();

    // Palette spans exactly 40 questions.
    await expect(page.getByTestId('nav-question-40')).toBeVisible();
    await expect(page.getByTestId('nav-question-41')).toHaveCount(0);

    // First question of every section opens on that section's banner.
    for (const section of SECTIONS) {
      await expectSectionAt(page, section.first, section);
    }

    // Last question of every section still belongs to that section, which
    // pins the counts to 16/10/7/7 (16|17, 26|27, 33|34 boundaries above).
    for (const section of SECTIONS) {
      await expectSectionAt(page, section.first + section.count - 1, section);
    }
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
