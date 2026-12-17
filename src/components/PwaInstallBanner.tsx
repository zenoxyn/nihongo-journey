import { Download, Plus, Share, X } from 'lucide-react';
import { useState } from 'react';
import {
  isPwaInstallDismissed,
  setPwaInstallDismissedAt,
  usePwaInstall,
} from '@/src/hooks/usePwaInstall';

/**
 * Banner "Pasang Aplikasi" di Dashboard.
 * - Chrome/Android/desktop: tombol prompt install native.
 * - Safari iOS: hint Bagikan -> Tambah ke Layar Utama (tidak bisa prompt).
 * - Standalone/dismissed/browser lain: tidak render.
 */
export function PwaInstallBanner() {
  const { canPrompt, isIosSafari, isStandalone, promptInstall } = usePwaInstall();
  // Flag permanen dibaca sekali saat mount; "hidden sesi ini" murni state lokal.
  const [dismissedPermanently] = useState<boolean>(() => isPwaInstallDismissed());
  const [hiddenThisSession, setHiddenThisSession] = useState(false);

  if (isStandalone || dismissedPermanently || hiddenThisSession) return null;
  if (!canPrompt && !isIosSafari) return null;

  const handleInstallClick = async (): Promise<void> => {
    const outcome = await promptInstall();
    if (outcome === 'dismissed') {
      setPwaInstallDismissedAt(new Date().toISOString());
    }
    // accepted & unavailable: cukup sembunyikan untuk sesi ini.
    setHiddenThisSession(true);
  };

  const handleDismissClick = (): void => {
    setPwaInstallDismissedAt(new Date().toISOString());
    setHiddenThisSession(true);
  };

  return (
    <section
      data-testid="pwa-install-banner"
      aria-label="Pasang aplikasi"
      className="no-print theme-card p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-4"
    >
      <p className="flex-1 text-xs sm:text-sm text-[var(--color-text-secondary)]">
        <span className="font-medium text-[var(--color-text)]">Pasang Nihongo Journey di HP. </span>
        Buka seperti aplikasi biasa dan tetap bisa belajar offline — progres belajarmu tetap
        tersimpan di perangkat ini.
      </p>

      {canPrompt && (
        <button
          type="button"
          data-testid="pwa-install-button"
          onClick={() => void handleInstallClick()}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 theme-btn-primary text-xs font-medium whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Pasang Aplikasi
        </button>
      )}

      {!canPrompt && isIosSafari && (
        <p
          data-testid="pwa-install-ios-hint"
          className="flex flex-wrap items-center gap-1 text-xs sm:text-sm text-[var(--color-text-secondary)]"
        >
          Ketuk <Share className="w-3.5 h-3.5" aria-hidden="true" /> Bagikan →{' '}
          <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Tambah ke Layar Utama.
        </p>
      )}

      <button
        type="button"
        data-testid="pwa-install-dismiss"
        aria-label="Tutup pemberitahuan pemasangan"
        onClick={handleDismissClick}
        className="self-start sm:self-center shrink-0 inline-flex items-center justify-center p-1.5 rounded-lg text-[var(--color-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-surface-subtle)] transition-colors"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </section>
  );
}
