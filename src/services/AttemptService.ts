import { XP_CONFIG } from '@/src/config/gamification';
import {
  getAssessmentById,
  getLessonById,
  getQuestionById,
} from '@/src/content/contentRegistry';
import type { LocalStorageAdapter } from '@/src/persistence';
import type { Assessment, Question } from '@/src/types/content';
import type { AttemptResponse, QuizAttempt, XpEvent } from '@/src/types/user';
import { AchievementService } from './AchievementService';
import {
  computeAttemptSummary,
  createQuestionSnapshot,
  gradeQuestionResponse,
  isQuestionCompleteForInstantFeedback,
  shuffleArray,
} from './GradingService';
import { generateId } from './ids';
import { applyEvaluationSubmitted, isLessonMastered } from './MasteryEvaluator';
import { addMinutesUtc, getLocalDateString } from './timezone';
import { XpService } from './XpService';

const CHOICE_TYPES = new Set([
  'multiple_choice',
  'character_recognition',
  'vocabulary_recall',
  'reading',
  'fill_in_blank',
  'reading_comprehension',
  'listening_comprehension',
]);

export interface LoadedAttempt {
  attempt: QuizAttempt;
  assessment: Assessment;
  responses: AttemptResponse[];
}

export class AttemptService {
  private readonly xpService: XpService;
  private readonly achievementService: AchievementService;

  constructor(private readonly storage: LocalStorageAdapter) {
    this.xpService = new XpService(storage);
    this.achievementService = new AchievementService(storage);
  }

  private buildPresentedOptions(q: Question, rng: () => number): string[] | null {
    if (CHOICE_TYPES.has(q.questionType) && Array.isArray(q.options)) {
      return shuffleArray(q.options.map(String), rng);
    }
    if (q.questionType === 'sentence_arrangement' && Array.isArray(q.options)) {
      return shuffleArray(q.options.map(String), rng);
    }
    if (
      q.questionType === 'matching' &&
      q.options &&
      typeof q.options === 'object' &&
      'right' in q.options &&
      Array.isArray((q.options as { right: unknown[] }).right)
    ) {
      return shuffleArray((q.options as { right: unknown[] }).right.map(String), rng);
    }
    return null;
  }

  getAttemptById(attemptId: string, nowUtc: string): LoadedAttempt | null {
    const attempts = this.storage.getAttempts();
    const attempt = attempts.find((a) => a.id === attemptId);
    if (!attempt) return null;
    const assessment = getAssessmentById(attempt.assessmentId);
    if (!assessment) return null;

    if (
      attempt.status === 'in_progress' &&
      attempt.expiresAt !== null &&
      nowUtc >= attempt.expiresAt
    ) {
      return this.finalizeAttempt(attempt.id, 'expired', attempt.expiresAt);
    }

    if (attempt.status === 'submitted' || attempt.status === 'expired') {
      this.reconcileSimulationAttemptXp(attempt, assessment, nowUtc);
    }

    const responses = this.storage
      .getResponses()
      .filter((r) => r.attemptId === attempt.id)
      .sort((a, b) => a.position - b.position);

    return { attempt, assessment, responses };
  }

  getAttemptsForAssessment(assessmentId: string): QuizAttempt[] {
    return this.storage
      .getAttempts()
      .filter((a) => a.assessmentId === assessmentId)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  }

