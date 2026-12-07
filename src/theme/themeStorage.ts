import { getDefaultStorageBackend, type StorageBackend } from '@/src/persistence/StorageBackend';
import {
  type AppThemeId,
  parseAppThemeId,
  parseThemeMode,
  THEME_MODE_STORAGE_KEY,
  THEME_STORAGE_KEY,
  type ThemeMode,
} from './themes';

export function readStoredTheme(
  backend: StorageBackend = getDefaultStorageBackend()
): AppThemeId {
  try {
    const raw = backend.getItem(THEME_STORAGE_KEY);
    return parseAppThemeId(raw);
  } catch {
    return 'default';
  }
}

export function saveStoredTheme(
  themeId: AppThemeId,
  backend: StorageBackend = getDefaultStorageBackend()
): AppThemeId {
  const valid = parseAppThemeId(themeId);
  try {
    backend.setItem(THEME_STORAGE_KEY, valid);
  } catch {
    // Ignore storage quota errors while still returning validated theme id
  }
  return valid;
}

export function readStoredThemeMode(
  backend: StorageBackend = getDefaultStorageBackend()
): ThemeMode {
  try {
    const raw = backend.getItem(THEME_MODE_STORAGE_KEY);
    return parseThemeMode(raw);
  } catch {
    return 'light';
  }
}

export function saveStoredThemeMode(
  mode: ThemeMode,
  backend: StorageBackend = getDefaultStorageBackend()
): ThemeMode {
  const valid = parseThemeMode(mode);
  try {
    backend.setItem(THEME_MODE_STORAGE_KEY, valid);
  } catch {
    // Ignore storage quota errors while still returning validated mode
  }
  return valid;
}

export function applyThemeToDocument(themeId: AppThemeId, mode: ThemeMode = 'light'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', themeId);
  root.setAttribute('data-theme-mode', mode);
  // Ensure legacy dark-mode class never bleeds into multi-theme CSS variables
  root.classList.remove('dark');
}
