import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import { XP_CONFIG } from '@/src/config/gamification';
import { REVIEW_CONFIG } from '@/src/config/review';
import {
  ALL_QUESTION_MODULE_IDS,
  contentModules,
  getLessonById,
  lessons,
  loadAllAssessments,
  loadPassages,
  loadQuestionsForModules,
} from '@/src/content/contentRegistry';
import { createMemoryStorage, LocalStorageAdapter } from '@/src/persistence';
import { AchievementService } from '@/src/services/AchievementService';
import { AttemptService } from '@/src/services/AttemptService';
import { isLessonMastered } from '@/src/services/MasteryEvaluator';
import { checkPrerequisites } from '@/src/services/PathRecommender';
import { PersonalVocabService } from '@/src/services/PersonalVocabService';
import { ProgressService } from '@/src/services/ProgressService';
import { ReviewScheduler } from '@/src/services/ReviewScheduler';
import { SettingsService } from '@/src/services/SettingsService';
import { getLocalDateString } from '@/src/services/timezone';
import { XpService } from '@/src/services/XpService';
import type { LessonProgress } from '@/src/types/user';

const T0 = '2026-11-20T03:00:00.000Z';

// Questions are lazy-loaded per module; preload all datasets once so the
// synchronous AttemptService.startOrResume calls below can resolve them.
before(async () => {
  await loadQuestionsForModules([...ALL_QUESTION_MODULE_IDS]);
  await loadPassages();
  await loadAllAssessments();
});

function createServices() {
  const storage = new LocalStorageAdapter(createMemoryStorage());
  return {
    storage,
    progress: new ProgressService(storage),
    attempts: new AttemptService(storage),
    settings: new SettingsService(storage),
    xp: new XpService(storage),
    review: new ReviewScheduler(storage),
    achievements: new AchievementService(storage),
    personalVocab: new PersonalVocabService(storage),
  };
}

function makeProgress(
  overrides: Partial<LessonProgress> & Pick<LessonProgress, 'lessonId'>
): LessonProgress {
  return {
    status: 'in_progress',
    firstOpenedAt: T0,
    lastOpenedAt: T0,
    contentCompletedAt: null,
    evaluationSubmittedAt: null,
    completedAt: null,
    bestEvaluationPercent: null,
    bestAttemptId: null,
    ...overrides,
  };
}

// Seed `count` XP review_rated (masing-masing REVIEW_RATED=1) lewat jalur publik.
function seedReviewXp(
  xp: XpService,
  count: number,
  occurredAt: string,
  prefix: string
): void {
  for (let i = 1; i <= count; i++) {
    const ev = xp.awardReviewXp(`${prefix}-${i}`, occurredAt, 'Asia/Jakarta');
    assert.ok(ev, `seed review XP #${i} harus ter-award`);
    assert.equal(ev.xp, 1);
  }
}

// ---------------------------------------------------------------------------
// 1. MasteryEvaluator.isLessonMastered
// ---------------------------------------------------------------------------

test('[1 Mastery] bestEvaluationPercent tepat di threshold (80) -> mastered', () => {
  const p = makeProgress({
    lessonId: 'LES-WS-001',
    status: 'completed',
    completedAt: T0,
    bestEvaluationPercent: 80,
  });
  assert.equal(isLessonMastered(p, 80), true);
});

test('[1 Mastery] bestEvaluationPercent 1 poin di bawah threshold (79 < 80) -> tidak mastered', () => {
  const p = makeProgress({
    lessonId: 'LES-WS-001',
    status: 'completed',
    completedAt: T0,
    bestEvaluationPercent: 79,
  });
  assert.equal(isLessonMastered(p, 80), false);
});

test('[1 Mastery] best=100 tetapi completedAt=null -> tidak mastered', () => {
  const p = makeProgress({
    lessonId: 'LES-WS-001',
    status: 'in_progress',
    completedAt: null,
    bestEvaluationPercent: 100,
  });
  assert.equal(isLessonMastered(p, 80), false);
});

test('[1 Mastery] bestEvaluationPercent=null (sudah completed) -> tidak mastered', () => {
  const p = makeProgress({
    lessonId: 'LES-JLP-001',
    status: 'completed',
    completedAt: T0,
    bestEvaluationPercent: null,
  });
  assert.equal(isLessonMastered(p, 80), false);
});