  startOrResume(
    assessmentId: string,
    nowUtc: string,
    rng: () => number = Math.random
  ): LoadedAttempt {
    const assessment = getAssessmentById(assessmentId);
    if (!assessment) {
      throw new Error(`Asesmen ${assessmentId} tidak ditemukan`);
    }

    const attempts = this.storage.getAttempts();
    const existing = attempts.find(
      (a) => a.assessmentId === assessmentId && a.status === 'in_progress'
    );

    if (existing) {
      if (existing.expiresAt !== null && nowUtc >= existing.expiresAt) {
        const finalized = this.finalizeAttempt(existing.id, 'expired', existing.expiresAt);
        this.reconcileSimulationAttemptXp(finalized.attempt, finalized.assessment, nowUtc);
      } else {
        const responses = this.storage
          .getResponses()
          .filter((r) => r.attemptId === existing.id)
          .sort((a, b) => a.position - b.position);
        return { attempt: existing, assessment, responses };
      }
    }

    const resolvedQuestions = assessment.questionIds
      .map((id) => getQuestionById(id))
      .filter((q): q is Question => Boolean(q));
    if (resolvedQuestions.length !== assessment.questionIds.length) {
      // Questions are lazy-loaded per module; creating an attempt with a
      // silently truncated question set would corrupt scoring.
      throw new Error(
        `Soal asesmen ${assessmentId} belum dimuat (${resolvedQuestions.length} dari ${assessment.questionIds.length}). Muat questions modulnya terlebih dahulu.`,
      );
    }

    const scorableCount = resolvedQuestions.filter((q) => q.isScorable).length;
    const expiresAt =
      assessment.assessmentType === 'simulation'
        ? addMinutesUtc(nowUtc, assessment.suggestedMinutes ?? 50)
        : null;

    const attempt: QuizAttempt = {
      id: generateId('att'),
      assessmentId,
      status: 'in_progress',
      startedAt: nowUtc,
      expiresAt,
      submittedAt: null,
      scorableCount,
      correctCount: null,
      scorePercent: null,
      sectionScores: null,
    };

    const newResponses: AttemptResponse[] = resolvedQuestions.map((q, index) => ({
      id: generateId('resp'),
      attemptId: attempt.id,
      questionId: q.contentKey,
      position: index + 1,
      presentedOptions: this.buildPresentedOptions(q, rng),
      response: null,
      isCorrect: null,
      answeredAt: null,
      timeSpentMs: null,
      questionSnapshot: createQuestionSnapshot(q),
    }));

    this.storage.saveAttempts([...this.storage.getAttempts(), attempt]);
    this.storage.saveResponses([...this.storage.getResponses(), ...newResponses]);

    return { attempt, assessment, responses: newResponses };
  }

  saveResponse(
    attemptId: string,
    questionId: string,
    userResponse: unknown,
    timeSpentMs: number | null,
    nowUtc: string
  ): {
    loaded: LoadedAttempt;
    savedResponse: AttemptResponse;
    expired: boolean;
  } {
    const loaded = this.getAttemptById(attemptId, nowUtc);
    if (!loaded) {
      throw new Error(`Attempt ${attemptId} tidak ditemukan`);
    }
    if (loaded.attempt.status !== 'in_progress') {
      const existingResp = loaded.responses.find((r) => r.questionId === questionId);
      if (!existingResp) throw new Error(`Soal ${questionId} tidak ditemukan`);
      return {
        loaded,
        savedResponse: existingResp,
        expired: loaded.attempt.status === 'expired',
      };
    }

    const isInstantFeedback = loaded.assessment.assessmentType === 'lesson_practice';
    const allResponses = this.storage.getResponses();
    let updatedResp: AttemptResponse | null = null;

    const nextAll = allResponses.map((r) => {
      if (r.attemptId === attemptId && r.questionId === questionId) {
        const isCorrect =
          isInstantFeedback && isQuestionCompleteForInstantFeedback(r.questionSnapshot, userResponse)
            ? gradeQuestionResponse(r.questionSnapshot, userResponse)
            : null;
        updatedResp = {
          ...r,
          response: userResponse,
          isCorrect,
          answeredAt: nowUtc,
          timeSpentMs: timeSpentMs ?? r.timeSpentMs,
        };
        return updatedResp;
      }
      return r;
    });

    if (!updatedResp) {
      throw new Error(`Soal ${questionId} tidak ada di attempt ${attemptId}`);
    }

    this.storage.saveResponses(nextAll);
    const reloaded = this.getAttemptById(attemptId, nowUtc)!;
    return { loaded: reloaded, savedResponse: updatedResp, expired: false };
  }

  submitAttempt(attemptId: string, nowUtc: string): LoadedAttempt {
    const attempts = this.storage.getAttempts();
    const attempt = attempts.find((a) => a.id === attemptId);
    if (!attempt) {
      throw new Error(`Attempt ${attemptId} tidak ditemukan`);
    }
    if (attempt.status !== 'in_progress') {
      return this.getAttemptById(attemptId, nowUtc)!;
    }
    if (attempt.expiresAt !== null && nowUtc >= attempt.expiresAt) {
      return this.finalizeAttempt(attemptId, 'expired', attempt.expiresAt);
    }
    return this.finalizeAttempt(attemptId, 'submitted', nowUtc);
  }

