import { RotateCcw } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { QuestionPresenter } from '@/src/components/QuestionPresenter';
import { useApp } from '@/src/context/AppContext';
import {
  gradeQuestionResponse,
  isQuestionCompleteForInstantFeedback,
  type MistakeNotebookItem,
} from '@/src/services';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import type { AttemptResponse, QuestionSnapshot } from '@/src/types/user';

const CHOICE_QUESTION_TYPES = new Set([
  'multiple_choice',
  'character_recognition',
  'vocabulary_recall',
  'reading',
  'fill_in_blank',
  'reading_comprehension',
  'listening_comprehension',
]);

function formatScalar(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length > 0 ? value : null;
  }
  if (typeof value === 'number' || typeof value === 'bigint') return String(value);
  if (typeof value === 'boolean') return value ? 'Benar' : 'Salah';
  return null;
}

/** Human-readable rendering of a stored response, or null when not readable. */
function formatUserResponse(snapshot: QuestionSnapshot, response: unknown): string | null {
  if (response === null || response === undefined) return null;

  if (snapshot.questionType === 'true_false') {
    if (response === 'true' || response === true) return 'Benar';
    if (response === 'false' || response === false) return 'Salah';
  }

  const scalar = formatScalar(response);
  if (scalar !== null) return scalar;

  if (Array.isArray(response)) {
    const parts = response.map((part) => formatScalar(part));
    if (parts.length > 0 && parts.every((part) => part !== null)) {
      return parts.join(' ');
    }
    return null;
  }

  if (typeof response === 'object') {
    const entries = Object.entries(response as Record<string, unknown>);
    if (entries.length === 0) return null;
    const rendered = entries.map(([key, value]) => {
      const scalarValue = formatScalar(value);
      return scalarValue === null ? null : `${key} → ${scalarValue}`;
    });
    if (rendered.every((part) => part !== null)) {
      return rendered.join(', ');
    }
    return null;
  }

  return null;
}

/** Correct answer rendered like QuestionPresenter's feedback banner. */
function formatCorrectAnswer(snapshot: QuestionSnapshot): string {
  const correctAnswer = snapshot.correctAnswer;

  if (snapshot.questionType === 'typing_answer') {
    const candidate = snapshot.acceptedAnswers?.[0] ?? correctAnswer;
    const scalar = formatScalar(candidate);
    if (scalar !== null) return scalar;
    return JSON.stringify(candidate) ?? String(candidate ?? '');
  }

  if (CHOICE_QUESTION_TYPES.has(snapshot.questionType) && Array.isArray(snapshot.options)) {
    const match = snapshot.options.find((option) => String(option) === String(correctAnswer));
    if (match !== undefined) return String(match);
  }

  if (correctAnswer === 'true') return 'Benar';
  if (correctAnswer === 'false') return 'Salah';
  if (Array.isArray(correctAnswer)) {
    const parts = correctAnswer.map((part) => formatScalar(part));
    if (parts.every((part) => part !== null)) return parts.join(' ');
    return JSON.stringify(correctAnswer);
  }
  if (correctAnswer !== null && typeof correctAnswer === 'object') {
    const entries = Object.entries(correctAnswer as Record<string, unknown>);
    const rendered = entries.map(([key, value]) => {
      const scalarValue = formatScalar(value);
      return scalarValue === null ? null : `${key} → ${scalarValue}`;
    });
    if (entries.length > 0 && rendered.every((part) => part !== null)) {
      return rendered.join(', ');
    }
    return JSON.stringify(correctAnswer);
  }

  const scalar = formatScalar(correctAnswer);
  if (scalar !== null) return scalar;
  return JSON.stringify(correctAnswer) ?? String(correctAnswer ?? '');
}

