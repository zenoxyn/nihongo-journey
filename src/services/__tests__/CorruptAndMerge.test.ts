import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import { XP_CONFIG } from '@/src/config/gamification';
import { loadAllAssessments } from '@/src/content/contentRegistry';
import {
  createMemoryStorage,
  DEFAULT_USER_SETTINGS,
  isAppStorageKey,
  LocalStorageAdapter,
} from '@/src/persistence';
import { AttemptService } from '@/src/services/AttemptService';
import { ExportImportService } from '@/src/services/ExportImportService';
import { XpService } from '@/src/services/XpService';
import {
  readStoredTheme,
  readStoredThemeMode,
  saveStoredTheme,
  saveStoredThemeMode,
} from '@/src/theme/themeStorage';
import { STORAGE_KEYS } from '@/src/types/user';

const T0 = '2026-11-20T01:00:00.000Z';
const T1 = '2026-11-20T02:00:00.000Z';
const T2 = '2026-11-20T03:00:00.000Z';

// Assessments are lazy-loaded per file; preload once so the synchronous
// AttemptService lookups below can resolve seeded attempts.
before(async () => {
  await loadAllAssessments();
});

function makeProgress(lessonId: string, at: string) {
  return {
    lessonId,
    status: 'in_progress' as const,
    firstOpenedAt: at,
    lastOpenedAt: at,
    contentCompletedAt: null,
    evaluationSubmittedAt: null,
    completedAt: null,
    bestEvaluationPercent: null,
    bestAttemptId: null,
  };
}

function makeValidResponse(attemptId: string) {
  return {
    id: 'resp-orphan',
    attemptId,
    questionId: 'Q-ORPHAN',
    position: 1,
    presentedOptions: null,
    response: 'a',
    isCorrect: true,
    answeredAt: T0,
    timeSpentMs: 100,
    questionSnapshot: {
      contentKey: 'Q-ORPHAN',
      questionType: 'multiple_choice',
      prompt: 'Pilih jawaban',
      options: null,
      context: null,
      passageId: null,
      assessmentSectionId: null,
      romajiIsContent: false,
      correctAnswer: 'a',
      acceptedAnswers: null,
      acceptedOrders: null,
      explanation: 'Penjelasan',
      contentHash: 'hash-orphan',
    },
  };
}

test('isAppStorageKey only matches nihongo: keys and excludes the storage probe', () => {
  assert.equal(isAppStorageKey(STORAGE_KEYS.PROGRESS), true);
  assert.equal(isAppStorageKey('nihongo:importBackup'), true);
  assert.equal(isAppStorageKey('nihongo:storage-probe'), false);
  assert.equal(isAppStorageKey('nihongo-journey-theme'), false);
  assert.equal(isAppStorageKey('other:key'), false);
  assert.equal(isAppStorageKey(''), false);
  assert.equal(isAppStorageKey(null), false);
  assert.equal(isAppStorageKey(undefined), false);
});

test('import journal: new adapter instance at boot restores snapshot and clears journal', () => {
  const backend = createMemoryStorage();
  const storage = new LocalStorageAdapter(backend);
  const originalProgress = [makeProgress('LES-ORIGINAL', T0)];
  storage.saveProgress(originalProgress);
  storage.saveSettings({ ...storage.getSettings(), theme: 'dark' });
  storage.savePersonalVocab([
    {
      id: 'vocab-original',
      word: '桜',
      reading: 'さくら',
      meaningId: 'bunga sakura',
      notes: null,
      ownSentence: null,
      vocabularyEntryId: null,
      deletedAt: null,
      createdAt: T0,
      updatedAt: T0,
    },
  ]);

  const rawSnapshot = storage.captureUserDataSnapshot();
  assert.equal(STORAGE_KEYS.SCHEMA_VERSION in rawSnapshot, false);
  assert.equal(STORAGE_KEYS.IMPORT_BACKUP in rawSnapshot, false);
  storage.saveImportBackup(rawSnapshot);

  // Simulate a hard-killed import: partial writes only.
  storage.saveProgress([makeProgress('LES-PARTIAL', T1)]);
  storage.saveSettings({ ...storage.getSettings(), theme: 'light', showRomaji: false });
  storage.savePersonalVocab([]);
  assert.equal(storage.getProgress()[0].lessonId, 'LES-PARTIAL');

  const recovered = new LocalStorageAdapter(backend);
  assert.deepEqual(recovered.getProgress(), originalProgress);
  assert.equal(recovered.getSettings().theme, 'dark');
  assert.equal(recovered.getSettings().showRomaji, true);
  assert.equal(recovered.getPersonalVocab().length, 1);
  assert.equal(recovered.getPersonalVocab()[0].word, '桜');
  assert.equal(recovered.loadImportBackup(), null);
  assert.equal(backend.getItem(STORAGE_KEYS.IMPORT_BACKUP), null);
});

