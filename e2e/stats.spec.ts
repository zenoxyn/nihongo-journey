import { expect, test, type Page } from '@playwright/test';

/**
 * WS13/WS14: seed localStorage sebelum aplikasi boot.
 * Settings dipin ke timezone UTC dan event XP di-seed pada tengah hari UTC
 * hari ini/kemarin, sehingga total 7 hari deterministik (30 + 12 = 42)
 * di timezone runner mana pun.
 */
function utcNoon(daysAgo: number): string {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysAgo, 12, 0, 0)).toISOString();
}

function xpEvent(id: string, xp: number, occurredAt: string) {
  return {
    id,
    eventType: 'review_rated',
    xp,
    idempotencyKey: `e2e-stats-${id}`,
    sourceType: 'review',
    sourceId: id,
    occurredAt,
    localDate: occurredAt.slice(0, 10),
  };
}

async function seedStats(page: Page, lastExportAt: string | null): Promise<void> {
  await page.addInitScript(
    (seed) => {
      localStorage.setItem(
        'nihongo:settings',
        JSON.stringify({
          showRomaji: true,
          showReadingLine: true,
          theme: 'light',
          timezone: 'UTC',
          masteryThresholdPercent: 80,
          schemaVersion: 1,
        })
      );
      localStorage.setItem('nihongo:xpEvents', JSON.stringify(seed.xpEvents));
      if (seed.lastExportAt === null) {
        localStorage.removeItem('nihongo:lastExportAt');
      } else {
        localStorage.setItem('nihongo:lastExportAt', seed.lastExportAt);
      }
    },
    {
      xpEvents: [xpEvent('e2e-xp-today', 30, utcNoon(0)), xpEvent('e2e-xp-yesterday', 12, utcNoon(1))],
      lastExportAt,
    }
  );
}

test.describe('dashboard weekly stats & backup reminder (WS13/WS14)', () => {
  test('kartu statistik menampilkan total XP fixture dan banner backup tanpa lastExportAt', async ({
    page,
  }) => {
    await seedStats(page, null);
    await page.goto('/');

    // Banner backup tetap di dashboard (mode aktif karena XP ter-seed).
    await expect(page.getByTestId('backup-reminder')).toBeVisible();
    await expect(page.getByTestId('backup-reminder')).toContainText(/belum tercatat/);

    // Grafik statistik pindah ke /progress.
    await page.goto('/progress');
    const statsCard = page.getByTestId('study-stats-card');
    await expect(statsCard).toBeVisible();
    await expect(statsCard.getByText(/Poin minggu ini: 42/)).toBeVisible();
    await expect(page.getByTestId('study-stats-bar')).toHaveCount(7);

    // Toggle 28 hari memperluas seri tanpa mengubah total fixture.
    await page.getByTestId('study-stats-range-28').click();
    await expect(page.getByTestId('study-stats-bar')).toHaveCount(28);
    await expect(statsCard.getByText(/Poin 28 hari terakhir: 42/)).toBeVisible();
  });

  test('banner backup tampil bila lastExportAt 40 hari lalu', async ({ page }) => {
    await seedStats(page, new Date(Date.now() - 40 * 86_400_000).toISOString());
    await page.goto('/');

    await expect(page.getByTestId('backup-reminder')).toBeVisible();
    await expect(page.getByTestId('backup-reminder')).toContainText(/lebih dari 30 hari/);
  });

  test('banner backup tidak tampil bila lastExportAt 2 hari lalu', async ({ page }) => {
    await seedStats(page, new Date(Date.now() - 2 * 86_400_000).toISOString());
    await page.goto('/');

    await expect(page.getByTestId('backup-reminder')).toHaveCount(0);

    await page.goto('/progress');
    await expect(page.getByTestId('study-stats-card')).toBeVisible();
  });

  test('export JSON dari Pengaturan mencatat lastExportAt dan memperbarui teks backup', async ({
    page,
  }) => {
    await seedStats(page, null);
    await page.goto('/settings');
    await expect(page.getByTestId('last-backup-text')).toContainText(/Terakhir backup: Belum pernah/);

    const downloadPromise = page.waitForEvent('download');
    await page.getByTestId('export-json').click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/^nihongo-journey-backup-\d{4}-\d{2}-\d{2}\.json$/);

    await expect
      .poll(() => page.evaluate(() => localStorage.getItem('nihongo:lastExportAt')))
      .not.toBeNull();
    await expect(page.getByTestId('last-backup-text')).not.toContainText(/Belum pernah/);
  });
});
