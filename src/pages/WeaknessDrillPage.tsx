import { ArrowRight, Crosshair, RotateCcw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { QuestionPresenter } from '@/src/components/QuestionPresenter';
import {
  ALL_QUESTION_MODULE_IDS,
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
  buildMasteryMap,
  pickWeakSkills,
  selectDrillQuestions,
  type MasterySkillStat,
} from '@/src/services/MasteryMap';
import { skillGroupLabel } from '@/src/components/displayLabels';
import type { Question } from '@/src/types/content';
import type { AttemptResponse, QuestionSnapshot } from '@/src/types/user';

const SESSION_SIZE = 10;

interface DrillQuestion {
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

function WeaknessQuestion({
  item,
  position,
  onGraded,
}: {
  item: DrillQuestion;
  position: number;
  onGraded: (correct: boolean) => void;
}) {
  const [response, setResponse] = useState<unknown>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const gradedRef = useRef(false);

  const presenterItem: AttemptResponse = {
    id: `weakness-${item.snapshot.contentKey}`,
    attemptId: 'weakness-session',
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

export default function WeaknessDrillPage() {
  const { storage } = useApp();
  const [loadedTick, setLoadedTick] = useState(0);
  const [session, setSession] = useState<DrillQuestion[] | null>(null);
  const [trainedSkills, setTrainedSkills] = useState<MasterySkillStat[]>([]);
  const [sessionId, setSessionId] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [finished, setFinished] = useState(false);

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

  const categoryById = new Map(registryQuestions.map((q) => [q.contentKey, q.category]));
  const masteryMap = buildMasteryMap(
    storage.getResponses().map((r) => ({
      questionId: r.questionId,
      isCorrect: r.isCorrect,
      questionType: r.questionSnapshot.questionType,
    })),
    categoryById
  );
  const weakSkills =
    pickWeakSkills(masteryMap, { minAttempts: 3, limit: 3 }).length > 0
      ? pickWeakSkills(masteryMap, { minAttempts: 3, limit: 3 })
      : pickWeakSkills(masteryMap, { minAttempts: 1, limit: 3 });

  const totalAnswered = masteryMap.reduce((n, g) => n + g.total, 0);
  const correctCount = results.filter(Boolean).length;

  const startSession = () => {
    if (weakSkills.length === 0) return;
    const scorablePool = registryQuestions.filter((q) => q.questionType !== 'flashcard');
    const selected = selectDrillQuestions(scorablePool, weakSkills, SESSION_SIZE, (arr) =>
      shuffleArray([...arr])
    );
    setTrainedSkills(weakSkills);
    setSession(selected.map((q) => ({ question: q, snapshot: toSnapshot(q) })));
    setSessionId((id) => id + 1);
    setCursor(0);
    setResults([]);
    setFinished(false);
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

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <header className="space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display flex items-center gap-2">
          <Crosshair className="w-6 h-6 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
          Fokus Kelemahan
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Sesi latihan adaptif dari riwayat jawabanmu: soal-soal diambil dari kategori dengan
          akurasi terendah agar kelemahanmu cepat membaik. Umpan balik instan tiap soal.
        </p>
      </header>

      {loadedTick === 0 ? (
        <section className="theme-card p-8 text-center text-sm text-[var(--color-muted)]">
          Memuat soal…
        </section>
      ) : session === null ? (
        <section className="theme-card p-4 sm:p-6 space-y-4">
          {weakSkills.length === 0 ? (
            <div className="space-y-3">
              <p className="text-sm text-[var(--color-text-secondary)]">
                {totalAnswered === 0
                  ? 'Belum ada data jawaban. Kerjakan latihan atau ujian dulu, lalu sesi ini akan menyasar materi terlemahmu secara otomatis.'
                  : 'Data jawabanmu belum cukup untuk menentukan kelemahan (butuh jawaban pada kategori yang sama).'}
              </p>
              <Link
                to="/practice"
                className="theme-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
              >
                Ke Latihan <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <p className="text-sm font-semibold text-[var(--color-text)] theme-display">
                  Kelemahan terdeteksi ({totalAnswered} jawaban dianalisis)
                </p>
                <ul className="space-y-1.5">
                  {weakSkills.map((s) => (
                    <li
                      key={`${s.group}-${s.skill}`}
                      className="flex items-center justify-between gap-2 text-sm border border-[var(--color-border)] bg-[var(--color-surface)] rounded-lg px-3 py-2"
                    >
                      <span className="min-w-0">
                        <span className="text-[var(--color-muted)]">{skillGroupLabel(s.group)} · </span>
                        <span className="font-medium text-[var(--color-text)]">{s.skill}</span>
                      </span>
                      <span className="tabular-nums text-[var(--color-text-secondary)] shrink-0">
                        {Math.round(s.accuracy * 100)}% benar ({s.correct}/{s.total})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={startSession}
                data-testid="weakness-start-btn"
                className="theme-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium"
              >
                Mulai Sesi ({SESSION_SIZE} soal) <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}
        </section>
      ) : finished ? (
        <section className="theme-card p-6 sm:p-8 space-y-4 text-center">
          <h2 className="text-lg font-semibold text-[var(--color-text)] theme-display">
            Sesi Selesai!
          </h2>
          <p
            data-testid="weakness-score"
            className="text-xl font-bold text-[var(--color-text)] tabular-nums"
          >
            Skor sesi: {correctCount}/{session.length} benar
          </p>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Terlatih: {trainedSkills.map((s) => `${skillGroupLabel(s.group)} — ${s.skill}`).join(' · ')}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={startSession}
              data-testid="weakness-new-session-btn"
              className="theme-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium"
            >
              <RotateCcw className="w-4 h-4" /> Sesi Baru
            </button>
            <button
              type="button"
              onClick={resetToSetup}
              className="theme-btn-secondary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium"
            >
              Ubah Fokus
            </button>
          </div>
        </section>
      ) : session.length === 0 ? (
        <section className="theme-card p-6 space-y-3 text-center">
          <p className="text-sm text-[var(--color-text-secondary)]">
            Tidak ada soal tersedia untuk kategori terlemahmu saat ini.
          </p>
          <Link
            to="/practice"
            className="theme-btn-primary inline-flex px-4 py-2 text-sm font-medium"
          >
            Ke Latihan
          </Link>
        </section>
      ) : (
        <section className="space-y-4">
          <div
            data-testid="weakness-progress"
            className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[var(--color-text-secondary)] tabular-nums"
          >
            <span>
              Soal {cursor + 1} dari {session.length} · Benar: {correctCount}
            </span>
            <span>
              Fokus:{' '}
              {trainedSkills.map((s) => s.skill).join(' · ') || 'campuran dari kelemahanmu'}
            </span>
          </div>

          <WeaknessQuestion
            key={`${sessionId}-${cursor}`}
            item={session[cursor]!}
            position={cursor + 1}
            onGraded={(correct) => setResults((prev) => [...prev, correct])}
          />

          {results.length > cursor && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleNext}
                data-testid="weakness-next-btn"
                className="theme-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium"
              >
                {cursor + 1 < session.length ? 'Soal Berikutnya' : 'Lihat Hasil Sesi'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
