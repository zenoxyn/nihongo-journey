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

const THEME_DISPLAY_FONTS: Partial<Record<AppThemeId, { id: string; href: string }>> = {
  rpg: {
    id: 'theme-display-font-rpg',
    href: 'https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&display=swap',
  },
  travel: {
    id: 'theme-display-font-travel',
    href: 'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,500&display=swap',
  },
};

/** Lazily load the display font of the active non-default theme only
 * (the default theme's Shippori Mincho ships in index.html). */
export function ensureThemeDisplayFont(themeId: AppThemeId): void {
  if (typeof document === 'undefined') return;
  const def = THEME_DISPLAY_FONTS[themeId];
  if (!def || document.getElementById(def.id)) return;
  const link = document.createElement('link');
  link.id = def.id;
  link.rel = 'stylesheet';
  link.href = def.href;
  document.head.appendChild(link);
}

export function applyThemeToDocument(themeId: AppThemeId, mode: ThemeMode = 'light'): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', themeId);
  root.setAttribute('data-theme-mode', mode);
  // Ensure legacy dark-mode class never bleeds into multi-theme CSS variables
  root.classList.remove('dark');
  ensureThemeDisplayFont(themeId);
}
