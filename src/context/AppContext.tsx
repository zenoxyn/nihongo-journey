import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { isAppStorageKey, LocalStorageAdapter, StorageWriteError } from '@/src/persistence';
import {
  AchievementService,
  AttemptService,
  ExportImportService,
  MistakeNotebookService,
  PersonalVocabService,
  ProgressService,
  ReviewScheduler,
  SettingsService,
  WritingProgressService,
  XpService,
} from '@/src/services';
import type { UserSettings } from '@/src/types/user';

export interface ToastMessage {
  id: string;
  message: string;
  variant: 'info' | 'success' | 'error';
}

interface AppContextValue {
  storage: LocalStorageAdapter;
  storageIsPersistent: boolean;
  settings: UserSettings;
  resolvedTheme: 'light' | 'dark';
  toggleTheme: () => void;
  revision: number;
  bumpRevision: () => void;
  updateSettings: (patch: Partial<UserSettings>) => UserSettings;
  resetSettings: () => UserSettings;
  dueNowCount: number;
  services: {
    settings: SettingsService;
    progress: ProgressService;
    attempts: AttemptService;
    review: ReviewScheduler;
    personalVocab: PersonalVocabService;
    xp: XpService;
    achievements: AchievementService;
    exportImport: ExportImportService;
    mistakes: MistakeNotebookService;
    writing: WritingProgressService;
  };
  toasts: ToastMessage[];
  showToast: (message: string, variant?: ToastMessage['variant']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const storage = useMemo(() => new LocalStorageAdapter(), []);
  const services = useMemo(
    () => ({
      settings: new SettingsService(storage),
      progress: new ProgressService(storage),
      attempts: new AttemptService(storage),
      review: new ReviewScheduler(storage),
      personalVocab: new PersonalVocabService(storage),
      xp: new XpService(storage),
      achievements: new AchievementService(storage),
      exportImport: new ExportImportService(storage),
      mistakes: new MistakeNotebookService(storage),
      writing: new WritingProgressService(storage),
    }),
    [storage]
  );

  const [settings, setSettings] = useState<UserSettings>(() => services.settings.getSettings());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => getSystemPrefersDark());
  const [revision, setRevision] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [showOtherTabWarning, setShowOtherTabWarning] = useState(false);
  const otherTabDismissedAtRef = useRef(0);
  const [showUpdateBanner, setShowUpdateBanner] = useState(false);
  const updateRegistrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const updateAcceptedRef = useRef(false);

  const resolvedTheme: 'light' | 'dark' =
    settings.theme === 'dark' || (settings.theme === 'system' && systemPrefersDark)
      ? 'dark'
      : 'light';

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const bumpRevision = useCallback(() => {
    setRevision((r) => r + 1);
  }, []);

