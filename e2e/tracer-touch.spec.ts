import { expect, test, type Page } from '@playwright/test';

// Mobile emulation: the tracer lives in the mobile detail sheet at this
// viewport. Desktop and mobile tracer instances both exist in the DOM, so
// every locator below is scoped to the mobile sheet / visible SVG.
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
});

type GuideDispatchMode = 'down-move' | 'up' | 'cancel';

/**
 * Dispatch synthetic `PointerEvent`s on the visible tracer SVG, sampled
 * along the active guide stroke (the faint `opacity="0.25"` path) via
 * `getPointAtLength`, converted from viewBox units to client coordinates.
 *
 * `pointerId: 9999` is deliberately inactive: no real pointer owns it, so
 * `setPointerCapture(9999)` throws `NotFoundError`. Before the WS-A fix
 * that throw aborted `handlePointerDown` before the drawing state was
 * installed; after the fix the stroke must still be drawn and scored.
 */
async function dispatchGuideStroke(
  page: Page,
  mode: GuideDispatchMode,
): Promise<void> {
  await page.evaluate(
    ({ mode }) => {
      const svg = Array.from(
        document.querySelectorAll<SVGSVGElement>(
          'svg[aria-label="Area latihan menulis あ"]',
        ),
      ).find((el) => el.getBoundingClientRect().width > 0);
      if (!svg) throw new Error('visible tracer SVG not found');

      const guide = svg.querySelector<SVGPathElement>('path[opacity="0.25"]');
      if (!guide) throw new Error('active guide stroke not found');

      const rect = svg.getBoundingClientRect();
      const totalLength = guide.getTotalLength();
      const samples = 21;
      const clientPointAt = (index: number) => {
        const point = guide.getPointAtLength((totalLength * index) / (samples - 1));
        return {
          clientX: rect.left + (point.x / 109) * rect.width,
          clientY: rect.top + (point.y / 109) * rect.height,
        };
      };
      const fire = (type: string, index: number) => {
        const { clientX, clientY } = clientPointAt(index);
        svg.dispatchEvent(
          new PointerEvent(type, {
            pointerId: 9999,
            pointerType: 'touch',
            clientX,
            clientY,
            bubbles: true,
            cancelable: true,
            isPrimary: true,
          }),
        );
      };

      if (mode === 'down-move') {
        fire('pointerdown', 0);
        for (let i = 1; i < samples; i += 1) fire('pointermove', i);
      } else if (mode === 'up') {
        fire('pointerup', samples - 1);
      } else {
        fire('pointercancel', samples - 1);
      }
    },
    { mode },
  );
}

async function polylinePointCount(svg: ReturnType<Page['locator']>): Promise<number> {
  const points = await svg.locator('polyline').getAttribute('points');
  if (!points) return 0;
  return points.trim().split(/\s+/).filter(Boolean).length;
}

test('tracer mobile: pointer sintetis ber-ID tak aktif tetap menggambar dan menilai; pointercancel menilai goresan kedua', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await page.goto('/kana');
  await expect(page.getByRole('heading', { name: /Tabel Hiragana/ })).toBeVisible();

  // あ has 3 strokes in stroke-order.json.
  await page.getByRole('button', { name: /^あ/ }).first().click();

  const sheet = page.getByRole('region', { name: 'Detail karakter あ' });
  await sheet.getByRole('button', { name: 'Latihan menulis' }).click();

  const svg = sheet.getByRole('img', { name: 'Area latihan menulis あ' });
  await expect(svg).toBeVisible();
  await expect(sheet.getByText('Goresan 1 dari 3')).toBeVisible();

  // WS-A: touch-none/select-none classes merged with the caller's className.
  const svgClass = (await svg.getAttribute('class')) ?? '';
  expect(svgClass).toContain('touch-none');
  expect(svgClass).toContain('select-none');

  // (a) REGRESSION — inactive pointerId (9999). Previously setPointerCapture
  // threw before drawing began; now the polyline must appear during move…
  await dispatchGuideStroke(page, 'down-move');
  await expect.poll(() => polylinePointCount(svg)).toBeGreaterThanOrEqual(5);

  // …and the finished stroke must be scored, advancing the progress.
  await dispatchGuideStroke(page, 'up');
  await expect(sheet.getByText('Goresan 2 dari 3')).toBeVisible();

  // (b) pointercancel mid-second-stroke: enough points are drawn along the
  // guide, then the browser cancels. The stroke must be scored (progress
  // advances or a retry message appears) — not silently discarded.
  await dispatchGuideStroke(page, 'down-move');
  await expect.poll(() => polylinePointCount(svg)).toBeGreaterThanOrEqual(5);

  await dispatchGuideStroke(page, 'cancel');
  await expect
    .poll(async () => sheet.innerText())
    .toMatch(/Goresan 3 dari 3|Coba lagi goresan ke-2/);

  expect(pageErrors).toEqual([]);
});