function MistakeRetry({
  item,
  onCorrected,
}: {
  item: MistakeNotebookItem;
  onCorrected: (questionId: string) => void;
}) {
  const { services, showToast } = useApp();
  const [response, setResponse] = useState<unknown>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const lastRecordedRef = useRef<string | null>(null);

  const presenterItem: AttemptResponse = {
    id: `mistake-retry-${item.questionId}`,
    attemptId: 'mistake-notebook',
    questionId: item.questionId,
    position: 1,
    presentedOptions: item.lastWrongResponse.presentedOptions,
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

    // Typing answers can fire both on blur and on form submit for the same
    // value; only record the first handling of an identical answer.
    const signature = JSON.stringify(value) ?? String(value);
    if (lastRecordedRef.current === signature) return;
    lastRecordedRef.current = signature;

    try {
      services.mistakes.recordRetryResult(
        item.questionId,
        correct,
        new Date().toISOString()
      );
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }

    if (correct) {
      onCorrected(item.questionId);
    }
  };

  return (
    <div className="space-y-2">
      <QuestionPresenter
        item={presenterItem}
        revealFeedback={isCorrect !== null}
        disabled={false}
        onAnswer={handleAnswer}
      />
      {isCorrect === false && (
        <p role="status" className="text-sm font-medium text-[var(--color-danger)]">
          Belum tepat — coba lagi.
        </p>
      )}
    </div>
  );
}

export default function MistakesPage() {
  const { services } = useApp();
  const [items, setItems] = useState<MistakeNotebookItem[]>(() =>
    services.mistakes.listMistakes()
  );
  const [retryingIds, setRetryingIds] = useState<Set<string>>(() => new Set());

  const toggleRetry = (questionId: string) => {
    setRetryingIds((prev) => {
      const next = new Set(prev);
      if (next.has(questionId)) {
        next.delete(questionId);
      } else {
        next.add(questionId);
      }
      return next;
    });
  };

  const handleCorrected = (questionId: string) => {
    setItems((prev) => prev.filter((item) => item.questionId !== questionId));
  };

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          Buku Salah
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Soal-soal yang pernah kamu jawab salah. Latih ulang sampai benar agar keluar dari
          daftar ini.
        </p>
      </header>

      {items.length === 0 ? (
        <section className="theme-card p-6 space-y-3 text-center">
          <p className="text-sm text-[var(--color-text-secondary)]">
            Tidak ada kesalahan yang perlu dilatih ulang saat ini. Kerja bagus!
          </p>
          <Link
            to="/practice"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 theme-btn-primary text-sm font-medium"
          >
            <span>Ke halaman Latihan</span>
          </Link>
        </section>
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const userAnswer = formatUserResponse(
              item.snapshot,
              item.lastWrongResponse.response
            );
            const correctAnswer = formatCorrectAnswer(item.snapshot);
            const isRetrying = retryingIds.has(item.questionId);

            return (
              <section key={item.questionId} className="theme-card p-4 sm:p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                    {item.questionId}
                  </span>
                  <span className="text-[11px] sm:text-xs text-[var(--color-muted)] tabular-nums">
                    Salah {item.wrongCount} kali
                  </span>
                </div>

                <p className="text-sm sm:text-base font-medium text-[var(--color-text)] leading-snug whitespace-pre-wrap">
                  {item.snapshot.prompt}
                </p>

                <div className="space-y-1 text-sm">
                  {userAnswer !== null && (
                    <p className="text-[var(--color-text-secondary)]">
                      <span className="font-medium">Jawabanmu: </span>
                      <span lang="ja">{userAnswer}</span>
                    </p>
                  )}
                  <p className="text-[var(--color-text)]">
                    <span className="font-medium">Jawaban benar: </span>
                    <span lang="ja">{correctAnswer}</span>
                  </p>
                </div>

                {item.snapshot.explanation && (
                  <p className="text-sm text-[var(--color-text-secondary)]">
                    {item.snapshot.explanation}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => toggleRetry(item.questionId)}
                  aria-expanded={isRetrying}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 theme-btn-primary text-sm font-medium"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>{isRetrying ? 'Tutup latihan ulang' : 'Latihan ulang'}</span>
                </button>

                {isRetrying && (
                  <MistakeRetry item={item} onCorrected={handleCorrected} />
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
