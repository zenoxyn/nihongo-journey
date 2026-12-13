import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createMemoryStorage,
  LocalStorageAdapter,
  type StorageBackend,
} from '@/src/persistence';
import { ExportImportService } from '@/src/services/ExportImportService';
import { WritingProgressService } from '@/src/services/WritingProgressService';
import { STORAGE_KEYS, type WritingProgress } from '@/src/types/user';

const T1 = '2026-11-20T01:00:00.000Z';
const T2 = '2026-11-20T02:00:00.000Z';
const T3 = '2026-11-20T03:00:00.000Z';
const T4 = '2026-11-20T04:00:00.000Z';
const T5 = '2026-11-20T05:00:00.000Z';

function createService(backend: StorageBackend = createMemoryStorage()) {
  const storage = new LocalStorageAdapter(backend);
  return { storage, writing: new WritingProgressService(storage) };
}

test('no entry defaults to level 1 and creates no stored entry', () => {
  const { writing } = createService();
  assert.equal(writing.getLevel('あ'), 1);
  assert.deepEqual(writing.getProgress(), {});
  assert.equal(writing.getEntry('あ'), undefined);
});

test('clean-pass raises the level, counts the pass, and stamps lastPracticedAt', () => {
  const { writing } = createService();
  const entry = writing.recordSessionResult('あ', 'clean-pass', T1);
  assert.deepEqual(entry, {
    level: 2,
    attempts: 1,
    passes: 1,
    consecutiveFails: 0,
    lastPracticedAt: T1,
  });
  assert.equal(writing.getLevel('あ'), 2);
});

test('completed-with-skips counts an attempt but never raises the level', () => {
  const { writing } = createService();
  writing.recordSessionResult('あ', 'clean-pass', T1); // level 2
  const entry = writing.recordSessionResult('あ', 'completed-with-skips', T2);
  assert.equal(entry.level, 2);
  assert.equal(entry.attempts, 2);
  assert.equal(entry.passes, 1);
  assert.equal(entry.consecutiveFails, 0);
  assert.equal(entry.lastPracticedAt, T2);
});

test('completed-with-skips on a fresh character stays at level 1', () => {
  const { writing } = createService();
  const entry = writing.recordSessionResult('い', 'completed-with-skips', T1);
  assert.equal(entry.level, 1);
  assert.equal(entry.passes, 0);
  assert.equal(entry.attempts, 1);
});

test('two consecutive failed sessions drop one level and reset the fail streak', () => {
  const { writing } = createService();
  writing.recordSessionResult('あ', 'clean-pass', T1); // 2
  writing.recordSessionResult('あ', 'clean-pass', T2); // 3

  const firstFail = writing.recordSessionResult('あ', 'failed', T3);
  assert.equal(firstFail.level, 3);
  assert.equal(firstFail.consecutiveFails, 1);

  const secondFail = writing.recordSessionResult('あ', 'failed', T4);
  assert.equal(secondFail.level, 2);
  assert.equal(secondFail.consecutiveFails, 0);
  assert.equal(secondFail.attempts, 4);
  assert.equal(secondFail.passes, 2);
  assert.equal(secondFail.lastPracticedAt, T4);
});

test('failures never drop below level 1', () => {
  const { writing } = createService();
  writing.recordSessionResult('あ', 'failed', T1);
  const entry = writing.recordSessionResult('あ', 'failed', T2);
  assert.equal(entry.level, 1);
  assert.equal(entry.consecutiveFails, 0);
  assert.equal(entry.attempts, 2);
});

test('a clean pass clears any previous fail streak', () => {
  const { writing } = createService();
  const failed = writing.recordSessionResult('あ', 'failed', T1);
  assert.equal(failed.consecutiveFails, 1);
  const passed = writing.recordSessionResult('あ', 'clean-pass', T2);
  assert.equal(passed.consecutiveFails, 0);
  assert.equal(passed.level, 2);
});

test('level is capped at 4', () => {
  const { writing } = createService();
  writing.recordSessionResult('あ', 'clean-pass', T1); // 2
  writing.recordSessionResult('あ', 'clean-pass', T2); // 3
  writing.recordSessionResult('あ', 'clean-pass', T3); // 4
  const entry = writing.recordSessionResult('あ', 'clean-pass', T4);
  assert.equal(entry.level, 4);
  assert.equal(entry.passes, 4);
  assert.equal(entry.attempts, 4);
});

