import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import {
  ALL_QUESTION_MODULE_IDS,
  loadAllAssessments,
  loadPassages,
  loadQuestionsForModules,
} from '@/src/content/contentRegistry';
import {
  createMemoryStorage,
  LocalStorageAdapter,
  type StorageBackend,
} from '@/src/persistence';
import { AttemptService } from '@/src/services/AttemptService';
import { ExportImportService } from '@/src/services/ExportImportService';
import { MistakeNotebookService } from '@/src/services/MistakeNotebookService';
import { STORAGE_KEYS, type AttemptResponse } from '@/src/types/user';

// Questions are lazy-loaded per module; preload all datasets once so the
// synchronous AttemptService.startOrResume template harvest below resolves.
before(async () => {
  await loadQuestionsForModules([...ALL_QUESTION_MODULE_IDS]);
  await loadPassages();
  await loadAllAssessments();
});

const T1 = '2026-11-20T01:00:00.000Z';
const T2 = '2026-11-20T02:00:00.000Z';
const T3 = '2026-11-20T03:00:00.000Z';
const T4 = '2026-11-20T04:00:00.000Z';

const CHOICE_TYPES = new Set([
  'multiple_choice',
  'character_recognition',
  'vocabulary_recall',
  'reading',
  'fill_in_blank',
  'reading_comprehension',
  'listening_comprehension',
]);

interface Harness {
  storage: LocalStorageAdapter;
  attempts: AttemptService;
  mistakes: MistakeNotebookService;
  exporter: ExportImportService;
  choiceTemplates: AttemptResponse[];
  flashcardTemplate: AttemptResponse;
}

function createHarness(backend: StorageBackend = createMemoryStorage()): Harness {
  const storage = new LocalStorageAdapter(backend);
  const attempts = new AttemptService(storage);
  const loaded = attempts.startOrResume('PRAC-LES-WS-002', T1);
  const choiceTemplates = loaded.responses.filter(
    (r) =>
      CHOICE_TYPES.has(r.questionSnapshot.questionType) &&
      Array.isArray(r.questionSnapshot.options)
  );
  const flashcardTemplate = loaded.responses.find(
    (r) => r.questionSnapshot.questionType === 'flashcard'
  );
  assert.ok(choiceTemplates.length >= 2, 'PRAC-LES-WS-002 should have choice questions');
  assert.ok(flashcardTemplate, 'PRAC-LES-WS-002 should have a flashcard question');
  return {
    storage,
    attempts,
    mistakes: new MistakeNotebookService(storage),
    exporter: new ExportImportService(storage),
    choiceTemplates,
    flashcardTemplate,
  };
}

function wrongOptionFor(template: AttemptResponse): string {
  const options = (template.questionSnapshot.options as unknown[]).map(String);
  const wrong = options.find((o) => o !== String(template.questionSnapshot.correctAnswer));
  assert.ok(wrong !== undefined, 'choice template should have a wrong option');
  return wrong;
}

let responseSeq = 0;
function makeResponse(
  template: AttemptResponse,
  overrides: Partial<AttemptResponse>
): AttemptResponse {
  responseSeq += 1;
  return {
    ...template,
    id: `resp-mistake-test-${responseSeq}`,
    attemptId: 'attempt-mistake-test',
    response: null,
    isCorrect: null,
    answeredAt: null,
    timeSpentMs: 500,
    ...overrides,
  };
}

function seedResponses(harness: Harness, responses: AttemptResponse[]): void {
  harness.storage.saveResponses(responses);
}

test('wrong scorable answer enters the notebook', () => {
  const harness = createHarness();
  const template = harness.choiceTemplates[0];
  seedResponses(harness, [
    makeResponse(template, {
      response: wrongOptionFor(template),
      isCorrect: false,
      answeredAt: T1,
    }),
  ]);

  const mistakes = harness.mistakes.listMistakes();
  assert.equal(mistakes.length, 1);
  assert.equal(mistakes[0].questionId, template.questionId);
  assert.equal(mistakes[0].snapshot.prompt, template.questionSnapshot.prompt);
  assert.equal(mistakes[0].wrongCount, 1);
  assert.equal(mistakes[0].lastWrongAt, T1);
});

test('wrong then correct in a later attempt leaves the notebook', () => {
  const harness = createHarness();
  const template = harness.choiceTemplates[0];
  seedResponses(harness, [
    makeResponse(template, {
      response: wrongOptionFor(template),
      isCorrect: false,
      answeredAt: T1,
    }),
    makeResponse(template, {
      attemptId: 'attempt-mistake-test-later',
      response: String(template.questionSnapshot.correctAnswer),
      isCorrect: true,
      answeredAt: T2,
    }),
  ]);

  assert.deepEqual(harness.mistakes.listMistakes(), []);
});

test('flashcard and unanswered responses never enter the notebook', () => {
  const harness = createHarness();
  const template = harness.choiceTemplates[0];
  seedResponses(harness, [
    // Flashcard: even a (synthetic) wrong flag must be filtered by type.
    makeResponse(harness.flashcardTemplate, {
      response: 'jawaban apa pun',
      isCorrect: false,
      answeredAt: T1,
    }),
    // Unanswered scorable response (response belum dijawab) is ignored.
    makeResponse(template, {
      response: null,
      isCorrect: null,
      answeredAt: null,
    }),
  ]);

  assert.deepEqual(harness.mistakes.listMistakes(), []);
});

