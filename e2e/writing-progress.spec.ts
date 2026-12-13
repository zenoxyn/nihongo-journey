import { expect, test, type Page } from '@playwright/test';

// Seeded exactly in the shape WritingProgressService persists: one entry per
// character (the character itself is the key), level 3 for あ.
const SEEDED_WRITING_PROGRESS = {
  あ: {
    level: 3,
    attempts: 2,
    passes: 2,
    consecutiveFails: 0,
    lastPracticedAt: '2026-11-20T01:00:00.000Z',
  },
};

/**
 * Draw one synthetic stroke on the visible tracer SVG for `char`, sampled
 * along stroke `strokeIndex` of the stroke-order diagram above the tracer
 * (at level >= 2 the tracer itself renders no guide path to sample, so the
 * diagram — which always uses the same KanjiVG path data — is the source).
 * Points are converted from viewBox units to client coordinates, like
 * tracer-touch.spec.ts.
 */
async function drawDiagramStroke(page: Page, char: string, strokeIndex: number): Promise<void> {
  await page.evaluate(
    ({ char, strokeIndex }) => {
      const tracer = Array.from(
        document.querySelectorAll<SVGSVGElement>(
          `svg[aria-label="Area latihan menulis ${char}"]`,
        ),
      ).find((el) => el.getBoundingClientRect().width > 0);
      if (!tracer) throw new Error('visible tracer SVG not found');

      const diagram = Array.from(
        document.querySelectorAll<SVGSVGElement>('svg[role="img"]'),
      ).find((el) => (el.getAttribute('aria-label') ?? '').startsWith(`Diagram urutan goresan ${char}`));
      if (!diagram) throw new Error('stroke-order diagram not found');
      const source = diagram.querySelectorAll<SVGPathElement>('path')[strokeIndex];
      if (!source) throw new Error(`diagram stroke ${strokeIndex} not found`);

      const rect = tracer.getBoundingClientRect();
      const totalLength = source.getTotalLength();
      const samples = 21;
      const fire = (type: string, index: number) => {
        const point = source.getPointAtLength((totalLength * index) / (samples - 1));
        tracer.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 9999,
            pointerType: 'touch',
            clientX: rect.left + (point.x / 109) * rect.width,
            clientY: rect.top + (point.y / 109) * rect.height,
            bubbles: true,
            cancelable: true,
            isPrimary: true,
          }),
        );
      };
      fire('pointerdown', 0);
      for (let i = 1; i < samples; i += 1) fire('pointermove', i);
      fire('pointerup', samples - 1);
    },
    { char, strokeIndex },
  );
}

test('kana level 3: no faint guide path, stroke numbers visible, synthetic drawing advances and levels up', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.addInitScript((fixture) => {
    localStorage.setItem('nihongo:writingProgress', JSON.stringify(fixture));
  }, SEEDED_WRITING_PROGRESS);

  await page.goto('/kana');
  await expect(page.getByRole('heading', { name: /Tabel Hiragana/ })).toBeVisible();

  await page.getByRole('button', { name: /^あ/ }).first().click();
  await page.getByRole('button', { name: 'Latihan menulis' }).first().click();

  const tracer = page.getByRole('img', { name: 'Area latihan menulis あ' }).first();
  await expect(tracer).toBeVisible();
  await expect(page.getByText('Goresan 1 dari 3').first()).toBeVisible();

  // Level 3: no faint guide path and no start dots, but stroke numbers show.
  await expect(tracer.locator('path[opacity="0.25"]')).toHaveCount(0);
  await expect(tracer.locator('circle')).toHaveCount(0);
  await expect(tracer.locator('text')).toHaveCount(3);
  await expect(tracer.locator('text').first()).toHaveText('1');

  // Synthetic drawing along the first stroke's path advances the progress.
  await drawDiagramStroke(page, 'あ', 0);
  await expect(page.getByText('Goresan 2 dari 3').first()).toBeVisible();

  // Completing the remaining strokes from the diagram paths finishes the
  // character; a clean pass at level 3 raises あ to level 4 in storage.
  await drawDiagramStroke(page, 'あ', 1);
  await expect(page.getByText('Goresan 3 dari 3').first()).toBeVisible();
  await drawDiagramStroke(page, 'あ', 2);
  await expect(page.getByText(/Berhasil! Semua goresan selesai/).first()).toBeVisible();

  const stored = await page.evaluate(() => {
    const raw = localStorage.getItem('nihongo:writingProgress');
    return raw ? (JSON.parse(raw) as Record<string, { level: number }>) : null;
  });
  expect(stored?.['あ']?.level).toBe(4);

  expect(pageErrors).toEqual([]);
});

test('sesi /writing: menampilkan karakter pertama dan tracernya; lewati karakter tidak mencatat progres', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/writing');
  await expect(
    page.getByRole('heading', { name: 'Sesi latihan menulis' }),
  ).toBeVisible();

  // No stored progress: weakest ordering keeps the candidate order, so the
  // first session character is あ (first kana with stroke data).
  await expect(page.getByText('Karakter 1 dari 10')).toBeVisible();
  await expect(page.locator('[aria-label="Karakter target あ"]')).toBeVisible();
  const tracer = page.getByRole('img', { name: 'Area latihan menulis あ' });
  await expect(tracer).toBeVisible();
  await expect(page.getByText('Goresan 1 dari 3')).toBeVisible();

  // Level 1 in the session: the faint guide path is present.
  await expect(tracer.locator('path[opacity="0.25"]')).toHaveCount(1);

  // Skipping the character advances without recording any progress.
  await page.getByRole('button', { name: 'Lewati karakter' }).click();
  await expect(page.getByText('Karakter 2 dari 10')).toBeVisible();
  await expect(page.getByRole('img', { name: 'Area latihan menulis い' })).toBeVisible();

  const stored = await page.evaluate(() => localStorage.getItem('nihongo:writingProgress'));
  expect(stored === null || stored === '{}').toBeTruthy();

  expect(pageErrors).toEqual([]);
});