// ---------------------------------------------------------------------------
// 2. XpService: cap review harian 50
//    awardReviewXp (XpService.ts:44-68): cap hanya menjumlah eventType
//    'review_rated' pada localDate tsb; >=50 -> null (pemanggil memetakan
//    null -> 0). getTodayXp (XpService.ts:74-81) sebaliknya menjumlah SEMUA
//    eventType pada localDate tsb — dua definisi berbeda, dikunci di bawah.
// ---------------------------------------------------------------------------

test('[2 XP cap] 49 XP review hari ini -> award berikut 50, award sesudahnya 0 (null)', () => {
  assert.equal(XP_CONFIG.REVIEW_DAILY_CAP, 50);
  assert.equal(XP_CONFIG.REVIEW_RATED, 1);
  const { xp } = createServices();
  const t = '2026-11-20T03:00:00.000Z'; // 10:00 Asia/Jakarta, localDate 2026-11-20

  seedReviewXp(xp, 49, t, 'seed-49');
  assert.equal(xp.getTodayXp(t, 'Asia/Jakarta'), 49);

  const fiftieth = xp.awardReviewXp('boundary-50', t, 'Asia/Jakarta');
  assert.ok(fiftieth);
  assert.equal(fiftieth.xp, 1);
  assert.equal(xp.getTodayXp(t, 'Asia/Jakarta'), 50);

  const fiftyFirst = xp.awardReviewXp('boundary-51', t, 'Asia/Jakarta');
  assert.equal(fiftyFirst, null);
  assert.equal(xp.getTodayXp(t, 'Asia/Jakarta'), 50);
  assert.equal(xp.getTotalXp(), 50);
});

test('[2 XP cap] XP non-review hari sama tidak memakan cap review; getTodayXp menghitung semua eventType', () => {
  // Niat kode: cap review hanya menjumlah 'review_rated', jadi XP
  // lesson_completed tidak mengurangi jatah review. Namun getTodayXp
  // menjumlah semua tipe pada localDate — jadi total hari ini bisa > 50
  // walau cap review sudah penuh.
  const { xp } = createServices();
  const t = '2026-11-20T03:00:00.000Z';

  seedReviewXp(xp, 49, t, 'seed-49-nonreview');

  const lessonEvent = xp.awardIfNew({
    eventType: 'lesson_completed',
    xp: 20,
    idempotencyKey: 'lesson_completed:LES-BOUNDARY',
    sourceType: 'lesson',
    sourceId: 'LES-BOUNDARY',
    occurredAt: t,
    timezone: 'Asia/Jakarta',
  });
  assert.ok(lessonEvent);

  // getTodayXp = 49 review + 20 lesson = 69 (semua tipe)
  assert.equal(xp.getTodayXp(t, 'Asia/Jakarta'), 69);

  // Cap review belum penuh (49 review_rated) -> award review tetap masuk.
  const nextReview = xp.awardReviewXp('boundary-after-nonreview', t, 'Asia/Jakarta');
  assert.ok(nextReview);
  assert.equal(nextReview.xp, 1);
  assert.equal(xp.getTodayXp(t, 'Asia/Jakarta'), 70);

  // Sekarang review_rated = 50 -> award berikutnya ditolak.
  assert.equal(xp.awardReviewXp('boundary-after-nonreview-2', t, 'Asia/Jakarta'), null);
  assert.equal(xp.getTodayXp(t, 'Asia/Jakarta'), 70);
});

test('[2 XP cap] cap reset di hari lokal berikutnya (lintas tengah malam Asia/Jakarta)', () => {
  const { xp } = createServices();
  const beforeMidnightUtc = '2026-11-20T16:30:00.000Z'; // 23:30 Jakarta, 2026-11-20
  const afterMidnightUtc = '2026-11-20T17:30:00.000Z'; // 00:30 Jakarta, 2026-11-21

  assert.equal(getLocalDateString(beforeMidnightUtc, 'Asia/Jakarta'), '2026-11-20');
  assert.equal(getLocalDateString(afterMidnightUtc, 'Asia/Jakarta'), '2026-11-21');

  seedReviewXp(xp, 50, beforeMidnightUtc, 'seed-50-sebelum-tengah-malam');
  assert.equal(xp.getTodayXp(beforeMidnightUtc, 'Asia/Jakarta'), 50);
  assert.equal(
    xp.awardReviewXp('masih-hari-sama', beforeMidnightUtc, 'Asia/Jakarta'),
    null
  );

  const nextDay = xp.awardReviewXp('hari-baru-1', afterMidnightUtc, 'Asia/Jakarta');
  assert.ok(nextDay);
  assert.equal(nextDay.xp, 1);
  assert.equal(xp.getTodayXp(afterMidnightUtc, 'Asia/Jakarta'), 1);
  assert.equal(xp.getTodayXp(beforeMidnightUtc, 'Asia/Jakarta'), 50);
});

