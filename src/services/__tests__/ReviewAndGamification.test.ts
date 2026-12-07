import assert from 'node:assert/strict';
import test from 'node:test';
import { createMemoryStorage, LocalStorageAdapter } from '@/src/persistence';
import { ReviewScheduler } from '@/src/services/ReviewScheduler';
import { calculateStreak } from '@/src/services/StreakCalculator';
import { getLocalDateString } from '@/src/services/timezone';
import { XpService } from '@/src/services/XpService';

test('ReviewScheduler schedules exact SRS intervals, enforces batch 20, timezone due counts, and 50 XP daily cap', () => {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  const scheduler = new ReviewScheduler(storage);
  const xp = new XpService(storage);
  const t0 = '2026-11-20T10:00:00.000Z';

  // Idempotent enrollment
  const e1 = scheduler.enrollCard('vocabulary', 'VOC-001', t0);
  const e2 = scheduler.enrollCard('vocabulary', 'VOC-001', t0);
  assert.equal(e1.created, true);
  assert.equal(e2.created, false);

  // Rating rules: Again 10m learning, Hard 1d review, Good 3d review, Easy 7d review
  const rAgain = scheduler.rateCard(e1.card.id, 'again', 1200, t0);
  assert.equal(rAgain.card.state, 'learning');
  assert.equal(rAgain.card.lapseCount, 1);
  assert.equal(rAgain.card.dueAt, '2026-11-20T10:10:00.000Z');

  const rHard = scheduler.rateCard(e1.card.id, 'hard', 1200, t0);
  assert.equal(rHard.card.state, 'review');
  assert.equal(rHard.card.intervalDays, 1);
  assert.equal(rHard.card.dueAt, '2026-11-21T10:00:00.000Z');

  const rGood = scheduler.rateCard(e1.card.id, 'good', 1200, t0);
  assert.equal(rGood.card.intervalDays, 3);
  assert.equal(rGood.card.dueAt, '2026-11-23T10:00:00.000Z');

  const rEasy = scheduler.rateCard(e1.card.id, 'easy', 1200, t0);
  assert.equal(rEasy.card.intervalDays, 7);
  assert.equal(rEasy.card.dueAt, '2026-11-27T10:00:00.000Z');

  // Batch size 20 & daily 50 XP review cap
  for (let i = 1; i <= 55; i++) {
    const c = scheduler.enrollCard('kana', `CHR-HIR-${String(i).padStart(3, '0')}`, t0).card;
    scheduler.rateCard(c.id, 'good', 500, t0);
  }
  assert.equal(xp.getTodayXp(t0, 'Asia/Jakarta'), 50);

  // Enroll 25 due cards and check batch size 20
  const dueTime = '2026-11-28T00:00:00.000Z';
  const queue = scheduler.getDueQueue(dueTime);
  assert.equal(queue.length, 20);
  const counts = scheduler.getDueCounts('2026-11-20T10:00:00.000Z', 'Asia/Jakarta');
  assert.equal(counts.totalActive, 56);
  assert.equal(counts.next7Days, 56);
});

test('Timezone localDate and StreakCalculator work cleanly across Asia/Jakarta midnight', () => {
  // 2026-11-20T18:00:00Z is 2026-11-21 01:00 in Asia/Jakarta (+07:00)
  assert.equal(getLocalDateString('2026-11-20T18:00:00.000Z', 'Asia/Jakarta'), '2026-11-21');
  assert.equal(getLocalDateString('2026-11-20T18:00:00.000Z', 'UTC'), '2026-11-20');

  const streak = calculateStreak(
    {
      xpEvents: [
        {
          id: 'x1',
          eventType: 'lesson_completed',
          xp: 20,
          idempotencyKey: 'k1',
          sourceType: 'lesson',
          sourceId: 'L1',
          occurredAt: '2026-11-18T10:00:00.000Z',
          localDate: '2026-11-18',
        },
        {
          id: 'x2',
          eventType: 'lesson_completed',
          xp: 20,
          idempotencyKey: 'k2',
          sourceType: 'lesson',
          sourceId: 'L2',
          occurredAt: '2026-11-19T10:00:00.000Z',
          localDate: '2026-11-19',
        },
        {
          id: 'x3',
          eventType: 'lesson_completed',
          xp: 20,
          idempotencyKey: 'k3',
          sourceType: 'lesson',
          sourceId: 'L3',
          occurredAt: '2026-11-20T10:00:00.000Z',
          localDate: '2026-11-20',
        },
      ],
      reviewLogs: [],
      progress: [],
      attempts: [],
    },
    '2026-11-20T12:00:00.000Z',
    'Asia/Jakarta'
  );
  assert.equal(streak.currentStreak, 3);
  assert.equal(streak.longestStreak, 3);
  assert.equal(streak.activeToday, true);
});
