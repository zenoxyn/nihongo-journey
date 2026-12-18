import './setup-dom';
import assert from 'node:assert/strict';
import test from 'node:test';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProvider, useApp } from '@/src/context/AppContext';

/** Probe: render toast dari context + tombol pemicu skenario spam. */
function ToastProbe() {
  const { toasts, showToast } = useApp();
  return (
    <div>
      <ul>
        {toasts.map((t) => (
          <li key={t.id} data-testid="toast-item">
            {t.message}
          </li>
        ))}
      </ul>
      <button
        type="button"
        data-testid="spam-same"
        onClick={() => {
          for (let i = 0; i < 5; i += 1) showToast('Mode terang diaktifkan.', 'info');
        }}
      >
        Spam pesan sama
      </button>
      <button
        type="button"
        data-testid="spam-theme"
        onClick={() => {
          for (let i = 0; i < 6; i += 1) {
            showToast(i % 2 === 0 ? 'Mode terang diaktifkan.' : 'Mode gelap diaktifkan.', 'info', {
              coalesceKey: 'theme',
            });
          }
        }}
      >
        Spam tema bergantian
      </button>
      <button
        type="button"
        data-testid="spam-distinct"
        onClick={() => {
          for (let i = 1; i <= 5; i += 1) showToast(`Pesan ${i}`, 'info');
        }}
      >
        Spam pesan berbeda
      </button>
    </div>
  );
}

async function renderWithProviders() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(
      <AppProvider>
        <ToastProbe />
      </AppProvider>
    );
  });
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

async function clickTestId(container: HTMLElement, testId: string): Promise<void> {
  const element = container.querySelector(`[data-testid="${testId}"]`);
  assert.ok(element, `elemen ${testId} tidak ditemukan`);
  await act(async () => {
    element.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  });
}

function toastTexts(container: HTMLElement): string[] {
  return [...container.querySelectorAll('[data-testid="toast-item"]')].map(
    (el) => el.textContent ?? ''
  );
}

test('[component] spam pesan yang sama tidak menumpuk toast duplikat', async () => {
  const { container, unmount } = await renderWithProviders();
  await clickTestId(container, 'spam-same');
  assert.deepEqual(toastTexts(container), ['Mode terang diaktifkan.']);
  unmount();
});

test('[component] spam tema bergantian dengan coalesceKey menyisakan satu toast terbaru', async () => {
  const { container, unmount } = await renderWithProviders();
  await clickTestId(container, 'spam-theme');
  assert.deepEqual(toastTexts(container), ['Mode gelap diaktifkan.']);
  unmount();
});

test('[component] spam lima pesan berbeda dibatasi maksimal tiga toast', async () => {
  const { container, unmount } = await renderWithProviders();
  await clickTestId(container, 'spam-distinct');
  assert.deepEqual(toastTexts(container), ['Pesan 3', 'Pesan 4', 'Pesan 5']);
  unmount();
});