// ---------------------------------------------------------------------------
// 3. ReviewScheduler: batch due 20
// ---------------------------------------------------------------------------

test('[3 SRS] tepat 20 kartu due -> antrean 20', () => {
  assert.equal(REVIEW_CONFIG.batchSize, 20);
  const { review } = createServices();
  const t = '2026-11-20T10:00:00.000Z';
  for (let i = 1; i <= 20; i++) {
    review.enrollCard('vocabulary', `VOC-BOUND20-${String(i).padStart(3, '0')}`, t);
  }
  const queue = review.getDueQueue(t);
  assert.equal(queue.length, 20);
});

test('[3 SRS] 21 kartu due -> antrean tetap 20 (cap batchSize)', () => {
  const { review } = createServices();
  const t = '2026-11-20T10:00:00.000Z';
  for (let i = 1; i <= 21; i++) {
    review.enrollCard('vocabulary', `VOC-BOUND21-${String(i).padStart(3, '0')}`, t);
  }
  const queue = review.getDueQueue(t);
  assert.equal(queue.length, 20);
  assert.equal(new Set(queue.map((c) => c.id)).size, 20);
});

test('[3 SRS] kartu dengan dueAt == now terikut; dueAt 1ms sesudah now belum terikut', () => {
  const { review } = createServices();
  const exactlyNow = '2026-11-20T10:00:00.000Z';
  const oneMsLater = '2026-11-20T10:00:00.001Z';
  const cardNow = review.enrollCard('vocabulary', 'VOC-DUE-EQUAL', exactlyNow).card;
  const cardLater = review.enrollCard('vocabulary', 'VOC-DUE-AFTER', oneMsLater).card;

  assert.deepEqual(
    review.getDueQueue('2026-11-20T09:59:59.999Z').map((c) => c.id),
    []
  );
  assert.deepEqual(review.getDueQueue(exactlyNow).map((c) => c.id), [cardNow.id]);
  assert.deepEqual(
    review.getDueQueue(oneMsLater).map((c) => c.id).sort(),
    [cardNow.id, cardLater.id].sort()
  );
});

test('[3 SRS] kartu suspended tidak masuk antrean due', () => {
  const { review } = createServices();
  const t = '2026-11-20T10:00:00.000Z';
  const active = review.enrollCard('vocabulary', 'VOC-AKTIF', t).card;
  review.enrollCard('vocabulary', 'VOC-SUSPENDED', t);
  review.suspendByTarget('vocabulary', 'VOC-SUSPENDED', t);

  const queue = review.getDueQueue(t);
  assert.deepEqual(queue.map((c) => c.id), [active.id]);
  // Kartu suspended tetap tersimpan, hanya dikeluarkan dari kartu aktif/antrean.
  assert.equal(review.getAllCards().length, 2);
  assert.equal(review.getActiveCards().length, 1);
  const counts = review.getDueCounts(t, 'Asia/Jakarta');
  assert.equal(counts.totalActive, 1);
  assert.equal(counts.dueNow, 1);
});

test('[3 SRS] enrollFromLesson mendaftarkan grammar (WS2)', () => {
  const { review } = createServices();
  const t = '2026-11-20T10:00:00.000Z';

  // LES-GRA-001: contentLinks-nya hanya grammar (GRA-001, GRA-002).
  const lesson = getLessonById('LES-GRA-001')!;
  assert.ok(lesson.contentLinks.length > 0);
  assert.ok(lesson.contentLinks.every((l) => l.targetType === 'grammar'));

  const enrolled = review.enrollFromLesson('LES-GRA-001', t);
  assert.equal(enrolled, lesson.contentLinks.length);
  const cards = review.getAllCards();
  assert.equal(cards.length, lesson.contentLinks.length);
  assert.ok(cards.every((c) => c.targetType === 'grammar'));
});

