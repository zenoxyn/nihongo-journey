import './setup-dom';
import assert from 'node:assert/strict';
import test from 'node:test';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { AppProvider, useApp } from '@/src/context/AppContext';
import { JapaneseText, RomajiText } from '@/src/components/JapaneseText';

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

test('[component] JapaneseText shows reading line and romaji with default settings', async () => {
  const { container, unmount } = await renderWithProviders(
    <JapaneseText text="日本" reading="にほん" romaji="nihon" />,
  );
  const text = container.textContent ?? '';
  assert.ok(text.includes('日本'), `teks utama hilang: ${text}`);
  assert.ok(text.includes('にほん'), `baris bacaan hilang: ${text}`);
  assert.ok(text.includes('nihon'), `romaji hilang: ${text}`);
  unmount();
});

test('[component] turning showRomaji off hides romaji but keeps the reading line', async () => {
  function ToggleRomaji() {
    const { settings, updateSettings } = useApp();
    return (
      <>
        <button
          type="button"
          data-testid="toggle-romaji"
          onClick={() => updateSettings({ showRomaji: !settings.showRomaji })}
        >
          Toggle romaji
        </button>
        <JapaneseText text="日本" reading="にほん" romaji="nihon" />
      </>
    );
  }
  const { container, unmount } = await renderWithProviders(<ToggleRomaji />);
  assert.ok((container.textContent ?? '').includes('nihon'));
  const button = container.querySelector('[data-testid="toggle-romaji"]');
  assert.ok(button, 'tombol toggle tidak ditemukan');
  act(() => {
    button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  });
  const after = container.textContent ?? '';
  assert.ok(!after.includes('nihon'), `romaji masih tampil setelah dimatikan: ${after}`);
  assert.ok(after.includes('にほん'), `baris bacaan ikut hilang: ${after}`);
  unmount();
});

test('[component] RomajiText renders nothing when romaji display is off and not content', async () => {
  function HideRomaji() {
    const { updateSettings } = useApp();
    return (
      <>
        <button
          type="button"
          data-testid="hide-romaji"
          onClick={() => updateSettings({ showRomaji: false })}
        >
          Sembunyikan
        </button>
        <RomajiText romaji="nihon" />
        <RomajiText romaji="always" isContent />
      </>
    );
  }
  const { container, unmount } = await renderWithProviders(<HideRomaji />);
  const button = container.querySelector('[data-testid="hide-romaji"]');
  assert.ok(button);
  act(() => {
    button.dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  });
  const text = container.textContent ?? '';
  assert.ok(!text.includes('nihon'), `RomajiText biasa masih tampil: ${text}`);
  assert.ok(text.includes('always'), `RomajiText isContent harus tetap tampil: ${text}`);
  unmount();
});