test('weakestChars orders by level asc, then least recently practiced (never first)', () => {
  const { storage, writing } = createService();
  const seed: WritingProgress = {
    // level 1 but practiced -> after never-practiced level-1 chars
    あ: { level: 1, attempts: 1, passes: 0, consecutiveFails: 1, lastPracticedAt: T2 },
    // level 2, older practice
    う: { level: 2, attempts: 3, passes: 1, consecutiveFails: 0, lastPracticedAt: T1 },
    // level 2, newer practice
    え: { level: 2, attempts: 3, passes: 1, consecutiveFails: 0, lastPracticedAt: T3 },
    // level 4 -> last despite being the oldest timestamp
    お: { level: 4, attempts: 9, passes: 3, consecutiveFails: 0, lastPracticedAt: T1 },
  };
  storage.saveWritingProgress(seed);

  // い and か have no entry (level 1, null timestamp) -> first, input order kept.
  const ordered = writing.weakestChars(['お', 'え', 'か', 'う', 'あ', 'い'], 10);
  assert.deepEqual(ordered, ['か', 'い', 'あ', 'う', 'え', 'お']);

  assert.deepEqual(writing.weakestChars(['お', 'え', 'か', 'う', 'あ', 'い'], 2), ['か', 'い']);
  assert.deepEqual(writing.weakestChars(['あ'], 0), []);
});

test('getSummaryForChars reports total, byLevel, and mastered (>=3)', () => {
  const { storage, writing } = createService();
  storage.saveWritingProgress({
    あ: { level: 1, attempts: 1, passes: 0, consecutiveFails: 0, lastPracticedAt: T1 },
    い: { level: 2, attempts: 2, passes: 1, consecutiveFails: 0, lastPracticedAt: T1 },
    う: { level: 3, attempts: 3, passes: 2, consecutiveFails: 0, lastPracticedAt: T1 },
    え: { level: 4, attempts: 4, passes: 3, consecutiveFails: 0, lastPracticedAt: T1 },
  });

  // お has no entry -> level 1.
  const summary = writing.getSummaryForChars(['あ', 'い', 'う', 'え', 'お']);
  assert.deepEqual(summary, {
    total: 5,
    byLevel: { 1: 2, 2: 1, 3: 1, 4: 1 },
    mastered: 2,
  });
  assert.deepEqual(writing.getSummary(['あ']), writing.getSummaryForChars(['あ']));
});

test('corrupt writingProgress storage falls back to {} and quarantines the key', () => {
  const backend = createMemoryStorage();
  const { storage, writing } = createService(backend);
  backend.setItem(STORAGE_KEYS.WRITING_PROGRESS, '{ini bukan json');
  assert.deepEqual(storage.getWritingProgress(), {});
  assert.equal(writing.getLevel('あ'), 1);
  assert.equal(backend.getItem(`${STORAGE_KEYS.WRITING_PROGRESS}:corrupt`), '{ini bukan json');
  assert.ok(storage.getQuarantinedKeys().includes(STORAGE_KEYS.WRITING_PROGRESS));
  assert.ok(STORAGE_KEYS.WRITING_PROGRESS in storage.captureUserDataSnapshot());
});

test('export/import round-trips writingProgress in replace mode', () => {
  const source = new LocalStorageAdapter(createMemoryStorage());
  const sourceWriting = new WritingProgressService(source);
  sourceWriting.recordSessionResult('あ', 'clean-pass', T1);
  sourceWriting.recordSessionResult('水', 'completed-with-skips', T2);

  const sourceExporter = new ExportImportService(source);
  const exported = sourceExporter.exportAll(T3);
  assert.deepEqual(exported.writingProgress, source.getWritingProgress());

  const targetStorage = new LocalStorageAdapter(createMemoryStorage());
  const targetExporter = new ExportImportService(targetStorage);
  targetExporter.importJson(JSON.stringify(exported), 'replace');
  assert.deepEqual(targetStorage.getWritingProgress(), source.getWritingProgress());
  assert.equal(new WritingProgressService(targetStorage).getLevel('あ'), 2);
});

test('legacy import payload without writingProgress is still accepted', () => {
  const source = new LocalStorageAdapter(createMemoryStorage());
  new WritingProgressService(source).recordSessionResult('あ', 'clean-pass', T1);
  const legacyPayload = JSON.parse(
    JSON.stringify(new ExportImportService(source).exportAll(T2)),
  ) as Record<string, unknown>;
  delete legacyPayload.writingProgress;

  const targetStorage = new LocalStorageAdapter(createMemoryStorage());
  targetStorage.saveWritingProgress({
    い: { level: 3, attempts: 2, passes: 2, consecutiveFails: 0, lastPracticedAt: T1 },
  });
  new ExportImportService(targetStorage).importJson(JSON.stringify(legacyPayload), 'replace');
  assert.deepEqual(targetStorage.getWritingProgress(), {});
});