  abandonAttempt(attemptId: string): void {
    const attempts = this.storage.getAttempts();
    const next = attempts.map((a) =>
      a.id === attemptId && a.status === 'in_progress'
        ? { ...a, status: 'abandoned' as const }
        : a
    );
    this.storage.saveAttempts(next);
  }

  private awardSimulationAttemptXp(
    attemptId: string,
    assessment: Assessment,
    submittedAt: string,
    timezone: string
  ): XpEvent | null {
    return this.xpService.awardIfNew({
      eventType: 'attempt_submitted',
      xp: XP_CONFIG.SIMULATION_SUBMITTED,
      idempotencyKey: `attempt_submitted:${attemptId}`,
      sourceType: 'assessment',
      sourceId: assessment.contentKey,
      occurredAt: submittedAt,
      timezone,
    });
  }

  private reconcileSimulationAttemptXp(
    attempt: QuizAttempt,
    assessment: Assessment,
    fallbackNowUtc: string
  ): void {
    if (assessment.assessmentType !== 'simulation') return;
    if (attempt.status !== 'submitted' && attempt.status !== 'expired') return;
    const idempotencyKey = `attempt_submitted:${attempt.id}`;
    if (this.storage.getXpEvents().some((e) => e.idempotencyKey === idempotencyKey)) return;

    const responses = this.storage.getResponses().filter((r) => r.attemptId === attempt.id);
    let eligible: boolean;
    if (responses.length > 0) {
      const summary = computeAttemptSummary(responses, assessment.sections);
      if (summary.scorableCount > 0) {
        // Same gate as finalizeAttempt (half answered); stored correct fraction
        // is a fallback signal for attempts seeded without consistent responses.
        eligible =
          summary.answeredScorableCount / summary.scorableCount >= 0.5 ||
          (attempt.scorableCount > 0 &&
            attempt.correctCount !== null &&
            attempt.correctCount / attempt.scorableCount >= 0.5);
      } else {
        eligible =
          attempt.scorableCount > 0 &&
          attempt.correctCount !== null &&
          attempt.correctCount / attempt.scorableCount >= 0.5;
      }
    } else {
      // No persisted responses (e.g. directly seeded attempt): fall back to stored counts.
      eligible =
        attempt.scorableCount > 0 &&
        attempt.correctCount !== null &&
        attempt.correctCount / attempt.scorableCount >= 0.5;
    }
    if (!eligible) return;

    const settings = this.storage.getSettings();
    this.awardSimulationAttemptXp(
      attempt.id,
      assessment,
      attempt.submittedAt ?? fallbackNowUtc,
      settings.timezone
    );
  }

