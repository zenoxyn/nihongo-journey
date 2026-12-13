import assert from 'node:assert/strict';
import test from 'node:test';
import { createMemoryStorage, StorageWriteError, type StorageBackend } from '@/src/persistence';
import {
  getLastExportAt,
  isBackupStale,
  isValidLastExportAt,
  LAST_EXPORT_AT_STORAGE_KEY,
  setLastExportAt,
} from '@/src/services/GoalStorage';
import { buildDailySeries, summarizeDailySeries } from '@/src/services/StudyStatsService';

test('buildDailySeries groups a late-UTC event into the next local day in Asia/Jakarta', () => {
  // 2026-06-10T23:30Z adalah 2026-06-11 pukul 06:30 di Asia/Jakarta (UTC+7).
  const series = buildDailySeries(
    {
      xpEvents: [{ xp: 12, occurredAt: '2026-06-10T23:30:00.000Z' }],
      reviewLogs: [{ reviewedAt: '2026-06-10T23:30:00.000Z' }],
      responses: [{ answeredAt: '2026-06-10T23:30:00.000Z', timeSpentMs: 60_000 }],
    },
    'Asia/Jakarta',
    '2026-06-11',
    7
  );

  assert.equal(series.length, 7);
  assert.equal(series[0].dateLocal, '2026-06-05');
  assert.equal(series[6].dateLocal, '2026-06-11');
  assert.deepEqual(series[6], { dateLocal: '2026-06-11', xp: 12, reviews: 1, studyMs: 60_000 });
  // 2026-06-10 lokal tetap nol — event tidak bocor ke hari UTC-nya.
  assert.deepEqual(series[5], { dateLocal: '2026-06-10', xp: 0, reviews: 0, studyMs: 0 });
});

test('buildDailySeries groups the same instant on the UTC day under timezone UTC', () => {
  const series = buildDailySeries(
    {
      xpEvents: [{ xp: 12, occurredAt: '2026-06-10T23:30:00.000Z' }],
      reviewLogs: [],
      responses: [],
    },
    'UTC',
    '2026-06-11',
    7
  );

  const onJune10 = series.find((p) => p.dateLocal === '2026-06-10');
  const onJune11 = series.find((p) => p.dateLocal === '2026-06-11');
  assert.equal(onJune10?.xp, 12);
  assert.equal(onJune11?.xp, 0);
});

test('buildDailySeries windows exactly `days` days ending at the end date and totals correctly', () => {
  const series = buildDailySeries(
    {
      xpEvents: [
        { xp: 10, occurredAt: '2026-06-10T02:00:00.000Z' }, // 2026-06-10 di Jakarta
        { xp: 5, occurredAt: '2026-06-10T03:00:00.000Z' },
        { xp: 99, occurredAt: '2026-06-01T02:00:00.000Z' }, // di luar jendela 7 hari
      ],
      reviewLogs: [
        { reviewedAt: '2026-06-11T02:00:00.000Z' },
        { reviewedAt: '2026-06-11T03:00:00.000Z' },
        { reviewedAt: '2026-06-11T04:00:00.000Z' },
      ],
      responses: [
        { answeredAt: '2026-06-11T02:00:00.000Z', timeSpentMs: 30_000 },
        { answeredAt: '2026-06-11T02:30:00.000Z', timeSpentMs: 90_000 },
      ],
    },
    'Asia/Jakarta',
    '2026-06-11',
    7
  );

  assert.deepEqual(
    series.map((p) => p.dateLocal),
    ['2026-06-05', '2026-06-06', '2026-06-07', '2026-06-08', '2026-06-09', '2026-06-10', '2026-06-11']
  );
  assert.deepEqual(summarizeDailySeries(series), { xp: 15, reviews: 3, studyMs: 120_000 });

  const series28 = buildDailySeries({ xpEvents: [], reviewLogs: [], responses: [] }, 'Asia/Jakarta', '2026-06-11', 28);
  assert.equal(series28.length, 28);
  assert.equal(series28[0].dateLocal, '2026-05-15');
  assert.equal(series28[27].dateLocal, '2026-06-11');
});