test('import journal: successful import clears the journal', () => {
  const backend = createMemoryStorage();
  const storage = new LocalStorageAdapter(backend);
  const exporter = new ExportImportService(storage);
  storage.saveProgress([makeProgress('LES-BEFORE', T0)]);

  const payload = JSON.parse(JSON.stringify(exporter.exportAll(T0))) as Record<string, unknown>;
  payload['progress'] = [makeProgress('LES-IMPORTED', T1)];

  const summary = exporter.importJson(JSON.stringify(payload), 'replace');
  assert.equal(summary.progressCount, 1);
  assert.equal(storage.getProgress()[0].lessonId, 'LES-IMPORTED');
  assert.equal(storage.loadImportBackup(), null);
  assert.equal(backend.getItem(STORAGE_KEYS.IMPORT_BACKUP), null);
});

test('simulation XP reconciliation awards exactly once for a directly seeded submitted attempt', () => {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  const attempts = new AttemptService(storage);
  const xp = new XpService(storage);

  storage.saveAttempts([
    {
      id: 'att-sim-reconcile',
      assessmentId: 'SIM-001',
      status: 'submitted',
      startedAt: T0,
      expiresAt: null,
      submittedAt: T0,
      scorableCount: 4,
      correctCount: 2,
      scorePercent: 50,
      sectionScores: null,
    },
  ]);
  assert.equal(xp.getEvents().length, 0);

  const loaded = attempts.getAttemptById('att-sim-reconcile', T1);
  assert.ok(loaded);
  assert.equal(loaded.attempt.status, 'submitted');

  const matching = xp
    .getEvents()
    .filter((e) => e.idempotencyKey === 'attempt_submitted:att-sim-reconcile');
  assert.equal(matching.length, 1);
  assert.equal(matching[0].eventType, 'attempt_submitted');
  assert.equal(matching[0].xp, XP_CONFIG.SIMULATION_SUBMITTED);

  attempts.getAttemptById('att-sim-reconcile', T2);
  const afterSecond = xp
    .getEvents()
    .filter((e) => e.idempotencyKey === 'attempt_submitted:att-sim-reconcile');
  assert.equal(afterSecond.length, 1);
});

test('corrupt progress JSON is quarantined to <key>:corrupt and reads as empty', () => {
  const backend = createMemoryStorage();
  backend.setItem(STORAGE_KEYS.PROGRESS, '{ini bukan json');
  const storage = new LocalStorageAdapter(backend);

  assert.deepEqual(storage.getProgress(), []);
  assert.equal(backend.getItem(`${STORAGE_KEYS.PROGRESS}:corrupt`), '{ini bukan json');
  assert.deepEqual(storage.getQuarantinedKeys(), [STORAGE_KEYS.PROGRESS]);

  // Repeated reads within the same instance must not overwrite the quarantine.
  backend.setItem(`${STORAGE_KEYS.PROGRESS}:corrupt`, 'penanda');
  assert.deepEqual(storage.getProgress(), []);
  assert.equal(backend.getItem(`${STORAGE_KEYS.PROGRESS}:corrupt`), 'penanda');
});

test('non-array progress JSON and corrupt settings are quarantined with defaults', () => {
  const backend = createMemoryStorage();
  backend.setItem(STORAGE_KEYS.PROGRESS, '{"bukan":"array"}');
  backend.setItem(STORAGE_KEYS.SETTINGS, '###rusak###');
  const storage = new LocalStorageAdapter(backend);

  assert.deepEqual(storage.getProgress(), []);
  assert.equal(backend.getItem(`${STORAGE_KEYS.PROGRESS}:corrupt`), '{"bukan":"array"}');

  assert.deepEqual(storage.getSettings(), { ...DEFAULT_USER_SETTINGS });
  assert.equal(backend.getItem(`${STORAGE_KEYS.SETTINGS}:corrupt`), '###rusak###');
  assert.ok(storage.getQuarantinedKeys().includes(STORAGE_KEYS.SETTINGS));
});