// ---------------------------------------------------------------------------
// 4. AttemptService: expiry simulasi & abandon
//    getAttemptById/submitAttempt memakai nowUtc >= expiresAt -> expired.
// ---------------------------------------------------------------------------

test('[4 Expiry] 1 detik sebelum expiresAt masih in_progress', () => {
  const { attempts } = createServices();
  const t0 = '2026-11-20T03:00:00.000Z';
  const loaded = attempts.startOrResume('SIM-001', t0);
  // SIM-001 suggestedMinutes = 90 (official N5 total duration).
  assert.equal(loaded.attempt.expiresAt, '2026-11-20T04:30:00.000Z');

  const before = attempts.getAttemptById(loaded.attempt.id, '2026-11-20T04:29:59.000Z')!;
  assert.equal(before.attempt.status, 'in_progress');
  assert.equal(before.attempt.submittedAt, null);
  // Belum dimutasikan ke expired di storage.
  assert.equal(attempts.getAttemptsForAssessment('SIM-001')[0].status, 'in_progress');
});

test('[4 Expiry] pada now == expiresAt tepat -> expired dengan submittedAt = expiresAt', () => {
  const { attempts } = createServices();
  const t0 = '2026-11-20T03:00:00.000Z';
  const loaded = attempts.startOrResume('SIM-001', t0);
  const expiresAt = loaded.attempt.expiresAt!;

  const atExpiry = attempts.getAttemptById(loaded.attempt.id, expiresAt)!;
  assert.equal(atExpiry.attempt.status, 'expired');
  assert.equal(atExpiry.attempt.submittedAt, expiresAt);
});

test('[4 Expiry] submit tepat sesudah expiresAt -> expired, bukan submitted', () => {
  const { attempts } = createServices();
  const t0 = '2026-11-20T03:00:00.000Z';
  const loaded = attempts.startOrResume('SIM-001', t0);
  const expiresAt = loaded.attempt.expiresAt!;

  const submitted = attempts.submitAttempt(loaded.attempt.id, '2026-11-20T04:30:01.000Z');
  assert.equal(submitted.attempt.status, 'expired');
  assert.equal(submitted.attempt.submittedAt, expiresAt);
});

test('[4 Abandon] abandonAttempt: in_progress -> abandoned, lalu startOrResume membuat attempt baru', () => {
  const { attempts } = createServices();
  const t0 = '2026-11-20T03:00:00.000Z';
  const loaded = attempts.startOrResume('SIM-001', t0);

  attempts.abandonAttempt(loaded.attempt.id);
  const oldAttempt = attempts.getAttemptById(loaded.attempt.id, t0)!;
  assert.equal(oldAttempt.attempt.status, 'abandoned');

  const resumed = attempts.startOrResume('SIM-001', '2026-11-20T03:01:00.000Z');
  assert.notEqual(resumed.attempt.id, loaded.attempt.id);
  assert.equal(resumed.attempt.status, 'in_progress');

  const all = attempts.getAttemptsForAssessment('SIM-001');
  assert.equal(all.length, 2);
  assert.equal(all.find((a) => a.id === loaded.attempt.id)?.status, 'abandoned');
  assert.equal(all.find((a) => a.id === resumed.attempt.id)?.status, 'in_progress');
});

// ---------------------------------------------------------------------------
// 5. XP simulasi expired berbatas.
//    AttemptService.finalizeAttempt (AttemptService.ts:285-287,361-370):
//    syarat XP simulasi adalah answeredScorableCount / scorableCount >= 0.5
//    (TERJAWAB, bukan benar). SIM-001 punya 70 soal scorable (setelah
//    rebalance OP), jadi minimum terjawab yang lolos adalah 70/2 = 35,
//    dan 34 gagal.
// ---------------------------------------------------------------------------

