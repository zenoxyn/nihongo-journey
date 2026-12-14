import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import { loadAllDatasets } from '@/src/content/contentRegistry';

before(async () => {
  await loadAllDatasets();
});
import {
  createMemoryStorage,
  LocalStorageAdapter,
  type StorageBackend,
} from '@/src/persistence';
import {
  filterKana,
  searchGrammar,
  searchKanji,
  searchVocabulary,
} from '@/src/services/DictionarySearch';
import {
  ExportImportService,
  MAX_IMPORT_BYTES,
} from '@/src/services/ExportImportService';
import { PersonalVocabService } from '@/src/services/PersonalVocabService';
import { ReviewScheduler } from '@/src/services/ReviewScheduler';
import { SettingsService } from '@/src/services/SettingsService';
import { STORAGE_KEYS, type ExportData } from '@/src/types/user';

// Backend kustom: gagal (sekali) pada setItem untuk key tertentu bila diaktifkan.
// Default mati (failKey null) karena konstruktor LocalStorageAdapter menjalankan
// migrasi yang menulis SCHEMA_VERSION; one-shot supaya rollback bisa berhasil.
function createFlakyBackend() {
  const inner = createMemoryStorage();
  const state: { failKey: string | null } = { failKey: null };
  const backend: StorageBackend = {
    getItem: (key) => inner.getItem(key),
    setItem: (key, value) => {
      if (state.failKey === key) {
        state.failKey = null;
        throw new Error('QuotaExceeded');
      }
      inner.setItem(key, value);
    },
    removeItem: (key) => inner.removeItem(key),
  };
  return { backend, state };
}

function seedStorage(storage: LocalStorageAdapter, t0: string): void {
  storage.saveSettings({ ...storage.getSettings(), theme: 'dark' });
  storage.saveProgress([
    {
      lessonId: 'LES-SEED-001',
      status: 'completed',
      firstOpenedAt: t0,
      lastOpenedAt: t0,
      contentCompletedAt: t0,
      evaluationSubmittedAt: null,
      completedAt: t0,
      bestEvaluationPercent: 90,
      bestAttemptId: null,
    },
  ]);
  storage.saveAttempts([
    {
      id: 'attempt-seed',
      assessmentId: 'assess-seed',
      status: 'submitted',
      startedAt: t0,
      expiresAt: null,
      submittedAt: t0,
      scorableCount: 1,
      correctCount: 1,
      scorePercent: 100,
      sectionScores: null,
    },
  ]);
  storage.saveReviewCards([
    {
      id: 'card-seed',
      targetType: 'vocabulary',
      targetId: 'VOC-SEED',
      state: 'review',
      dueAt: t0,
      lastReviewedAt: t0,
      intervalDays: 1,
      reviewCount: 1,
      lapseCount: 0,
      suspendedAt: null,
    },
  ]);
  storage.savePersonalVocab([
    {
      id: 'vocab-seed',
      word: '桜',
      reading: 'さくら',
      meaningId: 'bunga sakura',
      notes: null,
      ownSentence: null,
      vocabularyEntryId: null,
      deletedAt: null,
      createdAt: t0,
      updatedAt: t0,
    },
  ]);
  storage.saveXpEvents([
    {
      id: 'xp-seed',
      eventType: 'lesson_completed',
      xp: 10,
      idempotencyKey: 'xp-seed-key',
      sourceType: 'lesson',
      sourceId: 'LES-SEED-001',
      occurredAt: t0,
      localDate: '2026-11-20',
    },
  ]);
  storage.saveAchievements([
    { id: 'ach-seed', achievementKey: 'first-lesson', unlockedAt: t0 },
  ]);
}

// Payload valid yang berbeda dari seed pada hampir semua koleksi.
function makeImportedPayload(snapshot: unknown, t0: string): Record<string, unknown> {
  const incoming = JSON.parse(JSON.stringify(snapshot)) as Record<string, unknown>;
  incoming.settings = {
    ...(incoming.settings as Record<string, unknown>),
    theme: 'light',
  };
  incoming.progress = [
    {
      lessonId: 'LES-IMPORTED-001',
      status: 'completed',
      firstOpenedAt: t0,
      lastOpenedAt: t0,
      contentCompletedAt: t0,
      evaluationSubmittedAt: null,
      completedAt: t0,
      bestEvaluationPercent: 80,
      bestAttemptId: null,
    },
  ];
  incoming.attempts = [
    {
      id: 'attempt-imported',
      assessmentId: 'assess-imported',
      status: 'submitted',
      startedAt: t0,
      expiresAt: null,
      submittedAt: t0,
      scorableCount: 1,
      correctCount: 1,
      scorePercent: 100,
      sectionScores: null,
    },
  ];
  incoming.reviewCards = [
    {
      id: 'card-imported',
      targetType: 'kanji',
      targetId: 'KANJI-IMPORTED',
      state: 'review',
      dueAt: t0,
      lastReviewedAt: t0,
      intervalDays: 2,
      reviewCount: 2,
      lapseCount: 0,
      suspendedAt: null,
    },
  ];
  incoming.personalVocab = [
    {
      id: 'vocab-imported',
      word: '猫',
      reading: 'ねこ',
      meaningId: 'kucing',
      notes: null,
      ownSentence: null,
      vocabularyEntryId: null,
      deletedAt: null,
      createdAt: t0,
      updatedAt: t0,
    },
  ];
  incoming.xpEvents = [
    {
      id: 'xp-imported',
      eventType: 'lesson_completed',
      xp: 20,
      idempotencyKey: 'xp-imported-key',
      sourceType: 'lesson',
      sourceId: 'LES-IMPORTED-001',
      occurredAt: t0,
      localDate: '2026-11-20',
    },
  ];
  incoming.achievements = [
    { id: 'ach-imported', achievementKey: 'imported-achievement', unlockedAt: t0 },
  ];
  return incoming;
}

