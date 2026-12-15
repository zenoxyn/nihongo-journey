import { expect, test } from '@playwright/test';

/**
 * WS15 — "Simpan kalimat" on lesson example rows.
 * LES-WS-002's examples block uses the char/word payload shape
 * ({char, word, reading, meaning_id}); its first row is あめ / hujan.
 * The renderer turns that into a small "Simpan kalimat" button.
 */
test.describe('simpan kalimat (WS15)', () => {
  test('saving the first LES-WS-002 example shows a success toast, marks the button, and lists the sentence in /personal-vocabulary', async ({
    page,
  }) => {
    await page.goto('/lessons/LES-WS-002');

    const saveButton = page.getByRole('button', { name: 'Simpan kalimat' }).first();
    await saveButton.scrollIntoViewIfNeeded();
    await expect(saveButton).toBeVisible();

    await saveButton.click();

    await expect(page.getByText(/Kalimat tersimpan di kosakata pribadi/)).toBeVisible();
    // After a successful save the button shows "Tersimpan" but stays enabled
    // (so keyboard focus is never dropped); clicking again hits the duplicate path.
    await expect(page.getByText('Tersimpan', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Simpan kalimat:/ }).first()).toBeEnabled();
    await page.getByRole('button', { name: /Simpan kalimat:/ }).first().click();
    await expect(page.getByText(/Sudah ada di kosakata pribadi/).first()).toBeVisible();

    await page.goto('/personal-vocabulary');

    await expect(page.getByText('あめ', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('hujan', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Pelajaran: Hiragana/).first()).toBeVisible();
  });

  test('saving an already-saved sentence after a reload shows the duplicate info toast instead of erroring', async ({
    page,
  }) => {
    await page.goto('/lessons/LES-WS-002');

    const saveButton = page.getByRole('button', { name: 'Simpan kalimat' }).first();
    await saveButton.scrollIntoViewIfNeeded();
    await saveButton.click();
    await expect(page.getByText(/Kalimat tersimpan di kosakata pribadi/)).toBeVisible();

    // Local per-item state resets on reload, but the stored entry remains:
    // clicking again must hit the duplicate path (info toast), not create
    // a second entry or surface an error.
    await page.goto('/lessons/LES-WS-002');
    const againButton = page.getByRole('button', { name: 'Simpan kalimat' }).first();
    await againButton.scrollIntoViewIfNeeded();
    await expect(againButton).toBeVisible();
    await againButton.click();

    await expect(page.getByText(/Sudah ada di kosakata pribadi/).first()).toBeVisible();
    await expect(page.getByText(/Gagal menyimpan/).first()).toHaveCount(0);

    await page.goto('/personal-vocabulary');
    await expect(page.getByText('あめ', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('hujan', { exact: true }).first()).toBeVisible();
  });

  test('saving a grammar example shows the success toast and stores the Grammar source note', async ({
    page,
  }) => {
    await page.goto('/grammar/GRA-001');

    const saveButton = page.getByRole('button', { name: 'Simpan kalimat' }).first();
    await saveButton.scrollIntoViewIfNeeded();
    await expect(saveButton).toBeVisible();

    await saveButton.click();

    await expect(page.getByText(/Kalimat tersimpan di kosakata pribadi/)).toBeVisible();
    await expect(page.getByText('Tersimpan', { exact: true }).first()).toBeVisible();

    await page.goto('/personal-vocabulary');

    // GRA-001's first example is 私は毎朝パンを食べます。 (Saya makan roti setiap pagi.)
    await expect(page.getByText(/私は毎朝パンを食べます/).first()).toBeVisible();
    await expect(page.getByText(/Grammar GRA-001/).first()).toBeVisible();
  });
});
