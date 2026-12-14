import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeNextIntervalDays,
  easeFactorForLapses,
  formatIntervalHint,
  MAX_INTERVAL_DAYS,
} from '@/src/config/review';
import { createMemoryStorage, LocalStorageAdapter } from '@/src/persistence';
import { UserSettingsSchema } from '@/src/schemas/user';
import { STORAGE_KEYS } from '@/src/types/user';
import { ReviewScheduler } from '@/src/services/ReviewScheduler';

const T0 = '2026-11-20T10:00:00.000Z';

function createScheduler() {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  return { storage, scheduler: new ReviewScheduler(storage) };
}

test('[SRS adaptif] rating pertama tetap memakai basis lama (Hard 1, Good 3, Easy 7 hari)', () => {
  const { scheduler } = createScheduler();
  const hard = scheduler.enrollCard('vocabulary', 'VOC-HARD', T0).card;
  const good = scheduler.enrollCard('vocabulary', 'VOC-GOOD', T0).card;
  const easy = scheduler.enrollCard('vocabulary', 'VOC-EASY', T0).card;

  assert.equal(scheduler.rateCard(hard.id, 'hard', 100, T0).card.intervalDays, 1);
  assert.equal(scheduler.rateCard(good.id, 'good', 100, T0).card.intervalDays, 3);
  assert.equal(scheduler.rateCard(easy.id, 'easy', 100, T0).card.intervalDays, 7);
});

test('[SRS adaptif] Good berulang menumbuhkan interval, bukan selalu 3 hari', () => {
  const { scheduler } = createScheduler();
  const card = scheduler.enrollCard('vocabulary', 'VOC-GROW', T0).card;

  // 3 (basis) -> 3*2.2=7 -> 7*2.2=15, lalu Hard 15*1.2=18, Easy 18*2.2*1.3=51.
  assert.equal(scheduler.rateCard(card.id, 'good', 100, T0).card.intervalDays, 3);
  assert.equal(scheduler.rateCard(card.id, 'good', 100, T0).card.intervalDays, 7);
  assert.equal(scheduler.rateCard(card.id, 'good', 100, T0).card.intervalDays, 15);
  assert.equal(scheduler.rateCard(card.id, 'hard', 100, T0).card.intervalDays, 18);
  assert.equal(scheduler.rateCard(card.id, 'easy', 100, T0).card.intervalDays, 51);
});

test('[SRS adaptif] lapse menurunkan ease: kartu yang pernah Again tumbuh lebih lambat', () => {
  const { scheduler } = createScheduler();
  const lapsed = scheduler.enrollCard('vocabulary', 'VOC-LAPSED', T0).card;
  scheduler.rateCard(lapsed.id, 'again', 100, T0); // lapseCount 1, interval reset 0
  scheduler.rateCard(lapsed.id, 'good', 100, T0); // basis 3
  const afterLapse = scheduler.rateCard(lapsed.id, 'good', 100, T0).card.intervalDays;

  assert.equal(afterLapse, 6); // round(3 * 2.1)
  assert.equal(easeFactorForLapses(0), 2.2);
  assert.equal(easeFactorForLapses(1), 2.1);
  assert.equal(easeFactorForLapses(99), 1.3); // floor
  assert.ok(afterLapse < computeNextIntervalDays({ intervalDays: 3, lapseCount: 0 }, 'good'));
});

test('[SRS adaptif] Again mereset interval ke langkah belajar, interval tidak pernah melewati batas atas', () => {
  const { scheduler } = createScheduler();
  const card = scheduler.enrollCard('vocabulary', 'VOC-CAP', T0).card;
  scheduler.rateCard(card.id, 'good', 100, T0);

  const again = scheduler.rateCard(card.id, 'again', 100, T0);
  assert.equal(again.card.intervalDays, 0);
  assert.equal(again.card.state, 'learning');
  assert.equal(again.card.dueAt, '2026-11-20T10:10:00.000Z');

  let previous = 0;
  for (let i = 0; i < 30; i++) {
    const next = scheduler.rateCard(card.id, 'good', 100, T0).card.intervalDays;
    assert.ok(next >= previous, `interval harus monoton naik (${previous} -> ${next})`);
    assert.ok(next <= MAX_INTERVAL_DAYS);
    previous = next;
  }
  assert.equal(previous, MAX_INTERVAL_DAYS);
});

test('[SRS adaptif] hint tombol rating dihitung untuk kartu ini, bukan label config statis', () => {
  assert.equal(formatIntervalHint({ intervalDays: 0, lapseCount: 0 }, 'again'), '10 menit');
  assert.equal(formatIntervalHint({ intervalDays: 0, lapseCount: 0 }, 'hard'), '1 hari');
  assert.equal(formatIntervalHint({ intervalDays: 0, lapseCount: 0 }, 'good'), '3 hari');
  assert.equal(formatIntervalHint({ intervalDays: 15, lapseCount: 0 }, 'good'), '33 hari');
});

test('[Furigana] settings lama tanpa field showFurigana tetap valid dan mendapat default true', () => {
  const legacy = {
    showRomaji: true,
    showReadingLine: false,
    theme: 'light',
    timezone: 'Asia/Jakarta',
    masteryThresholdPercent: 80,
    schemaVersion: 1,
  };
  // Schema level (jalur import backup lama):
  assert.equal(UserSettingsSchema.parse(legacy).showFurigana, true);

  // Storage level (settings tersimpan dari versi sebelumnya):
  const backend = createMemoryStorage();
  backend.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(legacy));
  const storage = new LocalStorageAdapter(backend);
  const settings = storage.getSettings();
  assert.equal(settings.showFurigana, true);
  assert.equal(settings.showReadingLine, false);
});

test('[RomajiMode] settings lama tanpa field romajiMode tetap valid dan mendapat default auto', () => {
  const legacy = {
    showRomaji: true,
    showReadingLine: true,
    showFurigana: true,
    theme: 'light',
    timezone: 'Asia/Jakarta',
    masteryThresholdPercent: 80,
    schemaVersion: 1,
  };
  assert.equal(UserSettingsSchema.parse(legacy).romajiMode, 'auto');

  const backend = createMemoryStorage();
  backend.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(legacy));
  const storage = new LocalStorageAdapter(backend);
  const settings = storage.getSettings();
  assert.equal(settings.romajiMode, 'auto');
  assert.equal(settings.showRomaji, true);
});
