import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createMemoryStorage,
  DEFAULT_USER_SETTINGS,
  getDefaultStorageBackend,
  LocalStorageAdapter,
  probeStorageWritable,
  runStorageMigrations,
  type StorageBackend,
} from '@/src/persistence';

function createThrowingBackend(): StorageBackend {
  return {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceededError: storage write blocked');
    },
    removeItem: () => {},
  };
}

function createWritableBackend(): StorageBackend {
  const store = new Map<string, string>();
  return {
    getItem(key) {
      return store.get(key) ?? null;
    },
    setItem(key, value) {
      store.set(key, value);
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

test('LocalStorageAdapter with a throwing backend falls back to memory without throwing', () => {
  let storage: LocalStorageAdapter | undefined;
  assert.doesNotThrow(() => {
    storage = new LocalStorageAdapter(createThrowingBackend());
  });
  assert.ok(storage);
  assert.equal(storage.isPersistent, false);
  assert.deepEqual(storage.getSettings(), { ...DEFAULT_USER_SETTINGS });

  const saved = storage.saveSettings({ ...storage.getSettings(), theme: 'dark', showRomaji: false });
  assert.equal(saved.theme, 'dark');
  assert.equal(storage.getSettings().theme, 'dark');
  assert.equal(storage.getSettings().showRomaji, false);
});

test('LocalStorageAdapter with a writable backend without isPersistent marker reports persistent and round-trips progress', () => {
  const storage = new LocalStorageAdapter(createWritableBackend());
  assert.equal(storage.isPersistent, true);

  storage.saveProgress([
    {
      lessonId: 'LES-WS-001',
      status: 'in_progress',
      firstOpenedAt: '2026-11-20T01:00:00.000Z',
      lastOpenedAt: '2026-11-20T01:00:00.000Z',
      contentCompletedAt: null,
      evaluationSubmittedAt: null,
      completedAt: null,
      bestEvaluationPercent: null,
      bestAttemptId: null,
    },
  ]);

  const progress = storage.getProgress();
  assert.equal(progress.length, 1);
  assert.equal(progress[0].lessonId, 'LES-WS-001');
  assert.equal(progress[0].status, 'in_progress');
});

test('runStorageMigrations does not throw when the backend write throws', () => {
  assert.doesNotThrow(() => runStorageMigrations(createThrowingBackend()));
});

test('probeStorageWritable returns true for memory backend and false for throwing backend', () => {
  assert.equal(probeStorageWritable(createMemoryStorage()), true);
  assert.equal(probeStorageWritable(createThrowingBackend()), false);
});

test('getDefaultStorageBackend is writable in the test environment', () => {
  assert.equal(probeStorageWritable(getDefaultStorageBackend()), true);
});
