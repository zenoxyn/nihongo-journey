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

test('b. service worker terlayani dengan versi cache hasil inject build', async ({ request }) => {
  const response = await request.get('/sw.js');
  expect(response.status()).toBe(200);

  const body = await response.text();
  // Build injects nihongo-<hash8>; the manual v1 literal and the raw
  // token must both be gone, and activation stays prompt-driven.
  expect(body).toMatch(/nihongo-[0-9a-f]{8}/);
  expect(body).not.toContain('__CACHE_VERSION__');
  expect(body).toContain('/index.html');
  expect(body).toContain('SKIP_WAITING');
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

test('d. manifest memuat ikon PNG asli 192 & 512 & maskable dengan dimensi IHDR benar', async ({ request }) => {
  const manifestResponse = await request.get('/manifest.webmanifest');
  expect(manifestResponse.status()).toBe(200);
  const manifest = JSON.parse(await manifestResponse.text()) as {
    icons?: Array<{ src?: unknown; sizes?: unknown; type?: unknown; purpose?: unknown }>;
  };
  const icons = manifest.icons ?? [];
  const purposes = (icon: { purpose?: unknown }) => String(icon.purpose ?? 'any').split(/\s+/);
  const hasSize = (icon: { sizes?: unknown }, size: string) =>
    String(icon.sizes ?? '')
      .split(/\s+/)
      .includes(size);

  const icon192 = icons.find(
    (icon) => hasSize(icon, '192x192') && icon.type === 'image/png' && purposes(icon).includes('any'),
  );
  const icon512 = icons.find(
    (icon) => hasSize(icon, '512x512') && icon.type === 'image/png' && purposes(icon).includes('any'),
  );
  const iconMaskable = icons.find(
    (icon) =>
      hasSize(icon, '512x512') && icon.type === 'image/png' && purposes(icon).includes('maskable'),
  );
  expect(icon192, 'ikon PNG 192x192 purpose any').toBeTruthy();
  expect(icon512, 'ikon PNG 512x512 purpose any').toBeTruthy();
  expect(iconMaskable, 'ikon PNG 512x512 purpose maskable').toBeTruthy();

  const expectations: Array<{ icon: NonNullable<typeof icon192>; width: number; height: number }> = [
    { icon: icon192!, width: 192, height: 192 },
    { icon: icon512!, width: 512, height: 512 },
    { icon: iconMaskable!, width: 512, height: 512 },
  ];

  for (const { icon, width, height } of expectations) {
    const src = icon.src as string;
    const iconResponse = await request.get(src);
    expect(iconResponse.status(), `ikon ${src}`).toBe(200);
    const buf = await iconResponse.body();
    // Signatur PNG: 89 50 4E 47 0D 0A 1A 0A
    expect(buf.length).toBeGreaterThan(24);
    expect([buf[0], buf[1], buf[2], buf[3]]).toEqual([0x89, 0x50, 0x4e, 0x47]);
    expect(buf.toString('ascii', 12, 16)).toBe('IHDR');
    const ihdrWidth = (buf[16] * 2 ** 24 + buf[17] * 2 ** 16 + buf[18] * 2 ** 8 + buf[19]) >>> 0;
    const ihdrHeight = (buf[20] * 2 ** 24 + buf[21] * 2 ** 16 + buf[22] * 2 ** 8 + buf[23]) >>> 0;
    expect(ihdrWidth, `lebar IHDR ${src}`).toBe(width);
    expect(ihdrHeight, `tinggi IHDR ${src}`).toBe(height);
  }
});

test('e. manifest memuat id, display_override, dan categories baru', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.status()).toBe(200);

  const manifest = JSON.parse(await response.text()) as {
    id?: unknown;
    display_override?: unknown;
    categories?: unknown;
  };

  expect(manifest.id).toBe('/');
  expect(Array.isArray(manifest.display_override)).toBe(true);
  expect(manifest.display_override as unknown[]).toContain('standalone');
  expect(Array.isArray(manifest.categories)).toBe(true);
  expect(manifest.categories as unknown[]).toContain('education');
});

test('f. shell HTML memuat meta iOS dan viewport-fit=cover', async ({ request }) => {
  const response = await request.get('/');
  expect(response.status()).toBe(200);

  const body = await response.text();
  expect(body).toContain('apple-mobile-web-app-capable');
  expect(body).toContain('viewport-fit=cover');
});

test('g. banner install muncul, dismissal bertahan setelah reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h1').first()).toBeVisible();

  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.assign(event, {
      prompt: async () => {},
      userChoice: Promise.resolve({ outcome: 'dismissed', platform: 'web' }),
    });
    window.dispatchEvent(event);
  });

  const banner = page.getByTestId('pwa-install-banner');
  await expect(banner).toBeVisible({ timeout: 10_000 });

  await page.getByTestId('pwa-install-dismiss').click();
  await expect(banner).toBeHidden();

  await page.reload();
  await expect(page.locator('h1').first()).toBeVisible();
  await expect(page.getByTestId('pwa-install-banner')).toBeHidden();
});