test('merge import keeps the newer writingProgress entry per character', () => {
  const existingStorage = new LocalStorageAdapter(createMemoryStorage());
  const existingExporter = new ExportImportService(existingStorage);
  existingStorage.saveWritingProgress({
    あ: { level: 2, attempts: 2, passes: 1, consecutiveFails: 0, lastPracticedAt: T1 },
    か: { level: 4, attempts: 5, passes: 3, consecutiveFails: 0, lastPracticedAt: T3 },
  });

  const incomingStorage = new LocalStorageAdapter(createMemoryStorage());
  const incomingExporter = new ExportImportService(incomingStorage);
  incomingStorage.saveWritingProgress({
    // Newer than existing あ -> wins.
    あ: { level: 3, attempts: 4, passes: 2, consecutiveFails: 0, lastPracticedAt: T3 },
    // Older than existing か -> loses.
    か: { level: 1, attempts: 9, passes: 0, consecutiveFails: 1, lastPracticedAt: T2 },
    // Only incoming -> kept.
    さ: { level: 2, attempts: 1, passes: 1, consecutiveFails: 0, lastPracticedAt: T4 },
  });

  existingExporter.importJson(JSON.stringify(incomingExporter.exportAll(T5)), 'merge');
  const merged = existingStorage.getWritingProgress();
  assert.deepEqual(merged['あ'], {
    level: 3,
    attempts: 4,
    passes: 2,
    consecutiveFails: 0,
    lastPracticedAt: T3,
  });
  assert.equal(merged['か'].level, 4);
  assert.equal(merged['か'].lastPracticedAt, T3);
  assert.equal(merged['さ'].level, 2);
});

test('replace import rollback restores the previous writingProgress', () => {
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
  const before: WritingProgress = {
    あ: { level: 2, attempts: 2, passes: 1, consecutiveFails: 0, lastPracticedAt: T1 },
  };
  storage.saveWritingProgress(before);

  const incomingStorage = new LocalStorageAdapter(createMemoryStorage());
  incomingStorage.saveWritingProgress({
    あ: { level: 4, attempts: 8, passes: 3, consecutiveFails: 0, lastPracticedAt: T3 },
  });
  const incomingJson = JSON.stringify(new ExportImportService(incomingStorage).exportAll(T4));

  state.failKey = STORAGE_KEYS.WRITING_PROGRESS;
  assert.throws(() => exporter.importJson(incomingJson, 'replace'), /Penyimpanan penuh|QuotaExceeded/);
  assert.deepEqual(storage.getWritingProgress(), before);
});

test('resetLevel returns to level 1, clears consecutiveFails, and preserves history', () => {
  const { writing } = createService();
  writing.recordSessionResult('あ', 'clean-pass', T1); // level 2
  writing.recordSessionResult('あ', 'clean-pass', T2); // level 3
  writing.recordSessionResult('あ', 'failed', T3); // consecutiveFails 1
  assert.equal(writing.getLevel('あ'), 3);

  const entry = writing.resetLevel('あ', T4);
  assert.equal(entry.level, 1);
  assert.equal(entry.consecutiveFails, 0);
  assert.equal(entry.attempts, 3);
  assert.equal(entry.passes, 2);
  assert.equal(entry.lastPracticedAt, T4);
  assert.equal(writing.getLevel('あ'), 1);
});

test('setLevel jumps directly (incl. to 4 = memorized) preserving history, and clamps', () => {
  const { writing } = createService();
  writing.recordSessionResult('水', 'clean-pass', T1); // attempts 1, passes 1, level 2

  const jumped = writing.setLevel('水', 4, T2);
  assert.deepEqual(jumped, {
    level: 4,
    attempts: 1,
    passes: 1,
    consecutiveFails: 0,
    lastPracticedAt: T2,
  });
  // A clean pass at level 4 stays at 4 (already memorized) and counts the pass.
  const confirmed = writing.recordSessionResult('水', 'clean-pass', T3);
  assert.equal(confirmed.level, 4);
  assert.equal(confirmed.passes, 2);

  // Out-of-range levels clamp instead of corrupting the entry.
  assert.equal(writing.setLevel('水', 99, T4).level, 4);
  assert.equal(writing.setLevel('水', 0, T5).level, 1);
});