function assertAllCollectionsEqual(
  storage: LocalStorageAdapter,
  exporter: ExportImportService,
  t0: string,
  expected: ExportData
): void {
  assert.deepEqual(exporter.exportAll(t0), expected);
  assert.deepEqual(storage.getSettings(), expected.settings);
  assert.deepEqual(storage.getProgress(), expected.progress);
  assert.deepEqual(storage.getAttempts(), expected.attempts);
  assert.deepEqual(storage.getResponses(), expected.responses);
  assert.deepEqual(storage.getReviewCards(), expected.reviewCards);
  assert.deepEqual(storage.getReviewLogs(), expected.reviewLogs);
  assert.deepEqual(storage.getPersonalVocab(), expected.personalVocab);
  assert.deepEqual(storage.getXpEvents(), expected.xpEvents);
  assert.deepEqual(storage.getAchievements(), expected.achievements);
}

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

test('ExportImportService rejects oversize import (>5 MB) without changing stored data', () => {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  const exporter = new ExportImportService(storage);
  const t0 = '2026-11-20T05:00:00.000Z';
  seedStorage(storage, t0);
  const before = exporter.exportAll(t0);

  const oversize = 'x'.repeat(MAX_IMPORT_BYTES + 1);
  assert.throws(() => exporter.importJson(oversize, 'replace'), /ukuran|5 MB/i);
  assert.deepEqual(exporter.exportAll(t0), before);
});

test('ExportImportService rejects future schema version without changing stored data', () => {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  const exporter = new ExportImportService(storage);
  const t0 = '2026-11-20T05:00:00.000Z';
  seedStorage(storage, t0);
  const before = exporter.exportAll(t0);

  const futureVersion = JSON.parse(JSON.stringify(before));
  futureVersion.version = 999;
  assert.throws(
    () => exporter.importJson(JSON.stringify(futureVersion), 'replace'),
    /versi/i
  );
  assert.deepEqual(exporter.exportAll(t0), before);

  const futureSettingsVersion = JSON.parse(JSON.stringify(before));
  futureSettingsVersion.settings.schemaVersion = 999;
  assert.throws(
    () => exporter.importJson(JSON.stringify(futureSettingsVersion), 'replace'),
    /versi/i
  );
  assert.deepEqual(exporter.exportAll(t0), before);
});

test('ExportImportService replace import is atomic: REVIEW_CARDS failure rolls back all collections', () => {
  const { backend, state } = createFlakyBackend();
  // Constructor migration writes SCHEMA_VERSION while failKey is still null.
  const storage = new LocalStorageAdapter(backend);
  const exporter = new ExportImportService(storage);
  const t0 = '2026-11-20T05:00:00.000Z';
  seedStorage(storage, t0);
  const before = exporter.exportAll(t0);
  const incoming = makeImportedPayload(before, t0);

  state.failKey = STORAGE_KEYS.REVIEW_CARDS;
  assert.throws(
    () => exporter.importJson(JSON.stringify(incoming), 'replace'),
    /QuotaExceeded/
  );

  assertAllCollectionsEqual(storage, exporter, t0, before);
});

test('ExportImportService merge import is atomic: XP_EVENTS failure rolls back all collections', () => {
  const { backend, state } = createFlakyBackend();
  // Constructor migration writes SCHEMA_VERSION while failKey is still null.
  const storage = new LocalStorageAdapter(backend);
  const exporter = new ExportImportService(storage);
  const t0 = '2026-11-20T05:00:00.000Z';
  seedStorage(storage, t0);
  const before = exporter.exportAll(t0);
  const incoming = makeImportedPayload(before, t0);

  state.failKey = STORAGE_KEYS.XP_EVENTS;
  assert.throws(
    () => exporter.importJson(JSON.stringify(incoming), 'merge'),
    /QuotaExceeded/
  );

  assertAllCollectionsEqual(storage, exporter, t0, before);
});
