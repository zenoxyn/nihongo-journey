import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computePacing } from '@/src/services/StudyPlanner';

test('computePacing: ceil(remaining/days) dengan lantai 1 lesson/hari', () => {
  assert.deepEqual(computePacing({ remainingLessons: 100, daysLeft: 30, dueNow: 12 }), {
    daysLeft: 30,
    remainingLessons: 100,
    lessonsPerDay: 4,
    dueReviewsToday: 12,
  });
  assert.equal(
    computePacing({ remainingLessons: 3, daysLeft: 30, dueNow: 0 })?.lessonsPerDay,
    1
  );
  assert.equal(
    computePacing({ remainingLessons: 0, daysLeft: 30, dueNow: 5 })?.lessonsPerDay,
    0
  );
});

test('computePacing: tanpa target / lewat target menghasilkan null', () => {
  assert.equal(computePacing({ remainingLessons: 10, daysLeft: null, dueNow: 0 }), null);
  assert.equal(computePacing({ remainingLessons: 10, daysLeft: 0, dueNow: 0 }), null);
  assert.equal(computePacing({ remainingLessons: 10, daysLeft: -3, dueNow: 0 }), null);
});

test('computePacing: input negatif dinormalisasi aman', () => {
  const result = computePacing({ remainingLessons: -5, daysLeft: 10, dueNow: -2 });
  assert.equal(result?.remainingLessons, 0);
  assert.equal(result?.lessonsPerDay, 0);
  assert.equal(result?.dueReviewsToday, 0);
});
