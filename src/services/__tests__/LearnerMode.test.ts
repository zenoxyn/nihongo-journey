import assert from 'node:assert/strict';
import test from 'node:test';
import { isBrandNewLearner } from '@/src/services/LearnerModeService';

const cases: Array<{
  name: string;
  signals: Parameters<typeof isBrandNewLearner>[0];
  expected: boolean;
}> = [
  {
    name: 'semua sinyal nol adalah pengguna baru',
    signals: { progressCount: 0, totalXp: 0, attemptCount: 0, reviewDueCount: 0 },
    expected: true,
  },
  {
    name: 'satu record lesson terbuka bukan pengguna baru',
    signals: { progressCount: 1, totalXp: 0, attemptCount: 0, reviewDueCount: 0 },
    expected: false,
  },
  {
    name: 'XP dari seed/import bukan pengguna baru',
    signals: { progressCount: 0, totalXp: 30, attemptCount: 0, reviewDueCount: 0 },
    expected: false,
  },
  {
    name: 'satu attempt bukan pengguna baru',
    signals: { progressCount: 0, totalXp: 0, attemptCount: 1, reviewDueCount: 0 },
    expected: false,
  },
  {
    name: 'kartu review jatuh tempo bukan pengguna baru',
    signals: { progressCount: 0, totalXp: 0, attemptCount: 0, reviewDueCount: 5 },
    expected: false,
  },
  {
    name: 'aktivitas campuran bukan pengguna baru',
    signals: { progressCount: 3, totalXp: 120, attemptCount: 2, reviewDueCount: 4 },
    expected: false,
  },
];

for (const { name, signals, expected } of cases) {
  test(`isBrandNewLearner: ${name}`, () => {
    assert.equal(isBrandNewLearner(signals), expected);
  });
}
