import { expect, type Page, test } from '@playwright/test';

/**
 * Headless Chromium has no audible output, so these specs cannot assert real
 * sound. They deliberately test the error surface instead: speechSynthesis.speak
 * is instrumented to record every utterance and fail deterministically with
 * 'synthesis-failed'. The app must surface that as an actionable Indonesian
 * message (SpeechButton title / ListeningAudioPlayer banner), never silence.
 */
async function instrumentSpeechSynthesis(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const record: Array<{ text: string; lang: string; hasVoice: boolean }> = [];
    (window as unknown as { __ttsCalls: typeof record }).__ttsCalls = record;

    const synth = window.speechSynthesis;
    if (!synth) return;

    const fakeSpeak = (utterance: SpeechSynthesisUtterance) => {
      record.push({
        text: utterance.text,
        lang: utterance.lang,
        hasVoice: utterance.voice !== null,
      });
      const handler = utterance.onerror;
      if (handler) {
        setTimeout(() => {
          try {
            handler.call(
              utterance,
              new SpeechSynthesisErrorEvent('error', {
                utterance,
                error: 'synthesis-failed',
              }),
            );
          } catch {
            try {
              handler.call(utterance, { error: 'synthesis-failed' } as SpeechSynthesisErrorEvent);
            } catch {
              // Ignore: the instrumentation must never throw into the page.
            }
          }
        }, 0);
      }
    };

    try {
      Object.defineProperty(synth, 'speak', {
        configurable: true,
        writable: true,
        value: fakeSpeak,
      });
    } catch {
      synth.speak = fakeSpeak;
    }
  });
}

async function ttsCalls(page: Page): Promise<Array<{ text: string; lang: string; hasVoice: boolean }>> {
  return page.evaluate(
    () =>
      (window as unknown as { __ttsCalls?: Array<{ text: string; lang: string; hasVoice: boolean }> })
        .__ttsCalls ?? [],
  );
}

test('TTS gagal di /kana: title tombol bicara menampilkan pesan error dan tombol Kembali tetap bisa diklik', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await instrumentSpeechSynthesis(page);
  await page.goto('/kana?from=/lessons/LES-WS-002');
  await expect(page.getByRole('heading', { name: /Tabel Hiragana/ })).toBeVisible();

  // Pilih あ agar panel detail (dengan SpeechButton) muncul.
  await page.getByRole('button', { name: /^あ/ }).first().click();

  const speechButton = page.locator('button[data-testid^="tts-btn-"]:visible').first();
  await expect(speechButton).toBeVisible();
  await speechButton.click();

  // synthesis-failed (dan retry tanpa voice yang juga gagal) -> pesan Indonesia di title.
  await expect(speechButton).toHaveAttribute('title', /Suara bahasa Jepang gagal dimuat/, {
    timeout: 15_000,
  });
  await expect(speechButton).toBeEnabled();

  const calls = await ttsCalls(page);
  expect(calls.length).toBeGreaterThanOrEqual(1);
  expect(calls[0]?.text).toContain('あ');

  // Tombol kembali ke lesson tetap bisa diklik setelah error.
  await page.getByRole('link', { name: /Kembali ke pelajaran/ }).first().click();
  await expect(page).toHaveURL(/\/lessons\/LES-WS-002/);

  expect(pageErrors).toEqual([]);
});

test('ListeningAudioPlayer menampilkan banner role="alert" saat TTS gagal', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));

  await instrumentSpeechSynthesis(page);
  await page.goto('/lessons/LES-LST-001');

  // Listening passages now ship pre-generated MP3s as the primary source.
  // Force the media element into its error state (invalid src + load())
  // so the player falls back to the TTS path under test here. (Routing
  // interception cannot reach requests issued by the service worker.)
  await expect(page.locator('audio[data-testid^="listening-audio-"]').first()).toBeVisible({
    timeout: 15_000,
  });
  await page.evaluate(() => {
    const el = document.querySelector<HTMLAudioElement>('audio[data-testid^="listening-audio-"]');
    if (el) {
      el.src = '/audio/listening/does-not-exist.mp3';
      el.load();
    }
  });

  const playButton = page.locator('button[data-testid^="listening-play-btn-"]').first();
  await expect(playButton).toBeVisible({ timeout: 15_000 });

  const playTestId = await playButton.getAttribute('data-testid');
  const speechId = (playTestId ?? '').replace('listening-play-btn-', '');
  expect(speechId).toBeTruthy();

  const player = page.locator(`[data-testid="listening-player-${speechId}"]`);
  await playButton.scrollIntoViewIfNeeded();
  await playButton.click();

  const alert = player.getByRole('alert');
  await expect(alert).toBeVisible({ timeout: 15_000 });
  await expect(alert).toContainText('Suara bahasa Jepang gagal dimuat');
  await expect(alert).toContainText('koneksi');

  const calls = await ttsCalls(page);
  expect(calls.length).toBeGreaterThanOrEqual(1);

  expect(pageErrors).toEqual([]);
});