function runExpiredSimulation(answeredCount: number, mode: 'correct' | 'wrong') {
  const { attempts, xp } = createServices();
  const t0 = '2026-11-20T03:00:00.000Z';
  const loaded = attempts.startOrResume('SIM-001', t0);
  const scorableResponses = loaded.responses.filter(
    (r) => r.questionSnapshot.questionType !== 'flashcard'
  );

  for (const r of scorableResponses.slice(0, answeredCount)) {
    attempts.saveResponse(
      loaded.attempt.id,
      r.questionId,
      mode === 'correct' ? r.questionSnapshot.correctAnswer : '__JAWABAN_SALAH__',
      1000,
      '2026-11-20T03:10:00.000Z'
    );
  }

  const expired = attempts.getAttemptById(loaded.attempt.id, loaded.attempt.expiresAt!)!;
  return { xp, expiredAttempt: expired.attempt, scorableCount: scorableResponses.length };
}

test('[5 XP simulasi expired] tepat di minimum terjawab (35/70, semua salah) -> XP 25 masuk', () => {
  assert.equal(XP_CONFIG.SIMULATION_SUBMITTED, 25);
  const minAnswered = Math.ceil(70 / 2); // 35
  const { xp, expiredAttempt, scorableCount } = runExpiredSimulation(minAnswered, 'wrong');

  assert.equal(scorableCount, 70);
  assert.equal(expiredAttempt.status, 'expired');
  // Semua jawaban salah: correctCount=0 membuktikan syaratnya "terjawab", bukan "benar".
  assert.equal(expiredAttempt.correctCount, 0);
  assert.equal(xp.getTotalXp(), 25);
  const simEvents = xp.getEvents().filter((e) => e.eventType === 'attempt_submitted');
  assert.equal(simEvents.length, 1);
  assert.equal(simEvents[0].xp, 25);
});

test('[5 XP simulasi expired] satu soal di bawah minimum terjawab (34/70, semua benar) -> XP tidak masuk', () => {
  const belowMin = Math.ceil(70 / 2) - 1; // 34
  const { xp, expiredAttempt, scorableCount } = runExpiredSimulation(belowMin, 'correct');

  assert.equal(scorableCount, 70);
  assert.equal(expiredAttempt.status, 'expired');
  assert.equal(expiredAttempt.correctCount, 34);
  assert.equal(xp.getTotalXp(), 0);
  assert.equal(xp.getEvents().filter((e) => e.eventType === 'attempt_submitted').length, 0);
});

// ---------------------------------------------------------------------------
// 6. AchievementService.evaluateAndUnlock
//    Definisi: first_lesson, first_mastery, streak_7, hiragana_complete,
//    reviews_100, first_simulation (config/gamification.ts).
// ---------------------------------------------------------------------------

test('[6 Achievement] lesson pertama selesai -> first_lesson ter-unlock (idempoten)', () => {
  const { storage, achievements, settings } = createServices();
  settings.updateSettings({ masteryThresholdPercent: 80, timezone: 'Asia/Jakarta' });

  // best=null -> first_mastery tidak ikut terpicu; hanya 1 hari aktif -> bukan streak_7.
  storage.saveProgress([
    makeProgress({
      lessonId: 'LES-JLP-001',
      status: 'completed',
      contentCompletedAt: '2026-11-20T03:00:00.000Z',
      completedAt: '2026-11-20T03:00:00.000Z',
      bestEvaluationPercent: null,
    }),
  ]);

  const now = '2026-11-20T04:00:00.000Z';
  const newly = achievements.evaluateAndUnlock(now);
  assert.deepEqual(newly.map((a) => a.achievementKey), ['first_lesson']);
  assert.equal(achievements.getUnlocked().length, 1);

  // Evaluasi kedua tidak meng-unlock ulang.
  assert.equal(achievements.evaluateAndUnlock(now).length, 0);
  assert.equal(achievements.getUnlocked().length, 1);
});

test('[6 Achievement] streak 7 hari berturut -> streak_7 ter-unlock', () => {
  const { storage, achievements, settings } = createServices();
  settings.updateSettings({ masteryThresholdPercent: 80, timezone: 'Asia/Jakarta' });

  const dates = [
    '2026-11-14',
    '2026-11-15',
    '2026-11-16',
    '2026-11-17',
    '2026-11-18',
    '2026-11-19',
    '2026-11-20',
  ];
  storage.saveXpEvents(
    dates.map((date, i) => ({
      id: `xp-streak-seed-${i}`,
      eventType: 'lesson_completed' as const,
      xp: 20,
      idempotencyKey: `streak-seed-${date}`,
      sourceType: 'lesson',
      sourceId: `LES-STREAK-SEED-${i}`,
      occurredAt: `${date}T03:00:00.000Z`,
      localDate: date,
    }))
  );

  const newly = achievements.evaluateAndUnlock('2026-11-20T05:00:00.000Z');
  assert.deepEqual(newly.map((a) => a.achievementKey), ['streak_7']);
  assert.ok(
    achievements.getUnlocked().some((a) => a.achievementKey === 'streak_7')
  );
});

