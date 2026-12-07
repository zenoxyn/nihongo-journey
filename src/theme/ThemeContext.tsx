import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  type AppThemeId,
  THEME_DEFINITIONS,
  THEME_MODE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  type ThemeConceptLabels,
  type ThemeDefinition,
  type ThemeMode,
} from './themes';
import {
  applyThemeToDocument,
  readStoredTheme,
  readStoredThemeMode,
  saveStoredTheme,
  saveStoredThemeMode,
} from './themeStorage';

interface ThemeContextValue {
  themeId: AppThemeId;
  themeMode: ThemeMode;
  theme: ThemeDefinition;
  labels: ThemeConceptLabels;
  setTheme: (next: AppThemeId) => AppThemeId;
  setThemeMode: (next: ThemeMode) => ThemeMode;
  toggleThemeMode: () => ThemeMode;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [themeId, setThemeId] = useState<AppThemeId>(() => readStoredTheme());
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => readStoredThemeMode());

  useEffect(() => {
    applyThemeToDocument(themeId, themeMode);
  }, [themeId, themeMode]);

  // Sync across tabs if user changes theme or mode in another browser tab
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY || e.key === THEME_MODE_STORAGE_KEY) {
        const nextTheme = readStoredTheme();
        const nextMode = readStoredThemeMode();
        setThemeId(nextTheme);
        setThemeModeState(nextMode);
        applyThemeToDocument(nextTheme, nextMode);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const setTheme = useCallback(
    (next: AppThemeId): AppThemeId => {
      const validated = saveStoredTheme(next);
      applyThemeToDocument(validated, themeMode);
      setThemeId(validated);
      return validated;
    },
    [themeMode]
  );

  const setThemeMode = useCallback(
    (next: ThemeMode): ThemeMode => {
      const validated = saveStoredThemeMode(next);
      applyThemeToDocument(themeId, validated);
      setThemeModeState(validated);
      return validated;
    },
    [themeId]
  );

  const toggleThemeMode = useCallback((): ThemeMode => {
    const next: ThemeMode = themeMode === 'light' ? 'dark' : 'light';
    return setThemeMode(next);
  }, [themeMode, setThemeMode]);

  const value = useMemo<ThemeContextValue>(() => {
    const def = THEME_DEFINITIONS[themeId];
    return {
      themeId,
      themeMode,
      theme: def,
      labels: def.labels,
      setTheme,
      setThemeMode,
      toggleThemeMode,
    };
  }, [themeId, themeMode, setTheme, setThemeMode, toggleThemeMode]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme harus digunakan di dalam ThemeProvider');
  }
  return ctx;
}