test('repeated wrong answers dedupe per question and sort newest wrong first', () => {
  const harness = createHarness();
  const [first, second] = harness.choiceTemplates;
  seedResponses(harness, [
    makeResponse(first, {
      response: wrongOptionFor(first),
      isCorrect: false,
      answeredAt: T1,
    }),
    makeResponse(second, {
      response: wrongOptionFor(second),
      isCorrect: false,
      answeredAt: T2,
    }),
    makeResponse(first, {
      attemptId: 'attempt-mistake-test-later',
      response: wrongOptionFor(first),
      isCorrect: false,
      answeredAt: T3,
    }),
  ]);

  const mistakes = harness.mistakes.listMistakes();
  assert.equal(mistakes.length, 2);
  assert.equal(mistakes[0].questionId, first.questionId);
  assert.equal(mistakes[0].wrongCount, 2);
  assert.equal(mistakes[0].lastWrongAt, T3);
  assert.equal(mistakes[1].questionId, second.questionId);
  assert.equal(mistakes[1].wrongCount, 1);
});

test('correct notebook retry removes the mistake; a later wrong retry brings it back', () => {
  const harness = createHarness();
  const template = harness.choiceTemplates[0];
  seedResponses(harness, [
    makeResponse(template, {
      response: wrongOptionFor(template),
      isCorrect: false,
      answeredAt: T1,
    }),
  ]);
  assert.equal(harness.mistakes.listMistakes().length, 1);

  // Correct retry after the wrong answer: removed despite the stored
  // attempt response still being the wrong one.
  const corrected = harness.mistakes.recordRetryResult(template.questionId, true, T2);
  assert.equal(corrected.correctedAttempts, 1);
  assert.equal(corrected.wrongAttempts, 0);
  assert.equal(corrected.lastResult, 'correct');
  assert.equal(corrected.lastAttemptAt, T2);
  assert.deepEqual(harness.mistakes.listMistakes(), []);

  // Wrong again in the notebook: back on the list.
  const wrongAgain = harness.mistakes.recordRetryResult(template.questionId, false, T3);
  assert.equal(wrongAgain.wrongAttempts, 1);
  assert.equal(wrongAgain.correctedAttempts, 1);
  assert.equal(wrongAgain.lastResult, 'wrong');
  const backAgain = harness.mistakes.listMistakes();
  assert.equal(backAgain.length, 1);
  assert.equal(backAgain[0].questionId, template.questionId);
});

test('notebook wrong retry re-enters even when the latest attempt answer was correct', () => {
  const harness = createHarness();
  const template = harness.choiceTemplates[0];
  seedResponses(harness, [
    makeResponse(template, {
      response: wrongOptionFor(template),
      isCorrect: false,
      answeredAt: T1,
    }),
    makeResponse(template, {
      attemptId: 'attempt-mistake-test-later',
      response: String(template.questionSnapshot.correctAnswer),
      isCorrect: true,
      answeredAt: T2,
    }),
  ]);
  assert.deepEqual(harness.mistakes.listMistakes(), []);

  harness.mistakes.recordRetryResult(template.questionId, false, T3);
  const mistakes = harness.mistakes.listMistakes();
  assert.equal(mistakes.length, 1);
  assert.equal(mistakes[0].questionId, template.questionId);
});

test('corrupt mistakeProgress storage falls back to {} and quarantines the key', () => {
  const backend = createMemoryStorage();
  const harness = createHarness(backend);
  backend.setItem(STORAGE_KEYS.MISTAKE_PROGRESS, '{ini bukan json');
  assert.deepEqual(harness.storage.getMistakeProgress(), {});
  assert.equal(backend.getItem(`${STORAGE_KEYS.MISTAKE_PROGRESS}:corrupt`), '{ini bukan json');
  assert.ok(harness.storage.getQuarantinedKeys().includes(STORAGE_KEYS.MISTAKE_PROGRESS));

  // The raw import journal snapshot covers the new key automatically via
  // STORAGE_KEYS iteration.
  assert.ok(STORAGE_KEYS.MISTAKE_PROGRESS in harness.storage.captureUserDataSnapshot());
});

test('export/import round-trips mistakeProgress in replace mode', () => {
  const source = new LocalStorageAdapter(createMemoryStorage());
  const sourceExporter = new ExportImportService(source);
  const progress = {
    'QST-TEST-1': {
      wrongAttempts: 2,
      correctedAttempts: 1,
      lastAttemptAt: T2,
      lastResult: 'correct' as const,
    },
    'QST-TEST-2': {
      wrongAttempts: 1,
      correctedAttempts: 0,
      lastAttemptAt: T3,
      lastResult: 'wrong' as const,
    },
  };
  source.saveMistakeProgress(progress);

  const exported = sourceExporter.exportAll(T4);
  assert.deepEqual(exported.mistakeProgress, progress);

  const targetStorage = new LocalStorageAdapter(createMemoryStorage());
  const targetExporter = new ExportImportService(targetStorage);
  targetExporter.importJson(JSON.stringify(exported), 'replace');
  assert.deepEqual(targetStorage.getMistakeProgress(), progress);
  assert.deepEqual(targetExporter.exportAll(T4).mistakeProgress, progress);
});

