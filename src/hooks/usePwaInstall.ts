import { useCallback, useEffect, useState } from 'react';

/**
 * Event `beforeinstallprompt` (Chrome/Edge). Belum ada di lib.dom.d.ts,
 * jadi tipenya dideklarasikan sendiri di sini.
 * https://developer.mozilla.org/en-US/docs/Web/API/BeforeInstallPromptEvent
 */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PwaInstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

export interface UsePwaInstallResult {
  /** Event prompt Chrome yang tertunda; null bila belum/sudah tidak tersedia. */
  deferredPrompt: BeforeInstallPromptEvent | null;
  /** true bila berjalan standalone (terinstal) ATAU seluruhnya tidak bisa prompt. */
  isStandalone: boolean;
  /** true hanya untuk Safari iOS/iPadOS yang belum standalone. */
  isIosSafari: boolean;
  /** true bila tombol "Pasang Aplikasi" boleh ditampilkan (Android/desktop Chrome). */
  canPrompt: boolean;
  /** Panggil HANYA dari click handler. */
  promptInstall: () => Promise<PwaInstallOutcome>;
}

// ---------------------------------------------------------------------------
// Deteksi murni (bisa dites tanpa DOM)
// ---------------------------------------------------------------------------

/** `true` bila app berjalan standalone (terinstal) di perangkat ini. */
export function detectIsStandalone(mqMatches: boolean, navStandalone: unknown): boolean {
  return mqMatches || navStandalone === true;
}

/**
 * Deteksi Safari iOS/iPadOS. iPadOS 13+ melaporkan dirinya sebagai `MacIntel`
 * dengan touch points, jadi platform saja tidak cukup.
 */
export function detectIsIosSafari(
  userAgent: string,
  platform: string,
  maxTouchPoints: number
): boolean {
  const isIosDevice =
    /iphone|ipad|ipod/i.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
  const isSafari = /safari/i.test(userAgent) && !/chrome|chromium|crios|fxios|edg/i.test(userAgent);
  return isIosDevice && isSafari;
}

// ---------------------------------------------------------------------------
// Flag dismissal banner (pola GoalStorage: key localStorage sendiri, di luar
// skema UserSettings, sehingga tidak ikut ekspor/impor JSON)
// ---------------------------------------------------------------------------

export const PWA_INSTALL_DISMISSED_AT_STORAGE_KEY = 'nihongo:pwaInstallDismissedAt';

export function getPwaInstallDismissedAt(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(PWA_INSTALL_DISMISSED_AT_STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Akses storage bisa gagal (private mode / kuota) — jangan sampai crash. */
export function setPwaInstallDismissedAt(iso: string): void {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(PWA_INSTALL_DISMISSED_AT_STORAGE_KEY, iso);
  } catch {
    // Diamkan: banner hanya tidak akan tersembunyi permanen.
  }
}

export function isPwaInstallDismissed(): boolean {
  return getPwaInstallDismissedAt() !== null;
}

// ---------------------------------------------------------------------------
// Singleton cache module-level
//
// Event `beforeinstallprompt` hanya terpicu sekali per load. Dashboard dan
// Settings sama-sama memakai hook ini, jadi cache harus hidup di level modul:
// instance yang mount belakangan tetap melihat prompt yang sudah tertangkap.
// ---------------------------------------------------------------------------

let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let cachedStandalone = false;
const subscribers = new Set<() => void>();
let listenersRegistered = false;

function notifySubscribers(): void {
  for (const subscriber of subscribers) subscriber();
}

/** Daftarkan listener window sekali saja untuk seumur halaman. */
function ensureListeners(): void {
  if (listenersRegistered || typeof window === 'undefined') return;
  listenersRegistered = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    // Cegah mini-infobar bawaan Chrome; prompt ditampilkan lewat tombol kita.
    event.preventDefault();
    cachedDeferredPrompt = event as BeforeInstallPromptEvent;
    notifySubscribers();
  });

  window.addEventListener('appinstalled', () => {
    cachedDeferredPrompt = null;
    cachedStandalone = true;
    notifySubscribers();
  });
}

type NavigatorWithStandalone = Navigator & { standalone?: boolean };

function getInitialStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mqMatches =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  const navStandalone = (window.navigator as NavigatorWithStandalone).standalone;
  return cachedStandalone || detectIsStandalone(mqMatches, navStandalone);
}

function getInitialIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const { userAgent, platform, maxTouchPoints } = window.navigator;
  return detectIsIosSafari(userAgent, platform ?? '', maxTouchPoints ?? 0);
}

/**
 * Deteksi mode standalone + prompt pemasangan PWA.
 * Dipakai Dashboard (banner) dan Settings (section permanen).
 */
export function usePwaInstall(): UsePwaInstallResult {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => cachedDeferredPrompt
  );
  // Inisialisasi di useState initializer agar render pertama sudah benar
  // (bukan di effect yang baru jalan setelah paint).
  const [isStandalone, setIsStandalone] = useState<boolean>(getInitialStandalone);
  const [isIosDeviceSafari] = useState<boolean>(getInitialIosSafari);

  useEffect(() => {
    ensureListeners();
    const sync = () => {
      setDeferredPrompt(cachedDeferredPrompt);
      if (cachedStandalone) setIsStandalone(true);
    };
    subscribers.add(sync);
    return () => {
      subscribers.delete(sync);
    };
  }, []);

  // Install dari browser lain saat app terbuka: display-mode berubah.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    if (typeof mediaQuery.addEventListener !== 'function') return;
    const handleChange = (event: MediaQueryListEvent) => {
      setIsStandalone(event.matches || cachedStandalone);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<PwaInstallOutcome> => {
    // Baca cache, bukan state: state instance lain bisa tertinggal.
    const deferred = cachedDeferredPrompt;
    if (!deferred) return 'unavailable';
    try {
      await deferred.prompt();
      const { outcome } = await deferred.userChoice;
      // Prompt bersifat one-shot: kosongkan cache agar semua instance tahu.
      cachedDeferredPrompt = null;
      notifySubscribers();
      return outcome;
    } catch {
      return 'unavailable';
    }
  }, []);

  return {
    deferredPrompt,
    isStandalone,
    isIosSafari: !isStandalone && isIosDeviceSafari,
    canPrompt: deferredPrompt !== null && !isStandalone,
    promptInstall,
  };
}
