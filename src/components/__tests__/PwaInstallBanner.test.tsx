import './setup-dom';
import assert from 'node:assert/strict';
import test from 'node:test';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { PwaInstallBanner } from '@/src/components/PwaInstallBanner';
import { AppProvider } from '@/src/context/AppContext';
import {
  PWA_INSTALL_DISMISSED_AT_STORAGE_KEY,
  detectIsIosSafari,
  detectIsStandalone,
} from '@/src/hooks/usePwaInstall';

async function renderWithProviders(node: React.ReactNode) {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(<AppProvider>{node}</AppProvider>);
  });
  // Flush the storage-ready gate promise + effects before asserting.
  await act(async () => {
    await Promise.resolve();
  });
  return {
    container,
    unmount() {
      act(() => root.unmount());
      container.remove();
    },
  };
}

function resetPwaDismissal(): void {
  window.localStorage.removeItem(PWA_INSTALL_DISMISSED_AT_STORAGE_KEY);
}

/** jsdom tidak punya matchMedia; stub per skenario SEBELUM render. */
function stubMatchMedia(standalone: boolean): void {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: (query: string) => ({
      matches: query.includes('standalone') ? standalone : false,
      media: query,
      onchange: null,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {
        return false;
      },
    }),
  });
}

interface SyntheticInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

function createInstallPromptEvent(outcome: 'accepted' | 'dismissed') {
  let promptCalls = 0;
  const event = new window.Event('beforeinstallprompt', {
    cancelable: true,
  }) as SyntheticInstallPromptEvent;
  event.prompt = async () => {
    promptCalls += 1;
  };
  event.userChoice = Promise.resolve({ outcome, platform: 'web' });
  return { event, promptCalls: () => promptCalls };
}

async function clickTestId(container: HTMLElement, testId: string): Promise<void> {
  const element = container.querySelector(`[data-testid="${testId}"]`);
  assert.ok(element, `elemen ${testId} tidak ditemukan`);
  await act(async () => {
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  });
}

// ---------------------------------------------------------------------------
// Detektor murni (tanpa DOM)
// ---------------------------------------------------------------------------

test('[component] detectIsIosSafari hanya true untuk Safari di iPhone/iPadOS', () => {
  const iphoneSafari =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
  const iphoneChrome =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1';
  const ipadOsSafari =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15';
  const androidChrome =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';
  const desktopChrome =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

  assert.equal(detectIsIosSafari(iphoneSafari, 'iPhone', 5), true, 'iPhone Safari');
  assert.equal(detectIsIosSafari(iphoneChrome, 'iPhone', 5), false, 'iPhone CriOS');
  assert.equal(detectIsIosSafari(ipadOsSafari, 'MacIntel', 5), true, 'iPadOS Safari (MacIntel)');
  assert.equal(detectIsIosSafari(androidChrome, 'Linux armv8l', 5), false, 'Android Chrome');
  assert.equal(detectIsIosSafari(desktopChrome, 'Win32', 0), false, 'desktop Chrome');
});

test('[component] detectIsStandalone menggabungkan display-mode dan navigator.standalone', () => {
  assert.equal(detectIsStandalone(true, undefined), true);
  assert.equal(detectIsStandalone(false, true), true);
  assert.equal(detectIsStandalone(false, undefined), false);
});

// ---------------------------------------------------------------------------
// Banner
//
// URUTAN PENTING: hook memakai cache module-level (cachedDeferredPrompt) yang
// tidak punya API reset. Test "tanpa prompt" WAJIB berjalan sebelum test mana
// pun yang mendispatch `beforeinstallprompt`, kalau tidak cache bocor dan
// banner akan muncul padahal seharusnya null.
// ---------------------------------------------------------------------------

test('[component] tanpa prompt dan bukan iOS: banner tidak render dan tidak throw', async () => {
  resetPwaDismissal();
  stubMatchMedia(false);
  const { container, unmount } = await renderWithProviders(<PwaInstallBanner />);
  assert.equal(container.querySelector('[data-testid="pwa-install-banner"]'), null);
  assert.equal(container.querySelector('[data-testid="pwa-install-ios-hint"]'), null);
  unmount();
});

test('[component] mode standalone menyembunyikan banner walau prompt tersedia', async () => {
  resetPwaDismissal();
  stubMatchMedia(false);
  const first = await renderWithProviders(<PwaInstallBanner />);
  const { event } = createInstallPromptEvent('accepted');
  await act(async () => {
    window.dispatchEvent(event);
  });
  assert.ok(first.container.querySelector('[data-testid="pwa-install-banner"]'));
  first.unmount();

  stubMatchMedia(true);
  const second = await renderWithProviders(<PwaInstallBanner />);
  assert.equal(second.container.querySelector('[data-testid="pwa-install-banner"]'), null);
  second.unmount();
});

test('[component] banner Chrome: klik Pasang memanggil prompt sekali lalu hilang setelah accepted', async () => {
  resetPwaDismissal();
  stubMatchMedia(false);
  const { container, unmount } = await renderWithProviders(<PwaInstallBanner />);
  const { event, promptCalls } = createInstallPromptEvent('accepted');
  await act(async () => {
    window.dispatchEvent(event);
  });
  assert.ok(container.querySelector('[data-testid="pwa-install-banner"]'));

  await clickTestId(container, 'pwa-install-button');
  assert.equal(promptCalls(), 1);
  assert.equal(container.querySelector('[data-testid="pwa-install-banner"]'), null);
  unmount();
});

test('[component] dismissal tersimpan permanen dan menahan banner pada render berikutnya', async () => {
  resetPwaDismissal();
  stubMatchMedia(false);
  const first = await renderWithProviders(<PwaInstallBanner />);
  const { event } = createInstallPromptEvent('accepted');
  await act(async () => {
    window.dispatchEvent(event);
  });
  assert.ok(first.container.querySelector('[data-testid="pwa-install-banner"]'));

  await clickTestId(first.container, 'pwa-install-dismiss');
  const stored = window.localStorage.getItem(PWA_INSTALL_DISMISSED_AT_STORAGE_KEY);
  assert.ok(stored, 'flag dismissal tidak tersimpan di localStorage');
  assert.ok(!Number.isNaN(Date.parse(stored)), `nilai dismissal bukan ISO date: ${stored}`);
  first.unmount();

  // Render baru + prompt baru: flag permanen harus tetap menang.
  stubMatchMedia(false);
  const second = await renderWithProviders(<PwaInstallBanner />);
  const { event: secondEvent } = createInstallPromptEvent('accepted');
  await act(async () => {
    window.dispatchEvent(secondEvent);
  });
  assert.equal(second.container.querySelector('[data-testid="pwa-install-banner"]'), null);
  second.unmount();
  resetPwaDismissal();
});