test('merge import keeps the newer mistakeProgress entry per question', () => {
  const existingStorage = new LocalStorageAdapter(createMemoryStorage());
  const existingExporter = new ExportImportService(existingStorage);
  existingStorage.saveMistakeProgress({
    'QST-TEST-1': {
      wrongAttempts: 1,
      correctedAttempts: 0,
      lastAttemptAt: T1,
      lastResult: 'wrong',
    },
    'QST-TEST-ONLY-EXISTING': {
      wrongAttempts: 3,
      correctedAttempts: 0,
      lastAttemptAt: T1,
      lastResult: 'wrong',
    },
  });

  const incomingStorage = new LocalStorageAdapter(createMemoryStorage());
  const incomingExporter = new ExportImportService(incomingStorage);
  incomingStorage.saveMistakeProgress({
    'QST-TEST-1': {
      wrongAttempts: 1,
      correctedAttempts: 2,
      lastAttemptAt: T3,
      lastResult: 'correct',
    },
    'QST-TEST-ONLY-INCOMING': {
      wrongAttempts: 1,
      correctedAttempts: 0,
      lastAttemptAt: T2,
      lastResult: 'wrong',
    },
  });
  const incomingJson = JSON.stringify(incomingExporter.exportAll(T4));

  existingExporter.importJson(incomingJson, 'merge');
  const merged = existingStorage.getMistakeProgress();
  assert.equal(merged['QST-TEST-1'].lastAttemptAt, T3);
  assert.equal(merged['QST-TEST-1'].correctedAttempts, 2);
  assert.ok(merged['QST-TEST-ONLY-EXISTING']);
  assert.ok(merged['QST-TEST-ONLY-INCOMING']);

  // An older incoming entry must not overwrite the newer stored one.
  const olderStorage = new LocalStorageAdapter(createMemoryStorage());
  const olderExporter = new ExportImportService(olderStorage);
  olderStorage.saveMistakeProgress({
    'QST-TEST-1': {
      wrongAttempts: 9,
      correctedAttempts: 0,
      lastAttemptAt: T2,
      lastResult: 'wrong',
    },
  });
  existingExporter.importJson(JSON.stringify(olderExporter.exportAll(T4)), 'merge');
  assert.equal(existingStorage.getMistakeProgress()['QST-TEST-1'].lastAttemptAt, T3);
  assert.equal(existingStorage.getMistakeProgress()['QST-TEST-1'].correctedAttempts, 2);
});

test('legacy import payload without mistakeProgress is still accepted', () => {
  const source = new LocalStorageAdapter(createMemoryStorage());
  const sourceExporter = new ExportImportService(source);
  source.saveMistakeProgress({
    'QST-TEST-1': {
      wrongAttempts: 1,
      correctedAttempts: 0,
      lastAttemptAt: T1,
      lastResult: 'wrong',
    },
  });
  const legacyPayload = JSON.parse(JSON.stringify(sourceExporter.exportAll(T4))) as Record<
    string,
    unknown
  >;
  delete legacyPayload.mistakeProgress;

  const targetStorage = new LocalStorageAdapter(createMemoryStorage());
  targetStorage.saveMistakeProgress({
    'QST-TEST-OLD': {
      wrongAttempts: 5,
      correctedAttempts: 0,
      lastAttemptAt: T1,
      lastResult: 'wrong',
    },
  });
  const targetExporter = new ExportImportService(targetStorage);
  targetExporter.importJson(JSON.stringify(legacyPayload), 'replace');
  assert.deepEqual(targetStorage.getMistakeProgress(), {});
});

test('replace import rollback restores the previous mistakeProgress', () => {
  // Backend that fails exactly once on XP_EVENTS writes (after construction),
  // forcing the import into its rollback path.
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
  const storage = new LocalStorageAdapter(backend);
  const exporter = new ExportImportService(storage);
  const before = {
    'QST-TEST-1': {
      wrongAttempts: 1,
      correctedAttempts: 0,
      lastAttemptAt: T1,
      lastResult: 'wrong' as const,
    },
  };
  storage.saveMistakeProgress(before);

  const incomingStorage = new LocalStorageAdapter(createMemoryStorage());
  const incomingExporter = new ExportImportService(incomingStorage);
  incomingStorage.saveMistakeProgress({
    'QST-TEST-2': {
      wrongAttempts: 7,
      correctedAttempts: 0,
      lastAttemptAt: T3,
      lastResult: 'wrong',
    },
  });
  const incomingJson = JSON.stringify(incomingExporter.exportAll(T4));

  state.failKey = STORAGE_KEYS.XP_EVENTS;
  assert.throws(() => exporter.importJson(incomingJson, 'replace'), /QuotaExceeded/);
  assert.deepEqual(storage.getMistakeProgress(), before);
});
