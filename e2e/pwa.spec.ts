import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'allow' });

test('a. manifest valid dan ikon-ikonnya benar-benar ada', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.status()).toBe(200);

  const manifest = JSON.parse(await response.text()) as {
    name?: unknown;
    short_name?: unknown;
    display?: unknown;
    start_url?: unknown;
    scope?: unknown;
    lang?: unknown;
    theme_color?: unknown;
    icons?: Array<{ src?: unknown; sizes?: unknown; type?: unknown; purpose?: unknown }>;
  };

  expect(manifest.name).toBe('Nihongo Journey');
  expect(manifest.display).toBe('standalone');
  expect(manifest.start_url).toBe('/');
  expect(manifest.scope).toBe('/');
  expect(manifest.lang).toBe('id');
  expect(manifest.theme_color).toBe('#2563EB');
  expect(Array.isArray(manifest.icons)).toBe(true);
  expect((manifest.icons ?? []).length).toBeGreaterThan(0);

  for (const icon of manifest.icons ?? []) {
    expect(typeof icon.src).toBe('string');
    expect(typeof icon.sizes).toBe('string');
    const iconResponse = await request.get(icon.src as string);
    expect(iconResponse.status(), `ikon ${String(icon.src)}`).toBe(200);
  }
});

test('b. service worker terlayani dengan versi cache nihongo-v1', async ({ request }) => {
  const response = await request.get('/sw.js');
  expect(response.status()).toBe(200);

  const body = await response.text();
  expect(body).toContain('nihongo-v1');
  expect(body).toContain('/index.html');
  expect(body).toContain('skipWaiting');
});

test('c. offline: beranda tetap tampil dari cache setelah SW aktif', async ({ page, context }) => {
  await page.goto('/');
  const heading = page.locator('h1').first();
  await expect(heading).toBeVisible();
  const headingText = (await heading.innerText()).trim();
  expect(headingText.length).toBeGreaterThan(0);

  // Tunggu SW aktif dan mengendalikan halaman ini.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, null, {
    timeout: 15_000,
  });

  // Cache hangat: satu reload online yang dikendalikan SW, agar aset
  // ter-hash masuk cache-first. (Muat pertama tidak melewati SW karena
  // SW baru terdaftar pada event load halaman itu.)
  await page.reload();
  await expect(heading).toBeVisible();

  await page.evaluate(async () => {
    const deadline = Date.now() + 10_000;
    for (;;) {
      const names = await caches.keys();
      for (const name of names) {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        if (keys.some((entry) => new URL(entry.url).pathname.startsWith('/assets/'))) return;
      }
      if (Date.now() > deadline) throw new Error('Aset /assets/ tidak masuk cache SW');
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  });

  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: headingText })).toBeVisible({
      timeout: 10_000,
    });
  } finally {
    await context.setOffline(false);
  }
});