test('[6 Achievement] lesson mastered -> first_mastery (dan first_lesson) ter-unlock', () => {
  const { storage, achievements, settings } = createServices();
  settings.updateSettings({ masteryThresholdPercent: 80, timezone: 'Asia/Jakarta' });

  storage.saveProgress([
    makeProgress({
      lessonId: 'LES-WS-001',
      status: 'completed',
      contentCompletedAt: '2026-11-20T03:00:00.000Z',
      evaluationSubmittedAt: '2026-11-20T03:00:00.000Z',
      completedAt: '2026-11-20T03:00:00.000Z',
      bestEvaluationPercent: 90,
    }),
  ]);

  const newly = achievements.evaluateAndUnlock('2026-11-20T04:00:00.000Z');
  // Urutan mengikuti ACHIEVEMENT_DEFINITIONS.
  assert.deepEqual(newly.map((a) => a.achievementKey), ['first_lesson', 'first_mastery']);
});

// ---------------------------------------------------------------------------
// 7. PathRecommender.checkPrerequisites
// ---------------------------------------------------------------------------

test('[7 Prasyarat] prasyarat belum selesai -> terblokir dan missingIds memuat id prasyarat', () => {
  const lesson = getLessonById('LES-WS-003')!;
  assert.deepEqual(lesson.prerequisites, ['LES-WS-002']);

  // Belum dibuka sama sekali.
  assert.deepEqual(checkPrerequisites(lesson, new Map()), {
    met: false,
    missingIds: ['LES-WS-002'],
  });

  // Sedang dipelajari (completedAt=null) juga belum memenuhi.
  const inProgress = new Map([
    ['LES-WS-002', makeProgress({ lessonId: 'LES-WS-002', completedAt: null })],
  ]);
  assert.deepEqual(checkPrerequisites(lesson, inProgress), {
    met: false,
    missingIds: ['LES-WS-002'],
  });

  // Multi-prasyarat: LES-GRA-001 mensyaratkan LES-WS-022 dan LES-VOC-001;
  // hanya yang belum selesai yang dilaporkan.
  const graLesson = getLessonById('LES-GRA-001')!;
  assert.deepEqual(graLesson.prerequisites, ['LES-WS-022', 'LES-VOC-001']);
  const partial = new Map<string, LessonProgress>([
    [
      'LES-WS-022',
      makeProgress({ lessonId: 'LES-WS-022', status: 'completed', completedAt: T0 }),
    ],
  ]);
  assert.deepEqual(checkPrerequisites(graLesson, partial), {
    met: false,
    missingIds: ['LES-VOC-001'],
  });
});

test('[7 Prasyarat] semua prasyarat selesai -> lolos', () => {
  const lesson = getLessonById('LES-GRA-001')!;
  const done = new Map<string, LessonProgress>(
    lesson.prerequisites.map((id) => [
      id,
      makeProgress({ lessonId: id, status: 'completed', completedAt: T0 }),
    ])
  );
  assert.deepEqual(checkPrerequisites(lesson, done), { met: true, missingIds: [] });
});

test('[7 Prasyarat] lesson tanpa prasyarat -> lolos walau progress kosong', () => {
  const lesson = getLessonById('LES-WS-001')!;
  assert.deepEqual(lesson.prerequisites, []);
  assert.deepEqual(checkPrerequisites(lesson, new Map()), { met: true, missingIds: [] });
});

// ---------------------------------------------------------------------------
// 8. PersonalVocabService.update
// ---------------------------------------------------------------------------

