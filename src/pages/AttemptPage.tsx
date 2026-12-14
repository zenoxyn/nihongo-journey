import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Flag,
  LayoutGrid,
  List,
  RotateCcw,
  Send,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { QuestionPresenter } from '@/src/components/QuestionPresenter';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import {
  getNextLessonById,
  loadAssessmentById,
  loadQuestionsForAssessment,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import type { LoadedAttempt } from '@/src/services';
import {
  clearActiveIndex,
  isQuestionCompleteForInstantFeedback,
  isResponseAnswered,
  orderResponsesForExam,
  readActiveIndex,
  readFlaggedQuestions,
  resolveAttemptBackHref,
  saveActiveIndex,
  saveFlaggedQuestions,
  toggleFlaggedQuestion,
} from '@/src/services';

interface AttemptPageProps {
  mode?: 'practice' | 'evaluation' | 'assessment' | 'attempt';
}

export function getStrictAttemptStorageKey(attemptId: string): string {
  return `nihongo:strict-attempt:${attemptId}`;
}

function readStrictAttemptFlag(attemptId: string): boolean {
  if (!attemptId) return false;
  try {
    return window.sessionStorage.getItem(getStrictAttemptStorageKey(attemptId)) === '1';
  } catch {
    return false;
  }
}

function writeStrictAttemptFlag(attemptId: string): void {
  if (!attemptId) return;
  try {
    window.sessionStorage.setItem(getStrictAttemptStorageKey(attemptId), '1');
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

function remainingForDeadline(deadline: number | undefined): number | null {
  if (deadline === undefined) return null;
  return Math.max(0, Math.floor((deadline - Date.now()) / 1000));
}

export default function AttemptPage({ mode = 'attempt' }: AttemptPageProps) {
  const { lessonId, assessmentId: paramAssessmentId, attemptId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { services, settings, storage, bumpRevision, showToast } = useApp();

  const resolvedAssessmentId = useMemo(() => {
    if (mode === 'practice' && lessonId) return `PRAC-${lessonId}`;
    if (mode === 'evaluation' && lessonId) return `EVAL-${lessonId}`;
    return paramAssessmentId ?? '';
  }, [mode, lessonId, paramAssessmentId]);

  const [loaded, setLoaded] = useState<LoadedAttempt | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [sectionRemainingSeconds, setSectionRemainingSeconds] = useState<number | null>(null);
  const [searchParams] = useSearchParams();
  const strictParam = searchParams.get('strict') === '1';
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [reviewShowAll, setReviewShowAll] = useState(false);

  // Absolute per-section deadlines (startedAt + cumulative suggestedMinutes),
  // shared by the strict effect, the render-derived chip, the answer lock,
  // and the palette. Derived from the persisted startedAt, so resume-safe.
  const sectionDeadlines = useMemo<readonly number[]>(() => {
    if (!loaded || loaded.assessment.assessmentType !== 'simulation') return [];
    if (loaded.assessment.sections.length === 0) return [];
    const startMs = new Date(loaded.attempt.startedAt).getTime();
    if (!Number.isFinite(startMs)) return [];
    const sections = [...loaded.assessment.sections].sort((a, b) => a.position - b.position);
    let accSec = 0;
    return sections.map((sec) => {
      accSec += Math.max(1, sec.suggestedMinutes ?? 10) * 60;
      return startMs + accSec * 1000;
    });
  }, [loaded]);

  // Load or start attempt. Questions/passages are lazy-loaded per module and
  // must be registered before AttemptService resolves them synchronously
  // (startOrResume for a new attempt; getAttemptById per task contract).
  useEffect(() => {
    let cancelled = false;

    const applyLoaded = (res: LoadedAttempt) => {
      if (cancelled) return;
      if (strictParam) writeStrictAttemptFlag(res.attempt.id);
      setLoaded(res);
      if (res.attempt.status === 'in_progress') {
        // Resume on the question the user left open, clamped to the count.
        setActiveIndex(readActiveIndex(res.attempt.id, undefined, res.responses.length));
      } else {
        clearActiveIndex(res.attempt.id);
        setActiveIndex(0);
      }
      setFlaggedIds(readFlaggedQuestions(res.attempt.id));
      setReviewShowAll(false);
    };

    const loadQuestions = async (assessment: Parameters<typeof loadQuestionsForAssessment>[0]) => {
      try {
        await loadQuestionsForAssessment(assessment);
      } catch {
        throw new Error(
          'Gagal memuat soal asesmen. Periksa koneksi Anda, lalu muat ulang halaman.'
        );
      }
    };

    const load = async () => {
      const now = new Date().toISOString();
      try {
        if (attemptId) {
          // Peek at the stored attempt only to learn its assessment, so its
          // questions can be loaded before getAttemptById below.
          const record = storage.getAttempts().find((a) => a.id === attemptId);
          const peekedAssessment = record
            ? await loadAssessmentById(record.assessmentId)
            : undefined;
          if (!record || !peekedAssessment) {
            if (!cancelled) setErrorMsg('Riwayat attempt tidak ditemukan.');
            return;
          }
          await loadQuestions(peekedAssessment);
          if (cancelled) return;
          const res = services.attempts.getAttemptById(attemptId, now);
          if (!res) {
            setErrorMsg('Riwayat attempt tidak ditemukan.');
          } else {
            applyLoaded(res);
          }
        } else if (resolvedAssessmentId) {
          const assessment = await loadAssessmentById(resolvedAssessmentId);
          if (!assessment) {
            throw new Error(`Asesmen ${resolvedAssessmentId} tidak ditemukan`);
          }
          await loadQuestions(assessment);
          if (cancelled) return;
          const res = services.attempts.startOrResume(resolvedAssessmentId, now);
          applyLoaded(res);
        } else {
          setErrorMsg('Parameter asesmen tidak valid.');
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat asesmen.');
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [attemptId, resolvedAssessmentId, services, storage, strictParam]);

  // Simulation countdown timer (lazy expiry enforcement)
  useEffect(() => {
    if (!loaded || loaded.attempt.status !== 'in_progress' || !loaded.attempt.expiresAt) {
      setRemainingSeconds(null);
      return;
    }
    const tick = () => {
      const nowMs = Date.now();
      const expMs = new Date(loaded.attempt.expiresAt!).getTime();
      const diff = Math.max(0, Math.floor((expMs - nowMs) / 1000));
      setRemainingSeconds(diff);
      if (diff <= 0) {
        const finalized = services.attempts.getAttemptById(
          loaded.attempt.id,
          new Date().toISOString()
        );
        if (finalized) {
          clearActiveIndex(finalized.attempt.id);
          setLoaded(finalized);
          bumpRevision();
          showToast('Waktu simulasi habis. Jawaban Anda telah dinilai otomatis.', 'info');
        }
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [loaded, services, bumpRevision, showToast]);

  const orderedQuestions = useMemo(() => {
    if (!loaded) return [];
    return orderResponsesForExam(loaded.responses, loaded.assessment.sections);
  }, [loaded]);

  // Clamp activeIndex safely
  const safeIndex =
    orderedQuestions.length > 0 ? Math.min(activeIndex, orderedQuestions.length - 1) : 0;

  // Strict per-section timer (opt-in via ?strict=1 from the simulator detail
  // page, persisted per attempt in sessionStorage so resume via
  // /attempts/:id restores it): each section has an absolute deadline
  // (startedAt + cumulative suggestedMinutes, see sectionDeadlines above).
  // Passing the current section's deadline jumps to the next section; the
  // last section's deadline coincides with the overall attempt expiry above.
  // Resume-safe because deadlines derive from the persisted startedAt, not
  // from mount time. Note: no synchronous tick() here — the chip derives its
  // value in render (below) to stay lint-clean.
  const strictTimer =
    (strictParam || (loaded ? readStrictAttemptFlag(loaded.attempt.id) : false)) &&
    loaded?.assessment.assessmentType === 'simulation';
  useEffect(() => {
    if (!strictTimer || !loaded || loaded.attempt.status !== 'in_progress') {
      return;
    }
    const sections = [...loaded.assessment.sections].sort((a, b) => a.position - b.position);
    if (sections.length === 0 || sectionDeadlines.length === 0) return;

    const tick = () => {
      const entry = orderedQuestions[safeIndex];
      const pos = entry?.section?.position;
      if (!pos) return;
      const deadline = sectionDeadlines[pos - 1];
      if (deadline === undefined) return;
      const remaining = Math.max(0, Math.floor((deadline - Date.now()) / 1000));
      setSectionRemainingSeconds(remaining);
      if (remaining <= 0 && pos < sections.length) {
        const nextIdx = orderedQuestions.findIndex((e) => e.section?.position === pos + 1);
        if (nextIdx >= 0) {
          setActiveIndex(nextIdx);
          showToast(`Waktu Bagian ${pos} habis — lanjut ke bagian berikutnya.`, 'info');
        }
      }
    };
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [strictTimer, loaded, orderedQuestions, safeIndex, showToast, sectionDeadlines]);

  // Persist the active question per in-progress attempt so a reload/resume
  // re-opens on the same question. Final attempts clear the key instead
  // (see submit/expiry/abandon handlers and applyLoaded above).
  useEffect(() => {
    if (!loaded || loaded.attempt.status !== 'in_progress') return;
    saveActiveIndex(loaded.attempt.id, safeIndex);
  }, [loaded, safeIndex]);

  // Keyboard Left/Right navigation outside text inputs
  useEffect(() => {
    if (!loaded || orderedQuestions.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((i) => Math.min(orderedQuestions.length - 1, i + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [loaded, orderedQuestions.length]);

  if (errorMsg) {
    return (
      <div className="theme-card p-6 space-y-3">
        <h1 className="text-xl font-semibold text-[var(--color-text)] theme-display">
          Tidak Dapat Membuka Asesmen
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">{errorMsg}</p>
        <Link to="/" className="text-sm text-[var(--color-primary)] hover:underline inline-block">
          ← Kembali ke Beranda
        </Link>
      </div>
    );
  }

  if (!loaded) {
    return (
      <div className="theme-card p-8 text-center text-sm text-[var(--color-muted)]">
        Memuat soal...
      </div>
    );
  }

  const { attempt, assessment, responses } = loaded;
  const isFinal = attempt.status === 'submitted' || attempt.status === 'expired';
  const isPractice = assessment.assessmentType === 'lesson_practice';

  const scorableResponses = responses.filter(
    (r) => r.questionSnapshot.questionType !== 'flashcard'
  );
  const answeredCount = scorableResponses.filter((r) =>
    isResponseAnswered(r.questionSnapshot.questionType, r.response)
  ).length;

  const activeEntry = orderedQuestions[safeIndex];
  const flaggedSet = new Set(flaggedIds);
  const currentIsFlagged = activeEntry ? flaggedSet.has(activeEntry.item.questionId) : false;

  // Render-derived section remaining (strict, loaded): computed from the
  // same absolute deadlines so the chip is never stale/1s-delayed; the tick
  // state remains only as a fallback.
  const derivedSectionRemainingSeconds: number | null =
    strictTimer && activeEntry?.section
      ? remainingForDeadline(sectionDeadlines[activeEntry.section.position - 1])
      : null;
  const displayedSectionRemainingSeconds =
    derivedSectionRemainingSeconds ?? sectionRemainingSeconds;

  const isSectionLocked = (position: number | undefined): boolean => {
    if (!strictTimer || isFinal || position === undefined) return false;
    const deadline = sectionDeadlines[position - 1];
    return deadline !== undefined && Date.now() >= deadline;
  };

  const nextLesson = assessment.lessonId ? getNextLessonById(assessment.lessonId) : null;
  const lessonProgress = assessment.lessonId
    ? services.progress.getLessonProgress(assessment.lessonId)
    : undefined;

  const handleToggleFlag = (questionId: string) => {
    const next = saveFlaggedQuestions(attempt.id, toggleFlaggedQuestion(flaggedIds, questionId));
    setFlaggedIds(next);
  };

  const handleAnswer = (questionId: string, value: unknown) => {
    if (strictTimer && !isFinal) {
      const entry = orderedQuestions.find((e) => e.item.questionId === questionId);
      if (isSectionLocked(entry?.section?.position)) {
        showToast('Bagian ini sudah terkunci.', 'info');
        return;
      }
    }
    let res: ReturnType<typeof services.attempts.saveResponse>;
    try {
      res = services.attempts.saveResponse(
        attempt.id,
        questionId,
        value,
        null,
        new Date().toISOString(),
      );
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    setLoaded(res.loaded);
    if (res.expired) {
      clearActiveIndex(attempt.id);
      bumpRevision();
      showToast('Waktu simulasi telah berakhir.', 'info');
    }
  };

  const handleSubmit = () => {
    let finalized: ReturnType<typeof services.attempts.submitAttempt>;
    try {
      finalized = services.attempts.submitAttempt(attempt.id, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    clearActiveIndex(finalized.attempt.id);
    setLoaded(finalized);
    bumpRevision();
    showToast(
      `Selesai! Skor Anda: ${Math.round(finalized.attempt.scorePercent ?? 0)}% (${finalized.attempt.correctCount ?? 0}/${finalized.attempt.scorableCount})`,
      'success'
    );
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRetryNewAttempt = async () => {
    // Questions for this assessment are normally already loaded, but retry
    // is itself reachable after a final state, so reload defensively
    // (idempotent) before startOrResume resolves them synchronously.
    try {
      await loadQuestionsForAssessment(assessment);
    } catch {
      showToast('Gagal memuat soal asesmen. Coba lagi.', 'error');
      return;
    }
    let next: ReturnType<typeof services.attempts.startOrResume>;
    try {
      next = services.attempts.startOrResume(assessment.contentKey, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    if (strictTimer || readStrictAttemptFlag(attempt.id)) {
      writeStrictAttemptFlag(next.attempt.id);
    }
    setLoaded(next);
    setActiveIndex(
      next.attempt.status === 'in_progress'
        ? readActiveIndex(next.attempt.id, undefined, next.responses.length)
        : 0
    );
    setFlaggedIds(readFlaggedQuestions(next.attempt.id));
    setReviewShowAll(false);
    navigate(`/attempts/${next.attempt.id}`, { state: location.state });
  };

  const originFrom = (location.state as { from?: string } | null)?.from;
  const backHref = resolveAttemptBackHref({
    from: originFrom,
    assessment,
  });

  const handleAbandonAndBack = () => {
    try {
      services.attempts.abandonAttempt(attempt.id);
      clearActiveIndex(attempt.id);
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    navigate(backHref);
  };

  const formatTimer = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-3 sm:space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Link
          to={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali
        </Link>

        <div className="flex items-center gap-2">
          {strictTimer && !isFinal && displayedSectionRemainingSeconds !== null && (
            <div
              data-testid="strict-section-timer"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs sm:text-sm font-semibold tabular-nums ${
                displayedSectionRemainingSeconds < 60
                  ? 'theme-banner-danger'
                  : 'theme-card text-[var(--color-primary)]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Sisa bagian: {formatTimer(displayedSectionRemainingSeconds)}</span>
            </div>
          )}
          {!isFinal && remainingSeconds !== null && (
            <div
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs sm:text-sm font-semibold tabular-nums ${
                remainingSeconds < 180
                  ? 'theme-banner-danger'
                  : 'theme-card text-[var(--color-primary)]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              <span>Sisa waktu: {formatTimer(remainingSeconds)}</span>
            </div>
          )}
        </div>
      </div>

      {/* Assessment Header */}
      <header className="theme-card p-3 sm:p-4 space-y-1.5 sm:space-y-2">
        <div className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider text-[var(--color-primary)]">
          {assessment.contentKey} · {formatAssessmentType(assessment.assessmentType)}
        </div>
        <h1
          title={assessment.title}
          className="text-base sm:text-lg font-bold text-[var(--color-text)] theme-display leading-tight line-clamp-1"
        >
          {assessment.title}
        </h1>
        {assessment.instructions && (
          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] line-clamp-2">
            {assessment.instructions}
          </p>
        )}
        {assessment.disclaimer && (
          <p className="text-[11px] text-[var(--color-text-secondary)] line-clamp-2">
            {assessment.disclaimer}
          </p>
        )}

        {!isFinal && (
          <div className="pt-1.5 border-t theme-divider flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-[var(--color-text-secondary)] tabular-nums">
            <span aria-live="polite" aria-atomic="true">
              Terjawab: {answeredCount}/{scorableResponses.length} · Ditandai: {flaggedIds.length}
            </span>
            {!confirmAbandon ? (
              <button
                type="button"
                onClick={() => setConfirmAbandon(true)}
                className="text-[var(--color-muted)] hover:text-[var(--color-danger)]"
              >
                Batalkan sesi
              </button>
            ) : (
              <span className="flex items-center gap-2">
                <span>Yakin batalkan?</span>
                <button
                  type="button"
                  onClick={handleAbandonAndBack}
                  className="font-semibold text-[var(--color-danger)] hover:underline"
                >
                  Ya, batalkan
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmAbandon(false)}
                  className="text-[var(--color-text-secondary)] hover:underline"
                >
                  Lanjut
                </button>
              </span>
            )}
          </div>
        )}
      </header>

      {/* Score Summary Card (When Submitted / Expired) */}
      {isFinal && (
        <section className="theme-card p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0 sm:flex-1">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--color-success)]">
                {attempt.status === 'expired' ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-[var(--color-warning)]" />
                    <span className="text-[var(--color-warning)]">
                      Selesai Otomatis (Waktu Habis)
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Hasil Penilaian</span>
                  </>
                )}
              </div>
              <div className="text-2xl sm:text-3xl font-bold text-[var(--color-text)] tabular-nums">
                {Math.round(attempt.scorePercent ?? 0)}%
                <span className="text-sm sm:text-base font-normal text-[var(--color-text-secondary)] ml-2">
                  ({attempt.correctCount ?? 0} benar dari {attempt.scorableCount} soal dinilai)
                </span>
              </div>
              {assessment.assessmentType === 'lesson_evaluation' && (
                <p className="text-xs text-[var(--color-text-secondary)]">
                  {(attempt.scorePercent ?? 0) >= settings.masteryThresholdPercent
                    ? `Memenuhi ambang penguasaan (${settings.masteryThresholdPercent}%).`
                    : `Belum mencapai ambang penguasaan (${settings.masteryThresholdPercent}%). Anda dapat mengulang kapan saja.`}
                  {!lessonProgress?.completedAt &&
                    ' Tandai materi selesai di halaman lesson untuk melengkapi status lesson.'}
                </p>
              )}
              {assessment.scoringNote && (
                <p className="text-xs text-[var(--color-muted)]">{assessment.scoringNote}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2.5 w-full sm:w-auto lg:flex-nowrap lg:shrink-0">
              <button
                type="button"
                onClick={() => {
                  void handleRetryNewAttempt();
                }}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 theme-btn-secondary text-sm font-medium whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Ulangi Asesmen
              </button>
              <Link
                to={backHref}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-sm font-medium whitespace-nowrap ${
                  nextLesson && assessment.assessmentType === 'lesson_evaluation'
                    ? 'theme-btn-secondary'
                    : 'theme-btn-primary'
                }`}
              >
                {backHref.startsWith('/lessons/')
                  ? 'Kembali ke Lesson'
                  : backHref.startsWith('/practice')
                    ? 'Kembali ke Latihan'
                    : 'Selesai'}
              </Link>
              {nextLesson && assessment.assessmentType === 'lesson_evaluation' && (
                <Link
                  to={`/lessons/${nextLesson.contentKey}`}
                  data-testid="attempt-next-lesson-btn"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 theme-btn-primary text-sm font-medium whitespace-nowrap"
                >
                  <span>Lesson Berikutnya</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              )}
            </div>
          </div>

          {/* Simulation Section Breakdown */}
          {attempt.sectionScores && assessment.sections.length > 0 && (() => {
            // Per-section pass threshold mirrors JLPT (38/60 ≈ 63%).
            const SECTION_PASS_PERCENT = 63;
            const sectionScore = (contentKey: string) =>
              attempt.sectionScores?.[contentKey] ?? 0;
            const orderedSections = [...assessment.sections].sort(
              (a, b) => a.position - b.position,
            );
            const weakestSection = orderedSections.reduce(
              (weakest, sec) =>
                sectionScore(sec.contentKey) < sectionScore(weakest.contentKey) ? sec : weakest,
              orderedSections[0],
            );
            const weakestScore = sectionScore(weakestSection.contentKey);
            const weakestPercent = Math.round(weakestScore);
            const moduleForSection = (title: string) => {
              if (title.includes('文字') || title.includes('語彙'))
                return { id: 'MOD-002', label: 'Kosakata' };
              if (title.includes('文法')) return { id: 'MOD-003', label: 'Tata Bahasa' };
              return { id: 'MOD-005', label: 'Reading & Listening' };
            };
            const weakestModule = moduleForSection(weakestSection.title);
            return (
              <div className="pt-4 border-t theme-divider space-y-2.5">
                <h2 className="text-sm font-semibold text-[var(--color-text)]">Skor Per Bagian</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {assessment.sections.map((sec) => {
                    const passed =
                      sectionScore(sec.contentKey) >= SECTION_PASS_PERCENT;
                    return (
                      <div key={sec.contentKey} className="p-3 theme-card-subtle">
                        <div className="text-xs text-[var(--color-text-secondary)] line-clamp-1">
                          {sec.title}
                        </div>
                        <div className="text-lg font-bold text-[var(--color-primary)] tabular-nums mt-0.5">
                          {Math.round(sectionScore(sec.contentKey))}%
                        </div>
                        <span
                          data-testid={`section-status-${sec.contentKey}`}
                          className={`inline-block mt-1.5 px-2 py-0.5 rounded-full border text-[11px] font-medium ${
                            passed ? 'theme-banner-success' : 'theme-banner-danger'
                          }`}
                        >
                          {passed ? 'Lulus bagian ini' : 'Belum lulus bagian ini'}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {weakestScore < SECTION_PASS_PERCENT && (
                  <p
                    data-testid="section-recommendation"
                    className="p-3 theme-card-subtle text-xs sm:text-sm text-[var(--color-text-secondary)]"
                  >
                    Rekomendasi: Bagian terlemah Anda adalah{' '}
                    <span className="font-semibold text-[var(--color-text)]">
                      {weakestSection.title}
                    </span>{' '}
                    ({weakestPercent}%). Pelajari kembali materi di modul{' '}
                    <span className="font-semibold text-[var(--color-text)]">
                      {weakestModule.label} ({weakestModule.id})
                    </span>{' '}
                    untuk memperkuat bagian ini.{' '}
                    <Link
                      to={`/modules/${weakestModule.id}`}
                      className="font-medium text-[var(--color-primary)] hover:underline whitespace-nowrap"
                    >
                      Buka modul {weakestModule.label}
                    </Link>
                  </p>
                )}
              </div>
            );
          })()}

          {/* Review mode toggle */}
          <div className="pt-3 border-t theme-divider flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs text-[var(--color-muted)]">Tampilan pembahasan:</span>
            <button
              type="button"
              onClick={() => setReviewShowAll((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 theme-btn-secondary text-xs font-medium"
            >
              {reviewShowAll ? (
                <>
                  <LayoutGrid className="w-3.5 h-3.5" />
                  <span>Satu per Satu</span>
                </>
              ) : (
                <>
                  <List className="w-3.5 h-3.5" />
                  <span>Lihat Semua ({orderedQuestions.length})</span>
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Results "View All" mode */}
      {isFinal && reviewShowAll ? (
        <div className="space-y-4">
          {orderedQuestions.map((entry) => (
            <div key={entry.item.id} className="space-y-2">
              {entry.section && (
                <div className="text-xs font-semibold text-[var(--color-primary)] px-1">
                  Bagian {entry.section.position}: {entry.section.title}
                </div>
              )}
              <QuestionPresenter
                item={entry.item}
                revealFeedback={true}
                disabled={true}
                onAnswer={() => {}}
              />
            </div>
          ))}
        </div>
      ) : activeEntry ? (
        /* One-by-One Exam Layout with Question Navigator Palette */
        <div className="grid lg:grid-cols-[1fr_280px] gap-6 items-start">
          {/* Active Question Column */}
          <div className="space-y-4 min-w-0">
            {activeEntry.section && (
              <div className="theme-card-subtle px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--color-primary)]">
                  Bagian {activeEntry.section.position}: {activeEntry.section.title}
                </span>
                <span className="text-[var(--color-muted)] tabular-nums">
                  Soal {activeEntry.displayNumber} dari {orderedQuestions.length}
                </span>
              </div>
            )}

            <QuestionPresenter
              key={activeEntry.item.id}
              item={activeEntry.item}
              revealFeedback={
                isFinal ||
                (isPractice &&
                  isQuestionCompleteForInstantFeedback(
                    activeEntry.item.questionSnapshot,
                    activeEntry.item.response
                  ))
              }
              disabled={isFinal}
              onAnswer={(val) => handleAnswer(activeEntry.item.questionId, val)}
            />

            {/* Per-Question Navigation & Flag Bar */}
            <div className="theme-card p-3 sm:p-4 grid grid-cols-2 sm:flex sm:items-center sm:justify-between gap-2.5 sticky bottom-16 lg:bottom-4 z-30 shadow-sm">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                data-testid="prev-question-btn"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 theme-btn-secondary text-xs sm:text-sm font-medium disabled:opacity-40 whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>

              {safeIndex < orderedQuestions.length - 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setActiveIndex((i) => Math.min(orderedQuestions.length - 1, i + 1))
                  }
                  data-testid="next-question-btn"
                  className="sm:order-3 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 theme-btn-primary text-xs sm:text-sm font-medium whitespace-nowrap"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : !isFinal ? (
                <button
                  type="button"
                  onClick={handleSubmit}
                  data-testid="submit-attempt-inline-btn"
                  className="sm:order-3 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 theme-btn-primary text-xs sm:text-sm font-medium whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Kirim Jawaban</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="sm:order-3 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 theme-btn-secondary text-xs sm:text-sm font-medium opacity-40 whitespace-nowrap"
                >
                  <span>Akhir Soal</span>
                </button>
              )}

              {!isFinal && (
                <button
                  type="button"
                  aria-pressed={currentIsFlagged}
                  onClick={() => handleToggleFlag(activeEntry.item.questionId)}
                  data-testid="flag-question-btn"
                  className={`col-span-2 sm:col-span-1 sm:order-2 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-2 rounded-lg border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                    currentIsFlagged
                      ? 'theme-banner-warning font-semibold'
                      : 'theme-btn-secondary'
                  }`}
                >
                  <Flag
                    className={`w-3.5 h-3.5 ${currentIsFlagged ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{currentIsFlagged ? 'Ditandai' : 'Tandai Soal'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Question Navigator / Palette Panel */}
          <aside
            aria-label="Navigasi nomor soal"
            className="theme-card p-4 sm:p-5 space-y-4 lg:sticky lg:top-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[var(--color-text)] theme-display">
                Daftar Soal
              </h2>
              <span className="text-xs font-medium text-[var(--color-primary)] tabular-nums">
                {safeIndex + 1} / {orderedQuestions.length}
              </span>
            </div>

            {/* Numbered Question Grid */}
            <div className="grid grid-cols-5 sm:grid-cols-8 lg:grid-cols-5 gap-1.5">
              {orderedQuestions.map((entry, idx) => {
                const isActive = idx === safeIndex;
                const isAnswered = isResponseAnswered(
                  entry.item.questionSnapshot.questionType,
                  entry.item.response
                );
                const isFlagged = flaggedSet.has(entry.item.questionId);
                const isScorable = entry.item.questionSnapshot.questionType !== 'flashcard';
                const isSectionLockedTile = isSectionLocked(entry.section?.position);

                let tileStyle =
                  'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-primary)]';

                if (isFinal && isScorable) {
                  tileStyle = entry.item.isCorrect
                    ? 'theme-banner-success font-semibold'
                    : 'theme-banner-danger font-semibold';
                } else if (isAnswered) {
                  tileStyle =
                    'bg-[var(--color-primary-soft)] border-[var(--color-primary)]/60 text-[var(--color-primary)] font-semibold';
                }

                return (
                  <button
                    key={entry.item.id}
                    type="button"
                    disabled={isSectionLockedTile}
                    aria-disabled={isSectionLockedTile || undefined}
                    onClick={() => setActiveIndex(idx)}
                    data-testid={`nav-question-${entry.displayNumber}`}
                    aria-label={`Soal ${entry.displayNumber}${isFlagged ? ' (ditandai)' : ''}${
                      isAnswered ? ' (terjawab)' : ''
                    }${isSectionLockedTile ? ' (terkunci)' : ''}`}
                    aria-current={isActive ? 'step' : undefined}
                    className={`relative h-10 sm:h-9 rounded-lg border text-xs tabular-nums transition-colors flex items-center justify-center ${tileStyle} ${
                      isActive ? 'ring-2 ring-[var(--color-primary)] ring-offset-1 ring-offset-[var(--color-surface)] font-bold' : ''
                    } ${isSectionLockedTile ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    {entry.displayNumber}
                    {isFlagged && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-[var(--color-warning)] border border-[var(--color-surface)]"
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="pt-3 border-t theme-divider flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] text-[var(--color-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[var(--color-primary-soft)] border border-[var(--color-primary)]/60" />
                Terjawab ({answeredCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[var(--color-warning)]" />
                Ditandai ({flaggedIds.length})
              </span>
            </div>

            {/* Submit Button */}
            {!isFinal && (
              <button
                type="button"
                onClick={handleSubmit}
                data-testid="submit-attempt-btn"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 theme-btn-primary text-sm font-medium"
              >
                <Send className="w-4 h-4" />
                <span>Kirim &amp; Nilai Jawaban</span>
              </button>
            )}
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function formatAssessmentType(t: string): string {
  const map: Record<string, string> = {
    lesson_practice: 'Latihan Lesson',
    lesson_evaluation: 'Evaluasi Lesson',
    module_exam: 'Evaluasi Modul',
    practice_set: 'Set Latihan',
    simulation: 'Simulasi N5',
  };
  return map[t] ?? t;
}
