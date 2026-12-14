import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import {
  getExamplesByGrammar,
  getGrammarById,
  getLessonById,
  grammarPatterns,
  lessons,
  loadAllDatasets,
} from '@/src/content/contentRegistry';
import { createMemoryStorage, LocalStorageAdapter } from '@/src/persistence';
import { ReviewScheduler } from '@/src/services/ReviewScheduler';
import { ReviewCardSchema } from '@/src/schemas/user';

// Note: the grammar-card display (cloze/example resolution) lives inside the
// ReviewPage component and is not exported, so it cannot be unit-tested here
// without pulling the React tree into the node test runner. What is covered
// below is the service/data side it depends on: enrollment via the generic
// path, enrollment from lessons, the due queue, the card schema, and the
// pattern/example data the display resolves against.

const T0 = '2026-11-20T10:00:00.000Z';

before(async () => {
  await loadAllDatasets();
});

function createScheduler(): ReviewScheduler {
  return new ReviewScheduler(new LocalStorageAdapter(createMemoryStorage()));
}

test('enrollCard grammar works through the generic path and is idempotent', () => {
  const scheduler = createScheduler();

  const first = scheduler.enrollCard('grammar', 'GRA-001', T0);
  assert.equal(first.created, true);
  assert.equal(first.card.targetType, 'grammar');
  assert.equal(first.card.targetId, 'GRA-001');
  assert.equal(first.card.state, 'new');
  assert.equal(first.card.dueAt, T0);

  const second = scheduler.enrollCard('grammar', 'GRA-001', T0);
  assert.equal(second.created, false);
  assert.equal(second.card.id, first.card.id);
  assert.equal(scheduler.getAllCards().length, 1);

  assert.equal(scheduler.findCardByTarget('grammar', 'GRA-001')?.id, first.card.id);
  // Same id under a different type is a different card.
  assert.equal(scheduler.findCardByTarget('vocabulary', 'GRA-001'), undefined);
});

test('grammar cards pass the stored-card schema (targetType grammar)', () => {
  const scheduler = createScheduler();
  const { card } = scheduler.enrollCard('grammar', 'GRA-002', T0);
  const parsed = ReviewCardSchema.parse(card);
  assert.equal(parsed.targetType, 'grammar');
  assert.equal(parsed.targetId, 'GRA-002');
});

test('enrollFromLesson registers grammar links from a grammar lesson', () => {
  const scheduler = createScheduler();
  const lesson = getLessonById('LES-GRA-001');
  assert.ok(lesson, 'LES-GRA-001 harus ada');
  assert.ok(lesson.contentLinks.length > 0);
  assert.ok(lesson.contentLinks.every((l) => l.targetType === 'grammar'));

  const enrolled = scheduler.enrollFromLesson('LES-GRA-001', T0);
  assert.equal(enrolled, lesson.contentLinks.length);

  for (const link of lesson.contentLinks) {
    const card = scheduler.findCardByTarget('grammar', link.targetId);
    assert.ok(card, `kartu grammar ${link.targetId} harus terdaftar`);
    assert.equal(card.targetType, 'grammar');
  }
  assert.equal(scheduler.getAllCards().length, lesson.contentLinks.length);
});

test('enrollFromLesson enrolls grammar alongside other types and skips duplicates', () => {
  const scheduler = createScheduler();

  // Find any lesson that links grammar (LES-GRA-001 is all-grammar; other
  // lessons may mix types) and enroll it twice.
  const lessonWithGrammar = lessons.find((l) =>
    l.contentLinks.some((link) => link.targetType === 'grammar')
  );
  assert.ok(lessonWithGrammar, 'harus ada lesson dengan contentLink grammar');

  const first = scheduler.enrollFromLesson(lessonWithGrammar.contentKey, T0);
  assert.ok(first > 0);
  for (const link of lessonWithGrammar.contentLinks) {
    const card = scheduler.findCardByTarget(link.targetType, link.targetId);
    assert.ok(card, `${link.targetType}:${link.targetId} harus terdaftar`);
  }

  const second = scheduler.enrollFromLesson(lessonWithGrammar.contentKey, T0);
  assert.equal(second, 0, 'enroll kedua tidak boleh menduplikasi kartu');
});

test('due queue contains grammar cards and they can be rated like other cards', () => {
  const scheduler = createScheduler();
  const grammar = scheduler.enrollCard('grammar', 'GRA-003', T0).card;
  scheduler.enrollCard('vocabulary', 'VOC-001', T0);

  const queue = scheduler.getDueQueue(T0);
  assert.ok(queue.some((c) => c.id === grammar.id && c.targetType === 'grammar'));

  const rated = scheduler.rateCard(grammar.id, 'good', 1200, T0);
  assert.equal(rated.card.targetType, 'grammar');
  assert.equal(rated.card.state, 'review');
  assert.equal(rated.card.intervalDays, 3);
  assert.equal(rated.card.dueAt, '2026-11-23T10:00:00.000Z');
  // No longer due right away.
  assert.ok(!scheduler.getDueQueue(T0).some((c) => c.id === grammar.id));
});

test('every grammar pattern resolves to at least one example for card display', () => {
  // ReviewPage resolves a grammar card via getGrammarById + the pattern's
  // first example (getExamplesByGrammar). Guard that data here.
  assert.ok(grammarPatterns.length > 0);
  for (const pattern of grammarPatterns) {
    assert.equal(getGrammarById(pattern.contentKey)?.contentKey, pattern.contentKey);
    const examples = getExamplesByGrammar(pattern.contentKey);
    assert.ok(examples.length > 0, `${pattern.contentKey} harus punya contoh`);
    const first = examples[0];
    assert.ok(first.japanese.length > 0);
    assert.ok(first.reading.length > 0);
    assert.ok(first.translationId.length > 0);
  }
});