  const showToast = useCallback(
    (message: string, variant: ToastMessage['variant'] = 'info') => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const storageIsPersistent = storage.isPersistent;

  useEffect(() => {
    if (!storageIsPersistent) {
      showToast(
        'Penyimpanan persisten tidak tersedia di browser ini. Progres hanya tersimpan selama tab terbuka — ekspor cadangan dari Pengaturan secara berkala.',
        'error'
      );
    }
  }, [storageIsPersistent, showToast]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handler = (e: StorageEvent) => {
      if (!isAppStorageKey(e.key)) return;
      if (Date.now() - otherTabDismissedAtRef.current < 10_000) return;
      setShowOtherTabWarning(true);
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  const dismissOtherTabWarning = useCallback(() => {
    setShowOtherTabWarning(false);
    otherTabDismissedAtRef.current = Date.now();
  }, []);

  // Service-worker update prompt: a new worker is waiting. Accepting sends
  // SKIP_WAITING; the controllerchange listener then reloads exactly once.
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const onUpdate = (e: Event) => {
      const detail = (e as CustomEvent<{ registration?: ServiceWorkerRegistration }>).detail;
      if (detail?.registration) updateRegistrationRef.current = detail.registration;
      setShowUpdateBanner(true);
    };
    const onControllerChange = () => {
      if (updateAcceptedRef.current) window.location.reload();
    };
    window.addEventListener('nihongo:update-available', onUpdate);
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    return () => {
      window.removeEventListener('nihongo:update-available', onUpdate);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  const acceptSwUpdate = useCallback(() => {
    updateAcceptedRef.current = true;
    setShowUpdateBanner(false);
    const worker =
      updateRegistrationRef.current?.waiting ?? updateRegistrationRef.current?.installing;
    worker?.postMessage({ type: 'SKIP_WAITING' });
  }, []);

  // Storage hydration gate: the IndexedDB-hybrid backend preloads any
  // overflowed keys asynchronously; children must not read/write user
  // data until that (and boot migrations/journal recovery) finished.
  // Synchronous backends resolve immediately, so this is a no-op there.
  const [storageReady, setStorageReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void storage.ready.then(() => {
      if (!cancelled) {
        setSettings(services.settings.getSettings());
        setStorageReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [storage, services]);

  const updateSettings = useCallback(
    (patch: Partial<UserSettings>) => {
      try {
        const next = services.settings.updateSettings(patch);
        setSettings(next);
        setRevision((r) => r + 1);
        return next;
      } catch (err) {
        showToast(
          err instanceof StorageWriteError || err instanceof Error
            ? err.message
            : 'Gagal menyimpan perubahan. Penyimpanan penuh atau tidak tersedia.',
          'error'
        );
        return services.settings.getSettings();
      }
    },
    [services, showToast]
  );

  const toggleTheme = useCallback(() => {
    const nextTheme = resolvedTheme === 'dark' ? 'light' : 'dark';
    const result = updateSettings({ theme: nextTheme });
    if (result.theme === nextTheme) {
      showToast(
        nextTheme === 'dark' ? 'Mode gelap diaktifkan.' : 'Mode terang diaktifkan.',
        'info'
      );
    }
  }, [resolvedTheme, updateSettings, showToast]);

  const resetSettings = useCallback(() => {
    try {
      const next = services.settings.resetSettings();
      setSettings(next);
      setRevision((r) => r + 1);
      return next;
    } catch (err) {
      showToast(
        err instanceof StorageWriteError || err instanceof Error
          ? err.message
          : 'Gagal menyimpan perubahan. Penyimpanan penuh atau tidak tersedia.',
        'error'
      );
      return services.settings.getSettings();
    }
  }, [services, showToast]);

  const dueNowCount = useMemo(() => {
    void revision;
    return services.review.getDueCounts(new Date().toISOString(), settings.timezone).dueNow;
  }, [services, settings.timezone, revision]);

  if (!storageReady) {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-busy="true"
        className="theme-card p-8 text-center text-sm text-[var(--color-muted)] m-4"
      >
        Memuat data belajar...
      </div>
    );
  }

  const value: AppContextValue = {
    storage,
    storageIsPersistent,
    settings,
    resolvedTheme,
    toggleTheme,
    revision,
    bumpRevision,
    updateSettings,
    resetSettings,
    dueNowCount,
    services,
    toasts,
    showToast,
    dismissToast,
  };

  return (
    <AppContext.Provider value={value}>
      {showOtherTabWarning ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs sm:text-sm border-b border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]"
        >
          <span className="flex-1 min-w-[200px]">
            {
              'Data diperbarui di tab lain. Perubahan di tab ini bisa tertimpa — muat ulang halaman untuk melihat data terbaru.'
            }
          </span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-3 py-1.5 rounded-md border border-[var(--color-border)] font-medium"
          >
            Muat ulang
          </button>
          <button
            type="button"
            onClick={dismissOtherTabWarning}
            aria-label="Tutup"
            className="px-3 py-1.5 rounded-md font-medium text-[var(--color-text-secondary)]"
          >
            Tutup
          </button>
        </div>
      ) : null}
      {showUpdateBanner ? (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-xs sm:text-sm border-b border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text)]"
        >
          <span className="flex-1 min-w-[200px]">
            Versi baru aplikasi tersedia. Muat ulang untuk menggunakannya — progres belajarmu
            aman tersimpan.
          </span>
          <button
            type="button"
            onClick={acceptSwUpdate}
            className="px-3 py-1.5 rounded-md border border-[var(--color-border)] font-medium"
          >
            Muat ulang
          </button>
          <button
            type="button"
            onClick={() => setShowUpdateBanner(false)}
            aria-label="Tutup"
            className="px-3 py-1.5 rounded-md font-medium text-[var(--color-text-secondary)]"
          >
            Nanti
          </button>
        </div>
      ) : null}
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp harus digunakan di dalam AppProvider');
  return ctx;
}
