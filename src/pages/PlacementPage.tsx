import { ArrowRight, Compass, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { QuestionPresenter } from '@/src/components/QuestionPresenter';
import {
  ALL_QUESTION_MODULE_IDS,
  contentModules,
  getLessonById,
  getModuleForLesson,
  getLessonsByModule,
  loadPassages,
  loadQuestionsForModules,
  questions as registryQuestions,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import {
  gradeQuestionResponse,
  isQuestionCompleteForInstantFeedback,
  shuffleArray,
} from '@/src/services/GradingService';
import {
  buildPlacementSession,
  scorePlacement,
  type PlacementSlotQuestion,
} from '@/src/services/PlacementTest';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import type { Question } from '@/src/types/content';
import type { AttemptResponse, QuestionSnapshot } from '@/src/types/user';

interface PlacementItem {
  moduleId: string;
  question: Question;
  snapshot: QuestionSnapshot;
}

function toSnapshot(q: Question): QuestionSnapshot {
  return {
    contentKey: q.contentKey,
    questionType: q.questionType,
    prompt: q.prompt,
    options: q.options,
    context: q.context,
    passageId: q.passageId,
    assessmentSectionId: null,
    romajiIsContent: q.romajiIsContent,
    correctAnswer: q.correctAnswer,
    acceptedAnswers: q.acceptedAnswers,
    acceptedOrders: q.acceptedOrders,
    explanation: q.explanation,
    contentHash: q.contentHash,
  };
}

function PlacementQuestionItem({
  item,
  position,
  onGraded,
}: {
  item: PlacementItem;
  position: number;
  onGraded: (correct: boolean) => void;
}) {
  const [response, setResponse] = useState<unknown>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const gradedRef = useRef(false);

  const presenterItem: AttemptResponse = {
    id: `placement-${item.snapshot.contentKey}`,
    attemptId: 'placement-session',
    questionId: item.snapshot.contentKey,
    position,
    presentedOptions: null,
    response,
    isCorrect,
    answeredAt: null,
    timeSpentMs: null,
    questionSnapshot: item.snapshot,
  };

  const handleAnswer = (value: unknown) => {
    setResponse(value);
    if (!isQuestionCompleteForInstantFeedback(item.snapshot, value)) {
      setIsCorrect(null);
      return;
    }
    const correct = gradeQuestionResponse(item.snapshot, value) === true;
    setIsCorrect(correct);
    if (gradedRef.current) return;
    gradedRef.current = true;
    onGraded(correct);
  };

  return (
    <QuestionPresenter
      item={presenterItem}
      revealFeedback={isCorrect !== null}
      disabled={isCorrect !== null}
      onAnswer={handleAnswer}
    />
  );
}

export default function PlacementPage() {
  const { services, bumpRevision, showToast } = useApp();
  const [loadedTick, setLoadedTick] = useState(0);
  const [session, setSession] = useState<PlacementItem[] | null>(null);
  const [sessionId, setSessionId] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [finished, setFinished] = useState(false);
  const [appliedModules, setAppliedModules] = useState<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    void Promise.allSettled([
      loadQuestionsForModules([...ALL_QUESTION_MODULE_IDS]),
      loadPassages(),
    ]).then(() => {
      if (!cancelled) setLoadedTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const moduleTitle = (moduleId: string) =>
    contentModules.find((m) => m.contentKey === moduleId)?.title ?? moduleId;

  const startSession = () => {
    const moduleOfLesson = (lessonId: string): string | null => {
      const lesson = getLessonById(lessonId);
      return lesson ? (getModuleForLesson(lesson)?.contentKey ?? null) : null;
    };
    const slots: Array<PlacementSlotQuestion<Question>> = buildPlacementSession(
      registryQuestions,
      moduleOfLesson,
      (arr) => shuffleArray([...arr])
    );
    setSession(slots.map((s) => ({ moduleId: s.moduleId, question: s.question, snapshot: toSnapshot(s.question) })));
    setSessionId((id) => id + 1);
    setCursor(0);
    setResults([]);
    setFinished(false);
    setAppliedModules(new Set());
  };

  const resetToSetup = () => {
    setSession(null);
    setCursor(0);
    setResults([]);
    setFinished(false);
  };

  const handleNext = () => {
    if (!session) return;
    if (cursor + 1 < session.length) setCursor((i) => i + 1);
    else setFinished(true);
  };

  const outcome =
    finished && session
      ? scorePlacement(session.map((item, i) => ({ moduleId: item.moduleId, correct: results[i] ?? false })))
      : null;

  const applyModuleCompleted = (moduleId: string, percent: number) => {
    try {
      const nowUtc = new Date().toISOString();
      let marked = 0;
      for (const lesson of getLessonsByModule(moduleId)) {
        // hasEvaluation lessons only complete after an evaluation is
        // recorded (see applyContentCompleted), so route them through
        // markEvaluated with the module percent; other lessons complete
        // on content completion alone.
        const res = lesson.hasEvaluation
          ? services.progress.markEvaluated(lesson.contentKey, percent, nowUtc)
          : services.progress.markContentCompleted(lesson.contentKey, nowUtc);
        if (res.newlyCompleted) marked++;
      }
      bumpRevision();
      setAppliedModules((prev) => new Set(prev).add(moduleId));
      showToast(
        marked > 0
          ? `${marked} lesson ${moduleTitle(moduleId)} ditandai selesai dari hasil tes penempatan.`
          : `Lesson ${moduleTitle(moduleId)} sudah selesai sebelumnya.`,
        'success'
      );
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
    }
  };

  const currentItem = session?.[cursor];

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <header className="space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display flex items-center gap-2">
          <Compass className="w-6 h-6 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
          Tes Penempatan
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          40 soal dari MOD-001 sampai MOD-005 untuk menemukan titik mulainya. Modul yang kamu
          kuasai (skor ≥75%) bisa ditandai selesai agar tidak perlu diulang dari awal.
        </p>
      </header>

      {loadedTick === 0 ? (
        <section className="theme-card p-8 text-center text-sm text-[var(--color-muted)]">
          Memuat soal…
        </section>
      ) : session === null ? (
        <section className="theme-card p-4 sm:p-6 space-y-4">
          <p className="text-sm text-[var(--color-text-secondary)]">
            Tes ini memakai soal latihan yang sama dengan aplikasi (bukan ujian resmi). Kamu bisa
            mengulanginya kapan saja; hasilnya hanya memengaruhi rekomendasi jalur belajar dan
            penandaan lesson selesai yang kamu setujui sendiri.
          </p>
          <button
            type="button"
            onClick={startSession}
            data-testid="placement-start-btn"
            className="theme-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
          >
            Mulai Tes (40 soal) <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      ) : finished && outcome ? (
        <section className="theme-card p-4 sm:p-6 space-y-4">
          <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
            Hasil Tes Penempatan
          </h2>
          <div className="space-y-2.5">
            {outcome.results.map((r) => (
              <div key={r.moduleId} className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="font-medium text-[var(--color-text)]">
                    {moduleTitle(r.moduleId)}
                  </span>
                  <span className="tabular-nums text-[var(--color-text-secondary)]">
                    {r.correct}/{r.total} benar ({r.percent}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full theme-progress-track overflow-hidden">
                  <div
                    className="h-full theme-progress-fill transition-all"
                    style={{ width: `${r.percent}%` }}
                  />
                </div>
                {r.eligibleToSkip && !appliedModules.has(r.moduleId) && (
                  <button
                    type="button"
                    onClick={() => applyModuleCompleted(r.moduleId, r.percent)}
                    data-testid={`placement-apply-${r.moduleId}`}
                    className="theme-btn-secondary inline-flex items-center px-3 py-1.5 text-xs font-medium"
                  >
                    Tandai semua lesson modul ini selesai
                  </button>
                )}
                {r.eligibleToSkip && appliedModules.has(r.moduleId) && (
                  <p className="text-xs text-[var(--color-success)]">
                    Modul ini sudah ditandai selesai.
                  </p>
                )}
              </div>
            ))}
          </div>
          <p className="text-sm text-[var(--color-text-secondary)]" data-testid="placement-recommendation">
            Rekomendasi titik mulai:{' '}
            <span className="font-semibold text-[var(--color-text)]">
              {moduleTitle(outcome.recommendedModuleId)}
            </span>
            {outcome.allPassed && ' — semua modul dasar lolos, lanjut ke persiapan JLPT & simulasi.'}
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to={`/modules/${outcome.recommendedModuleId}`}
              className="theme-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
            >
              Buka {moduleTitle(outcome.recommendedModuleId)} <ArrowRight className="w-4 h-4" />
            </Link>
            <button
              type="button"
              onClick={resetToSetup}
              className="theme-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
            >
              <RotateCcw className="w-4 h-4" /> Ulangi Tes
            </button>
          </div>
        </section>
      ) : session.length === 0 || !currentItem ? (
        <section className="theme-card p-6 text-center text-sm text-[var(--color-muted)]">
          Soal penempatan tidak tersedia saat ini.
        </section>
      ) : (
        <section className="space-y-4">
          <div
            data-testid="placement-progress"
            className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[var(--color-text-secondary)] tabular-nums"
          >
            <span>
              Soal {cursor + 1} dari {session.length}
            </span>
            <span>
              {currentItem.moduleId} · {moduleTitle(currentItem.moduleId)}
            </span>
          </div>

          <PlacementQuestionItem
            key={`${sessionId}-${cursor}`}
            item={currentItem}
            position={cursor + 1}
            onGraded={(correct) => setResults((prev) => [...prev, correct])}
          />

          {results.length > cursor && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleNext}
                data-testid="placement-next-btn"
                className="theme-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium"
              >
                {cursor + 1 < session.length ? 'Soal Berikutnya' : 'Lihat Hasil'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