test('[8 PersonalVocab update] memperbarui field yang di-patch & updatedAt; field lain tidak berubah', () => {
  const { personalVocab } = createServices();
  const t0 = '2026-11-20T05:00:00.000Z';
  const t1 = '2026-11-20T06:00:00.000Z';
  const t2 = '2026-11-20T07:00:00.000Z';

  const created = personalVocab.create(
    { word: '桜', reading: 'さくら', meaningId: 'bunga sakura', notes: 'Musim semi' },
    t0
  );
  assert.equal(created.createdAt, t0);
  assert.equal(created.updatedAt, t0);

  const updated = personalVocab.update(
    created.id,
    { meaningId: '  bunga sakura mekar  ', notes: 'Catatan baru' },
    t1
  );
  assert.equal(updated.meaningId, 'bunga sakura mekar'); // ter-trim oleh kode
  assert.equal(updated.notes, 'Catatan baru');
  assert.equal(updated.word, '桜');
  assert.equal(updated.reading, 'さくら');
  assert.equal(updated.createdAt, t0);
  assert.equal(updated.updatedAt, t1);
  assert.deepEqual(personalVocab.getById(created.id), updated);

  // Patch reading kosong/whitespace -> null (perilaku kode: trim() || null).
  const cleared = personalVocab.update(created.id, { reading: '   ' }, t2);
  assert.equal(cleared.reading, null);
  assert.equal(cleared.updatedAt, t2);
  assert.equal(cleared.meaningId, 'bunga sakura mekar');
});

test('[8 PersonalVocab update] id tak dikenal -> throw (perilaku aktual kode, bukan no-op) dan state tidak berubah', () => {
  const { personalVocab } = createServices();
  const t0 = '2026-11-20T05:00:00.000Z';
  const t1 = '2026-11-20T06:00:00.000Z';

  const created = personalVocab.create(
    { word: '猫', reading: 'ねこ', meaningId: 'kucing' },
    t0
  );
  const before = personalVocab.listActive();

  assert.throws(
    () => personalVocab.update('pvoc-tidak-terdaftar', { word: 'X' }, t1),
    /tidak ditemukan/
  );
  assert.deepEqual(personalVocab.listActive(), before);

  // Id yang sudah di-soft-delete juga "tidak ditemukan" (find mensyaratkan deletedAt === null).
  personalVocab.softDelete(created.id, t1);
  assert.throws(
    () => personalVocab.update(created.id, { word: 'X' }, t1),
    /tidak ditemukan/
  );
});

// ---------------------------------------------------------------------------
// 9. ProgressService summaries & recent activity
// ---------------------------------------------------------------------------

