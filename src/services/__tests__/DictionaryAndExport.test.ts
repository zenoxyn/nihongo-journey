import assert from 'node:assert/strict';
import test from 'node:test';
import { createMemoryStorage, LocalStorageAdapter } from '@/src/persistence';
import {
  filterKana,
  searchGrammar,
  searchKanji,
  searchVocabulary,
} from '@/src/services/DictionarySearch';
import { ExportImportService } from '@/src/services/ExportImportService';
import { PersonalVocabService } from '@/src/services/PersonalVocabService';
import { ReviewScheduler } from '@/src/services/ReviewScheduler';
import { SettingsService } from '@/src/services/SettingsService';

test('DictionarySearch supports romaji, macron-stripped romaji, kana, kanji, and Indonesian meaning', () => {
  assert.ok(searchVocabulary('ohayou').some((v) => v.kana === 'おはようございます'));
  assert.ok(searchVocabulary('selamat pagi').some((v) => v.contentKey === 'VOC-001'));
  assert.ok(searchKanji('matahari').some((k) => k.kanjiChar === '日'));
  assert.ok(searchGrammar('topik').length >= 1);
  assert.equal(filterKana('hiragana').length, 104);
  assert.equal(filterKana('katakana').length, 116);
});

test('PersonalVocabService soft-deletes and suspends SRS card, and ExportImportService round-trips cleanly', async () => {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  const pv = new PersonalVocabService(storage);
  const scheduler = new ReviewScheduler(storage);
  const exporter = new ExportImportService(storage);
  const t0 = '2026-11-20T05:00:00.000Z';

  const created = pv.create(
    { word: '桜', reading: 'さくら', meaningId: 'bunga sakura', notes: 'Musim semi' },
    t0
  );
  assert.equal(pv.listActive().length, 1);
  assert.equal(scheduler.getActiveCards().length, 1);

  const exportedJson = JSON.stringify(exporter.exportAll(t0));

  // Soft delete suspends card
  pv.softDelete(created.id, '2026-11-20T05:05:00.000Z');
  assert.equal(pv.listActive().length, 0);
  assert.equal(scheduler.getActiveCards().length, 0);

  // Import replace restores exact snapshot
  const summary = exporter.importJson(exportedJson, 'replace');
  assert.equal(summary.personalVocabCount, 1);
  assert.equal(pv.listActive().length, 1);
  assert.equal(scheduler.getActiveCards().length, 1);

  // Reject malformed import
  assert.throws(() => exporter.importJson('{"bad": true}', 'replace'));

  await exporter.resetAllData();
  assert.equal(pv.listActive().length, 0);
});

test('SettingsService persists theme preference and ExportImportService preserves or defaults theme', () => {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  const settingsSvc = new SettingsService(storage);
  const exporter = new ExportImportService(storage);
  const t0 = '2026-11-20T05:00:00.000Z';

  assert.equal(settingsSvc.getSettings().theme, 'light');

  const darkSettings = settingsSvc.updateSettings({ theme: 'dark' });
  assert.equal(darkSettings.theme, 'dark');
  assert.equal(settingsSvc.getSettings().theme, 'dark');

  const exported = exporter.exportAll(t0);
  assert.equal(exported.settings.theme, 'dark');

  settingsSvc.updateSettings({ theme: 'system' });
  assert.equal(settingsSvc.getSettings().theme, 'system');

  exporter.importJson(JSON.stringify(exported), 'replace');
  assert.equal(settingsSvc.getSettings().theme, 'dark');

  // Legacy export payload without `theme` field must default cleanly to 'light'
  const legacyPayload = JSON.parse(JSON.stringify(exported));
  delete legacyPayload.settings.theme;
  exporter.importJson(JSON.stringify(legacyPayload), 'replace');
  assert.equal(settingsSvc.getSettings().theme, 'light');
});