test('merge newer-wins: newer personalVocab incoming wins, older incoming does not', () => {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  const exporter = new ExportImportService(storage);
  storage.savePersonalVocab([
    {
      id: 'vocab-merge',
      word: 'Lama',
      reading: null,
      meaningId: 'arti lama',
      notes: null,
      ownSentence: null,
      vocabularyEntryId: null,
      deletedAt: null,
      createdAt: T0,
      updatedAt: T1,
    },
  ]);

  const newerPayload = JSON.parse(JSON.stringify(exporter.exportAll(T0))) as Record<
    string,
    unknown
  >;
  newerPayload['personalVocab'] = [
    {
      id: 'vocab-merge',
      word: 'Baru',
      reading: null,
      meaningId: 'arti baru',
      notes: null,
      ownSentence: null,
      vocabularyEntryId: null,
      deletedAt: null,
      createdAt: T0,
      updatedAt: T2,
    },
  ];
  exporter.importJson(JSON.stringify(newerPayload), 'merge');
  assert.equal(storage.getPersonalVocab().find((v) => v.id === 'vocab-merge')?.word, 'Baru');

  const olderPayload = JSON.parse(JSON.stringify(exporter.exportAll(T0))) as Record<
    string,
    unknown
  >;
  olderPayload['personalVocab'] = [
    {
      id: 'vocab-merge',
      word: 'Usang',
      reading: null,
      meaningId: 'arti usang',
      notes: null,
      ownSentence: null,
      vocabularyEntryId: null,
      deletedAt: null,
      createdAt: T0,
      updatedAt: T1,
    },
  ];
  exporter.importJson(JSON.stringify(olderPayload), 'merge');
  assert.equal(storage.getPersonalVocab().find((v) => v.id === 'vocab-merge')?.word, 'Baru');
});

test('referential integrity: orphan response and orphan reviewLog are rejected without touching storage', () => {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  const exporter = new ExportImportService(storage);
  storage.saveProgress([makeProgress('LES-KEEP', T0)]);
  const before = exporter.exportAll(T0);

  const orphanResponsePayload = JSON.parse(JSON.stringify(before)) as Record<string, unknown>;
  orphanResponsePayload['attempts'] = [];
  orphanResponsePayload['responses'] = [makeValidResponse('att-hilang')];
  assert.throws(
    () => exporter.importJson(JSON.stringify(orphanResponsePayload), 'replace'),
    /yatim/
  );
  assert.deepEqual(exporter.exportAll(T0), before);
  assert.equal(storage.loadImportBackup(), null);

  const orphanLogPayload = JSON.parse(JSON.stringify(before)) as Record<string, unknown>;
  orphanLogPayload['attempts'] = [];
  orphanLogPayload['responses'] = [];
  orphanLogPayload['reviewCards'] = [];
  orphanLogPayload['reviewLogs'] = [
    {
      id: 'log-orphan',
      reviewCardId: 'card-hilang',
      rating: 'good',
      reviewedAt: T0,
      dueBefore: T0,
      dueAfter: T1,
      intervalDaysAfter: 3,
      stateAfter: 'review',
      durationMs: 100,
    },
  ];
  assert.throws(() => exporter.importJson(JSON.stringify(orphanLogPayload), 'replace'), /yatim/);
  assert.deepEqual(exporter.exportAll(T0), before);
});

test('export/import carries app theme via stubbed global localStorage', () => {
  const themeBackend = createMemoryStorage();
  const globalRecord = globalThis as unknown as { localStorage?: unknown };
  const previousLocalStorage = globalRecord.localStorage;
  globalRecord.localStorage = themeBackend;
  try {
    saveStoredTheme('rpg', themeBackend);
    saveStoredThemeMode('dark', themeBackend);

    const storage = new LocalStorageAdapter(createMemoryStorage());
    const exporter = new ExportImportService(storage);
    const exported = exporter.exportAll(T0);
    assert.equal(exported.appTheme, 'rpg');
    assert.equal(exported.appThemeMode, 'dark');

    saveStoredTheme('default', themeBackend);
    saveStoredThemeMode('light', themeBackend);

    const summary = exporter.importJson(JSON.stringify(exported), 'replace');
    assert.equal(summary.appTheme, 'rpg');
    assert.equal(summary.appThemeMode, 'dark');
    // importJson applies through the default backend, which resolves to the stub.
    assert.equal(readStoredTheme(themeBackend), 'rpg');
    assert.equal(readStoredThemeMode(themeBackend), 'dark');
  } finally {
    if (previousLocalStorage === undefined) {
      delete globalRecord.localStorage;
    } else {
      globalRecord.localStorage = previousLocalStorage;
    }
  }
});