test('[9 Progress summaries] campuran completed/mastered/in_progress/belum dibuka dihitung dengan benar', () => {
  const { progress, attempts } = createServices();
  const threshold = 80;
  const t1 = '2026-11-20T01:00:00.000Z';
  const t2 = '2026-11-20T02:00:00.000Z';
  const t3 = '2026-11-20T02:10:00.000Z';
  const t4 = '2026-11-20T03:00:00.000Z';
  const t5 = '2026-11-20T04:00:00.000Z';

  // LES-WS-001 (MOD-001, hasEvaluation): content lalu evaluasi 100% -> completed + mastered.
  progress.openLesson('LES-WS-001', t1);
  const contentOnly = progress.markContentCompleted('LES-WS-001', t1);
  assert.equal(contentOnly.newlyCompleted, false);
  const evalAttempt = attempts.startOrResume('EVAL-LES-WS-001', t2);
  for (const r of evalAttempt.responses) {
    attempts.saveResponse(
      evalAttempt.attempt.id,
      r.questionId,
      r.questionSnapshot.correctAnswer,
      1000,
      t2
    );
  }
  const submitted = attempts.submitAttempt(evalAttempt.attempt.id, t3);
  assert.equal(submitted.attempt.scorePercent, 100);

  // LES-JLP-001 (MOD-006, tanpa evaluasi): completed lewat konten, best=null -> tidak mastered.
  progress.openLesson('LES-JLP-001', t1);
  assert.equal(progress.markContentCompleted('LES-JLP-001', t4).newlyCompleted, true);

  // LES-WS-002 (MOD-001): hanya dibuka -> in_progress.
  progress.openLesson('LES-WS-002', t5);

  // Sisanya belum dibuka.

  const global = progress.getGlobalSummary(threshold);
  assert.equal(global.totalLessons, lessons.length);
  assert.equal(global.completedLessons, 2);
  assert.equal(global.masteredLessons, 1);
  assert.equal(global.inProgressLessons, 1);
  assert.equal(global.percentCompleted, Math.round((2 / lessons.length) * 100));

  const modules = progress.getModuleSummaries(threshold);
  assert.equal(modules.length, contentModules.length);
  const byKey = new Map(modules.map((m) => [m.module.contentKey, m]));

  const mod001 = byKey.get('MOD-001')!;
  assert.equal(mod001.totalLessons, 22);
  assert.equal(mod001.completedLessons, 1);
  assert.equal(mod001.masteredLessons, 1);
  assert.equal(mod001.inProgressLessons, 1);
  assert.equal(mod001.percentCompleted, Math.round((1 / 22) * 100));

  const mod006 = byKey.get('MOD-006')!;
  assert.equal(mod006.totalLessons, 4);
  assert.equal(mod006.completedLessons, 1);
  assert.equal(mod006.masteredLessons, 0);
  assert.equal(mod006.inProgressLessons, 0);
  assert.equal(mod006.percentCompleted, 25);

  // Modul tanpa progress sama sekali: nol semua (belum dibuka tidak dihitung in_progress).
  const mod002 = byKey.get('MOD-002')!;
  assert.ok(mod002.totalLessons > 0);
  assert.equal(mod002.completedLessons, 0);
  assert.equal(mod002.masteredLessons, 0);
  assert.equal(mod002.inProgressLessons, 0);
  assert.equal(mod002.percentCompleted, 0);

  // Jumlahan per-modul konsisten dengan global.
  assert.equal(
    modules.reduce((sum, m) => sum + m.completedLessons, 0),
    global.completedLessons
  );
  assert.equal(
    modules.reduce((sum, m) => sum + m.masteredLessons, 0),
    global.masteredLessons
  );
  assert.equal(
    modules.reduce((sum, m) => sum + m.inProgressLessons, 0),
    global.inProgressLessons
  );
});

test('[9 Recent activity] terurut terbaru dulu dan terbatas sesuai limit', () => {
  const { progress, attempts } = createServices();

  // Paling lama: lesson in_progress (timestamp = lastOpenedAt).
  progress.openLesson('LES-WS-002', '2026-11-20T01:00:00.000Z');
  // Berikutnya: lesson completed (timestamp = completedAt).
  progress.openLesson('LES-JLP-001', '2026-11-20T01:30:00.000Z');
  progress.markContentCompleted('LES-JLP-001', '2026-11-20T02:00:00.000Z');
  // Berikutnya: attempt submitted (timestamp = submittedAt).
  const prac = attempts.startOrResume('PRAC-LES-WS-002', '2026-11-20T03:00:00.000Z');
  const pracSubmitted = attempts.submitAttempt(prac.attempt.id, '2026-11-20T03:05:00.000Z');
  assert.equal(pracSubmitted.attempt.status, 'submitted');
  // Terbaru: lesson in_progress yang terakhir dibuka.
  progress.openLesson('LES-WS-001', '2026-11-20T04:00:00.000Z');

  const all = progress.getRecentActivity();
  assert.equal(all.length, 4);
  assert.deepEqual(
    all.map((i) => i.timestamp),
    [
      '2026-11-20T04:00:00.000Z',
      '2026-11-20T03:05:00.000Z',
      '2026-11-20T02:00:00.000Z',
      '2026-11-20T01:00:00.000Z',
    ]
  );
  assert.deepEqual(all.map((i) => i.id), [
    'prog:LES-WS-001',
    `att:${prac.attempt.id}`,
    'prog:LES-JLP-001',
    'prog:LES-WS-002',
  ]);
  assert.deepEqual(all.map((i) => i.kind), ['lesson', 'assessment', 'lesson', 'lesson']);
  for (let i = 1; i < all.length; i++) {
    assert.ok(all[i - 1].timestamp >= all[i].timestamp, 'harus menurun (terbaru dulu)');
  }

  const limited = progress.getRecentActivity(2);
  assert.equal(limited.length, 2);
  assert.deepEqual(
    limited.map((i) => i.id),
    all.slice(0, 2).map((i) => i.id)
  );
  assert.equal(progress.getRecentActivity(0).length, 0);
});