test('buildDailySeries safely ignores responses without answeredAt/timeSpentMs and invalid timestamps', () => {
  const series = buildDailySeries(
    {
      xpEvents: [
        { xp: 7, occurredAt: 'bukan-tanggal' },
        { xp: 3, occurredAt: '' },
      ],
      reviewLogs: [{ reviewedAt: 'kemarin' }, {}],
      responses: [
        { answeredAt: null, timeSpentMs: 5_000 },
        { answeredAt: '2026-06-11T02:00:00.000Z', timeSpentMs: null },
        { answeredAt: 'bukan-tanggal', timeSpentMs: 5_000 },
        { answeredAt: '2026-06-11T02:00:00.000Z', timeSpentMs: -1 },
      ],
    },
    'Asia/Jakarta',
    '2026-06-11',
    7
  );

  assert.deepEqual(summarizeDailySeries(series), { xp: 0, reviews: 0, studyMs: 0 });
  // Hari kosong tetap tampil sebagai batang nol, tidak crash.
  assert.equal(series.length, 7);
  assert.ok(series.every((p) => p.xp === 0 && p.reviews === 0 && p.studyMs === 0));
});

test('buildDailySeries accepts an ISO instant as the end date', () => {
  const series = buildDailySeries(
    { xpEvents: [], reviewLogs: [], responses: [] },
    'Asia/Jakarta',
    '2026-06-10T23:30:00.000Z', // = 2026-06-11 lokal Jakarta
    3
  );
  assert.deepEqual(
    series.map((p) => p.dateLocal),
    ['2026-06-09', '2026-06-10', '2026-06-11']
  );
});

test('lastExportAt round-trips on a memory backend and clears with null/empty', () => {
  const backend = createMemoryStorage();
  assert.equal(getLastExportAt(backend), null);

  const iso = '2026-06-11T02:30:00.000Z';
  assert.equal(setLastExportAt(iso, backend), iso);
  assert.equal(backend.getItem(LAST_EXPORT_AT_STORAGE_KEY), iso);
  assert.equal(getLastExportAt(backend), iso);

  // Nilai dengan whitespace dinormalisasi.
  assert.equal(setLastExportAt(`  ${iso}  `, backend), iso);
  assert.equal(getLastExportAt(backend), iso);

  assert.equal(setLastExportAt(null, backend), null);
  assert.equal(backend.getItem(LAST_EXPORT_AT_STORAGE_KEY), null);
  assert.equal(getLastExportAt(backend), null);

  setLastExportAt(iso, backend);
  assert.equal(setLastExportAt('', backend), null);
  assert.equal(getLastExportAt(backend), null);
});

test('lastExportAt validates ISO timestamps and corrupt stored values read as null', () => {
  assert.equal(isValidLastExportAt('2026-06-11T02:30:00.000Z'), true);
  assert.equal(isValidLastExportAt('bukan-tanggal'), false);
  assert.equal(isValidLastExportAt('2026-02-30T00:00:00.000Z'), false);
  assert.equal(isValidLastExportAt(''), false);

  const backend = createMemoryStorage();
  assert.throws(() => setLastExportAt('bukan-timestamp', backend), /tidak valid/);
  assert.throws(() => setLastExportAt('2026-02-30T00:00:00.000Z', backend), /tidak valid/);
  assert.equal(getLastExportAt(backend), null);

  backend.setItem(LAST_EXPORT_AT_STORAGE_KEY, 'kemarin');
  assert.equal(getLastExportAt(backend), null);
  backend.setItem(LAST_EXPORT_AT_STORAGE_KEY, '2026-13-01T00:00:00.000Z');
  assert.equal(getLastExportAt(backend), null);
});

test('lastExportAt surfaces storage failures, tolerates unreadable storage, and staleness uses 30 days', () => {
  const failingOnWrite: StorageBackend = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceeded');
    },
    removeItem: () => {
      throw new Error('QuotaExceeded');
    },
  };
  assert.throws(() => setLastExportAt('2026-06-11T02:30:00.000Z', failingOnWrite), StorageWriteError);

  const failingOnRead: StorageBackend = {
    getItem: () => {
      throw new Error('Tidak tersedia');
    },
    setItem: () => {},
    removeItem: () => {},
  };
  assert.equal(getLastExportAt(failingOnRead), null);

  const now = '2026-06-11T00:00:00.000Z';
  assert.equal(isBackupStale(null, now), true);
  assert.equal(isBackupStale('bukan-tanggal', now), true);
  assert.equal(isBackupStale('2026-06-09T00:00:00.000Z', now), false); // 2 hari
  assert.equal(isBackupStale('2026-05-02T00:00:00.000Z', now), true); // 40 hari
  assert.equal(isBackupStale('2026-05-12T00:00:00.000Z', now), false); // tepat 30 hari: belum >30
});