  private finalizeAttempt(
    attemptId: string,
    finalStatus: 'submitted' | 'expired',
    submittedAt: string
  ): LoadedAttempt {
    const attempts = this.storage.getAttempts();
    const attemptIdx = attempts.findIndex((a) => a.id === attemptId);
    if (attemptIdx === -1) throw new Error(`Attempt ${attemptId} tidak ditemukan`);
    const attempt = attempts[attemptIdx];
    const assessment = getAssessmentById(attempt.assessmentId);
    if (!assessment) throw new Error(`Asesmen ${attempt.assessmentId} tidak ditemukan`);

    const allResponses = this.storage.getResponses();
    const attemptResponses = allResponses
      .filter((r) => r.attemptId === attemptId)
      .sort((a, b) => a.position - b.position);

    const gradedResponses = attemptResponses.map((r) => ({
      ...r,
      isCorrect: gradeQuestionResponse(r.questionSnapshot, r.response),
    }));

    const summary = computeAttemptSummary(gradedResponses, assessment.sections);
    const updatedAttempt: QuizAttempt = {
      ...attempt,
      status: finalStatus,
      submittedAt,
      scorableCount: summary.scorableCount,
      correctCount: summary.correctCount,
      scorePercent: summary.scorePercent,
      sectionScores: summary.sectionScores,
    };

    const gradedMap = new Map(gradedResponses.map((r) => [r.id, r]));
    this.storage.saveResponses(allResponses.map((r) => gradedMap.get(r.id) ?? r));
    this.storage.saveAttempts(attempts.map((a, i) => (i === attemptIdx ? updatedAttempt : a)));

    const settings = this.storage.getSettings();
    const halfOrMoreAnswered =
      summary.scorableCount > 0 &&
      summary.answeredScorableCount / summary.scorableCount >= 0.5;
    const localDate = getLocalDateString(submittedAt, settings.timezone);

    // Update LessonProgress + Lesson XP if lesson_evaluation
    if (assessment.assessmentType === 'lesson_evaluation' && assessment.lessonId) {
      const lesson = getLessonById(assessment.lessonId);
      if (lesson) {
        const progressList = this.storage.getProgress();
        const pIdx = progressList.findIndex((p) => p.lessonId === lesson.contentKey);
        const prev = pIdx >= 0 ? progressList[pIdx] : undefined;
        const wasCompleted = Boolean(prev?.completedAt);
        const wasMastered = isLessonMastered(prev, settings.masteryThresholdPercent);

        const nextProg = applyEvaluationSubmitted(
          prev,
          lesson,
          attempt.id,
          summary.scorePercent,
          submittedAt
        );
        const nextList =
          pIdx >= 0
            ? progressList.map((p, i) => (i === pIdx ? nextProg : p))
            : [...progressList, nextProg];
        this.storage.saveProgress(nextList);

        if (!wasCompleted && nextProg.completedAt !== null) {
          this.xpService.awardIfNew({
            eventType: 'lesson_completed',
            xp: XP_CONFIG.LESSON_COMPLETED,
            idempotencyKey: `lesson_completed:${lesson.contentKey}`,
            sourceType: 'lesson',
            sourceId: lesson.contentKey,
            occurredAt: submittedAt,
            timezone: settings.timezone,
          });
        }
        if (
          !wasMastered &&
          isLessonMastered(nextProg, settings.masteryThresholdPercent)
        ) {
          this.xpService.awardIfNew({
            eventType: 'lesson_mastered',
            xp: XP_CONFIG.LESSON_MASTERED,
            idempotencyKey: `lesson_mastered:${lesson.contentKey}`,
            sourceType: 'lesson',
            sourceId: lesson.contentKey,
            occurredAt: submittedAt,
            timezone: settings.timezone,
          });
        }
        if (halfOrMoreAnswered) {
          const firstEval = this.xpService.awardIfNew({
            eventType: 'evaluation_first',
            xp: XP_CONFIG.EVALUATION_FIRST,
            idempotencyKey: `evaluation_first:${lesson.contentKey}`,
            sourceType: 'assessment',
            sourceId: assessment.contentKey,
            occurredAt: submittedAt,
            timezone: settings.timezone,
          });
          if (!firstEval) {
            this.xpService.awardIfNew({
              eventType: 'attempt_submitted',
              xp: XP_CONFIG.ASSESSMENT_DAY,
              idempotencyKey: `attempt_day:${assessment.contentKey}:${localDate}`,
              sourceType: 'assessment',
              sourceId: assessment.contentKey,
              occurredAt: submittedAt,
              timezone: settings.timezone,
            });
          }
        }
      }
    } else if (assessment.assessmentType === 'simulation' && halfOrMoreAnswered) {
      this.awardSimulationAttemptXp(attempt.id, assessment, submittedAt, settings.timezone);
    } else if (halfOrMoreAnswered) {
      this.xpService.awardIfNew({
        eventType: 'attempt_submitted',
        xp: XP_CONFIG.ASSESSMENT_DAY,
        idempotencyKey: `attempt_day:${assessment.contentKey}:${localDate}`,
        sourceType: 'assessment',
        sourceId: assessment.contentKey,
        occurredAt: submittedAt,
        timezone: settings.timezone,
      });
    }

    this.achievementService.evaluateAndUnlock(submittedAt);
    return { attempt: updatedAttempt, assessment, responses: gradedResponses };
  }
}
