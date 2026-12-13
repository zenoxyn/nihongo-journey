import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { LocalStorageAdapter, StorageWriteError } from '@/src/persistence';
import {
  AchievementService,
  AttemptService,
  ExportImportService,
  PersonalVocabService,
  ProgressService,
  ReviewScheduler,
  SettingsService,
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
    }),
    [storage]
  );

  const [settings, setSettings] = useState<UserSettings>(() => services.settings.getSettings());
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => getSystemPrefersDark());
  const [revision, setRevision] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp harus digunakan di dalam AppProvider');
  return ctx;
}
