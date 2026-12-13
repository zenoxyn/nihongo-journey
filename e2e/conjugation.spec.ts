import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

/**
 * Conjugation trainer (`/conjugation`, WS2): questions are generated at
 * runtime from the verbs dataset + the conjugation engine, so the correct
 * answer is NOT in the page data — it is derived here by parsing the prompt
 * the UI shows ("Bentuk TE (て) dari 食べる (たべる) — makan"), looking the
 * verb up in the same dataset file, and applying the te-form rules
 * (ichidan: drop る + て; godan sound changes; する/くる/ある specials;
 * 行く → 行って).
 */

interface VerbEntry {
  word: string;
  reading: string;
  group: 'ichidan' | 'godan' | 'irregular';
}

function loadVerbs(): VerbEntry[] {
  const file = path.join(process.cwd(), 'src/data/datasets/verbs/verbs-n5.json');
  return JSON.parse(fs.readFileSync(file, 'utf8')) as VerbEntry[];
}

const GODAN_TE: Record<string, string> = {
  う: 'って',
  く: 'いて',
  ぐ: 'いで',
  す: 'して',
  つ: 'って',
  ぬ: 'んで',
  ぶ: 'んで',
  む: 'んで',
  る: 'って',
};

function teForm(verb: VerbEntry): string {
  const { word, group } = verb;
  if (word.endsWith('する')) return `${word.slice(0, -2)}して`;
  if (word === '来る') return '来て';
  if (word === 'ある') return 'あって';
  if (group === 'ichidan') return `${word.slice(0, -1)}て`;
  if (word === '行く') return '行って';
  const ending = GODAN_TE[word.slice(-1)];
  expect(ending, `godan te ending for ${word}`).toBeTruthy();
  return `${word.slice(0, -1)}${ending}`;
}

/** Parse "Bentuk <label> dari <word> (<reading>) — <arti>" from the prompt. */
function parsePromptWord(prompt: string): string {
  const match = prompt.match(/dari\s+(.+?)\s*\(/);
  expect(match, `prompt tidak bisa diparsing: ${prompt}`).not.toBeNull();
  return match![1].trim();
}

test.describe('latihan konjugasi kata kerja (/conjugation)', () => {
  test('starts a TE session, accepts the correct te-form, and updates the score', async ({
    page,
  }) => {
    await page.goto('/conjugation');

    await expect(
      page.getByRole('heading', { name: 'Latihan Konjugasi Kata Kerja' })
    ).toBeVisible();
    await expect(page.getByText('Bentuk target')).toBeVisible();

    // Default target form is TE; select it (and the all-groups filter)
    // explicitly so the session does not depend on initial state.
    await page.getByLabel(/TE \(て\)/).check();
    await page.getByLabel('Filter grup kata kerja').selectOption('all');

    await page.getByTestId('conjugation-start-btn').click();

    // First question is shown with the runtime prompt format.
    const prompt = page.getByText(/Bentuk .* dari .+ \(.+\) —/).first();
    await expect(prompt).toBeVisible();
    const promptText = (await prompt.innerText()).trim();
    const word = parsePromptWord(promptText);

    const verb = loadVerbs().find((v) => v.word === word);
    expect(verb, `kata dari prompt harus ada di dataset: ${word}`).toBeTruthy();
    const answer = teForm(verb!);

    await expect(page.getByTestId('conjugation-progress')).toContainText('Soal 1 dari 10');

    await page.getByPlaceholder(/Ketik jawaban/).fill(answer);
    await page.getByTestId('typing-save-btn').click();

    // Instant feedback from QuestionPresenter + live session score.
    await expect(page.getByText('Jawaban Benar').first()).toBeVisible();
    await expect(page.getByText(/Kunci jawaban:/)).toBeVisible();
    await expect(page.getByTestId('conjugation-progress')).toContainText('Benar: 1');
    await expect(page.getByTestId('conjugation-next-btn')).toBeVisible();
  });

  test('link from /practice reaches the conjugation trainer', async ({ page }) => {
    await page.goto('/practice');
    await page.getByRole('link', { name: /Latihan Konjugasi Kata Kerja/ }).first().click();
    await expect(page).toHaveURL(/\/conjugation$/);
    await expect(
      page.getByRole('heading', { name: 'Latihan Konjugasi Kata Kerja' })
    ).toBeVisible();
    await expect(page.getByTestId('conjugation-start-btn')).toBeVisible();
  });
});
