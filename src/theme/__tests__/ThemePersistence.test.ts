import assert from 'node:assert/strict';
import test from 'node:test';
import { createMemoryStorage, LocalStorageAdapter } from '@/src/persistence';
import { SettingsService } from '@/src/services/SettingsService';
import {
  parseAppThemeId,
  parseThemeMode,
  readStoredTheme,
  readStoredThemeMode,
  saveStoredTheme,
  saveStoredThemeMode,
  THEME_DEFINITIONS,
  THEME_MODE_STORAGE_KEY,
  THEME_STORAGE_KEY,
} from '@/src/theme';

test('parseAppThemeId and parseThemeMode validate values and safely fall back to defaults', () => {
  assert.equal(parseAppThemeId('default'), 'default');
  assert.equal(parseAppThemeId('rpg'), 'rpg');
  assert.equal(parseAppThemeId('travel'), 'travel');
  assert.equal(parseAppThemeId('  RPG '), 'rpg');
  assert.equal(parseAppThemeId(null), 'default');
  assert.equal(parseAppThemeId(undefined), 'default');
  assert.equal(parseAppThemeId(''), 'default');
  assert.equal(parseAppThemeId('dark'), 'default');
  assert.equal(parseAppThemeId('invalid-theme'), 'default');

  assert.equal(parseThemeMode('light'), 'light');
  assert.equal(parseThemeMode('dark'), 'dark');
  assert.equal(parseThemeMode('  DARK '), 'dark');
  assert.equal(parseThemeMode(null), 'light');
  assert.equal(parseThemeMode('invalid'), 'light');
});

test('readStoredTheme, saveStoredTheme, and themeMode persist without touching unrelated settings', () => {
  const backend = createMemoryStorage();
  const storage = new LocalStorageAdapter(backend);
  const settingsSvc = new SettingsService(storage);

  // Set unrelated application settings first
  settingsSvc.updateSettings({ masteryThresholdPercent: 90, showRomaji: false });

  // Initial reads default to 'default' and 'light'
  assert.equal(readStoredTheme(backend), 'default');
  assert.equal(readStoredThemeMode(backend), 'light');

  // Corrupt values in localStorage fall back safely
  backend.setItem(THEME_STORAGE_KEY, 'corrupt_value_123');
  backend.setItem(THEME_MODE_STORAGE_KEY, 'sepia');
  assert.equal(readStoredTheme(backend), 'default');
  assert.equal(readStoredThemeMode(backend), 'light');

  // Save 'rpg' + 'dark' and read back
  assert.equal(saveStoredTheme('rpg', backend), 'rpg');
  assert.equal(saveStoredThemeMode('dark', backend), 'dark');
  assert.equal(backend.getItem(THEME_STORAGE_KEY), 'rpg');
  assert.equal(backend.getItem(THEME_MODE_STORAGE_KEY), 'dark');
  assert.equal(readStoredTheme(backend), 'rpg');
  assert.equal(readStoredThemeMode(backend), 'dark');

  // Save 'travel' + 'light' and read back
  assert.equal(saveStoredTheme('travel', backend), 'travel');
  assert.equal(saveStoredThemeMode('light', backend), 'light');
  assert.equal(readStoredTheme(backend), 'travel');
  assert.equal(readStoredThemeMode(backend), 'light');

  // Unrelated user settings must remain intact
  const currentSettings = settingsSvc.getSettings();
  assert.equal(currentSettings.masteryThresholdPercent, 90);
  assert.equal(currentSettings.showRomaji, false);
});

test('All three themes expose light/dark swatches and preserve consistent default menu names', () => {
  const baseLabels = THEME_DEFINITIONS.default.labels;

  for (const id of ['default', 'rpg', 'travel'] as const) {
    const def = THEME_DEFINITIONS[id];
    assert.equal(def.id, id);
    assert.ok(def.name.length > 0);
    assert.ok(def.description.length > 0);
    assert.equal(def.swatches.length, 4);
    assert.equal(def.darkSwatches.length, 4);

    // Menu names remain identical to Default across every theme
    assert.equal(def.labels.navDashboard, baseLabels.navDashboard);
    assert.equal(def.labels.navCurriculum, baseLabels.navCurriculum);
    assert.equal(def.labels.navReview, baseLabels.navReview);
    assert.equal(def.labels.navDictionary, baseLabels.navDictionary);
    assert.equal(def.labels.navPractice, baseLabels.navPractice);
    assert.equal(def.labels.navSimulator, baseLabels.navSimulator);
    assert.equal(def.labels.navProgress, baseLabels.navProgress);
    assert.equal(def.labels.navPersonalVocab, baseLabels.navPersonalVocab);
    assert.equal(def.labels.navSettings, baseLabels.navSettings);
  }
});
