import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { QuestionPresenter } from '@/src/components/QuestionPresenter';
import verbsJson from '@/src/data/datasets/verbs/verbs-n5.json';
import {
  gradeQuestionResponse,
  isQuestionCompleteForInstantFeedback,
  shuffleArray,
} from '@/src/services/GradingService';
import {
  conjugate,
  type ConjugableVerb,
  type VerbForm,
  type VerbGroup,
} from '@/src/services/VerbConjugation';
import type { AttemptResponse, QuestionSnapshot } from '@/src/types/user';

interface VerbDatasetEntry extends ConjugableVerb {
  contentKey: string;
  word: string;
  reading: string;
  meaningId: string;
  group: VerbGroup;
  status: string;
  contentHash?: string;
}

const VERBS = verbsJson as unknown as VerbDatasetEntry[];

type DrillForm = Exclude<VerbForm, 'dictionary'>;
type GroupFilter = 'all' | VerbGroup;

const FORM_OPTIONS: Array<{ form: DrillForm; label: string; radioLabel: string }> = [
  { form: 'te', label: 'TE (て)', radioLabel: 'TE (て) — bentuk penghubung / minta tolong' },
  { form: 'nai', label: 'NAI (ない)', radioLabel: 'NAI (ない) — bentuk negatif ("tidak ...")' },
  { form: 'ta', label: 'TA (た)', radioLabel: 'TA (た) — bentuk lampau ("sudah ...")' },
  { form: 'tai', label: 'TAI (たい)', radioLabel: 'TAI (たい) — keinginan ("ingin ...")' },
  { form: 'volitional', label: 'VOLITIONAL (よう)', radioLabel: 'VOLITIONAL (よう) — ajakan ("ayo ...!")' },
  { form: 'potential', label: 'POTENTIAL (できる)', radioLabel: 'POTENTIAL (できる) — kemampuan ("bisa ...")' },
];

const GROUP_FILTER_OPTIONS: Array<{ value: GroupFilter; label: string }> = [
  { value: 'all', label: 'Semua grup' },
  { value: 'ichidan', label: 'Ichidan (Grup 2)' },
  { value: 'godan', label: 'Godan (Grup 1)' },
  { value: 'irregular', label: 'Irregular (Grup 3)' },
];

const GROUP_LABELS: Record<VerbGroup, string> = {
  ichidan: 'ichidan (Grup 2)',
  godan: 'godan (Grup 1)',
  irregular: 'irregular (Grup 3)',
};

const SESSION_SIZE = 10;

interface SessionQuestion {
  verb: VerbDatasetEntry;
  answer: string;
  snapshot: QuestionSnapshot;
}

function buildSession(form: DrillForm, groupFilter: GroupFilter): SessionQuestion[] {
  const formLabel = FORM_OPTIONS.find((o) => o.form === form)?.label ?? form;
  const pool: SessionQuestion[] = [];

  for (const verb of VERBS) {
    if (groupFilter !== 'all' && verb.group !== groupFilter) continue;
    const answer = conjugate(verb, form);
    // No such form for this word (e.g. ある potential): skip the word.
    if (!answer) continue;

    // Also accept the kana spelling of the conjugated form.
    const kanaAnswer = conjugate(
      { word: verb.reading, reading: verb.reading, group: verb.group },
      form
    );
    const acceptedAnswers =
      kanaAnswer && kanaAnswer !== answer ? [kanaAnswer] : [];

    pool.push({
      verb,
      answer,
      snapshot: {
        contentKey: `${verb.contentKey}-${form.toUpperCase()}`,
        questionType: 'typing_answer',
        prompt: `Bentuk ${formLabel} dari ${verb.word} (${verb.reading}) — ${verb.meaningId}`,
        options: null,
        context: null,
        passageId: null,
        assessmentSectionId: null,
        romajiIsContent: false,
        correctAnswer: answer,
        acceptedAnswers,
        acceptedOrders: null,
        explanation: `${answer} adalah bentuk ${formLabel} dari ${verb.word} (${verb.reading}), kata kerja ${GROUP_LABELS[verb.group]} — ${verb.meaningId}.`,
        contentHash: verb.contentHash ?? verb.contentKey,
      },
    });
  }

  return shuffleArray(pool).slice(0, SESSION_SIZE);
}

/**
 * One drill question, following the MistakesPage pattern: a synthetic
 * typing_answer snapshot graded locally through QuestionPresenter, with
 * instant feedback (no official attempt is created).
 */
function ConjugationQuestion({
  question,
  position,
  onGraded,
}: {
  question: SessionQuestion;
  position: number;
  onGraded: (correct: boolean) => void;
}) {
  const [response, setResponse] = useState<unknown>(null);
  const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
  const gradedRef = useRef(false);

  const presenterItem: AttemptResponse = {
    id: `conjugation-${question.snapshot.contentKey}`,
    attemptId: 'conjugation-session',
    questionId: question.snapshot.contentKey,
    position,
    presentedOptions: null,
    response,
    isCorrect,
    answeredAt: null,
    timeSpentMs: null,
    questionSnapshot: question.snapshot,
  };

  const handleAnswer = (value: unknown) => {
    setResponse(value);
    if (!isQuestionCompleteForInstantFeedback(question.snapshot, value)) {
      setIsCorrect(null);
      return;
    }

    const correct = gradeQuestionResponse(question.snapshot, value) === true;
    setIsCorrect(correct);

    // Typing answers can fire both on blur and on form submit for the same
    // value; only grade/record the first handling per question.
    if (gradedRef.current) return;
    gradedRef.current = true;
    onGraded(correct);
  };

  return (
    <QuestionPresenter
      item={presenterItem}
      revealFeedback={isCorrect !== null}
      disabled={false}
      onAnswer={handleAnswer}
    />
  );
}

export default function ConjugationPage() {
  const [selectedForm, setSelectedForm] = useState<DrillForm>('te');
  const [selectedGroup, setSelectedGroup] = useState<GroupFilter>('all');
  const [session, setSession] = useState<SessionQuestion[] | null>(null);
  const [sessionId, setSessionId] = useState(0);
  const [cursor, setCursor] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [finished, setFinished] = useState(false);

  const correctCount = results.filter(Boolean).length;

  const startSession = () => {
    setSession(buildSession(selectedForm, selectedGroup));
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
    if (cursor + 1 < session.length) {
      setCursor((i) => i + 1);
    } else {
      setFinished(true);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      <header className="space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          Latihan Konjugasi Kata Kerja
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Latih perubahan bentuk kata kerja N5 (て / ない / た / たい / よう / potential)
          langsung dari bentuk kamusnya. Tulis jawaban dalam kanji/kana — keduanya diterima.
        </p>
      </header>

      {session === null ? (
        <section className="theme-card p-4 sm:p-6 space-y-5">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-[var(--color-text)] theme-display">
              Bentuk target
            </legend>
            <div className="space-y-1.5">
              {FORM_OPTIONS.map((opt) => (
                <label
                  key={opt.form}
                  className="flex items-center gap-2.5 p-2.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text)] cursor-pointer hover:border-[var(--color-primary)]"
                >
                  <input
                    type="radio"
                    name="conjugation-form"
                    value={opt.form}
                    checked={selectedForm === opt.form}
                    onChange={() => setSelectedForm(opt.form)}
                    className="accent-[var(--color-primary)]"
                  />
                  <span lang="ja">{opt.radioLabel}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="space-y-1.5">
            <label
              htmlFor="conjugation-group-filter"
              className="text-sm font-semibold text-[var(--color-text)] theme-display block"
            >
              Filter grup
            </label>
            <select
              id="conjugation-group-filter"
              aria-label="Filter grup kata kerja"
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value as GroupFilter)}
              className="w-full sm:w-auto px-2.5 sm:px-3 py-2 text-sm theme-input"
            >
              {GROUP_FILTER_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={startSession}
              data-testid="conjugation-start-btn"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 theme-btn-primary text-sm font-medium"
            >
              Mulai Sesi
            </button>
            <p className="text-xs text-[var(--color-muted)] tabular-nums">
              {SESSION_SIZE} soal per sesi · umpan balik instan tiap soal
            </p>
          </div>

          <p className="text-xs text-[var(--color-text-secondary)]">
            <Link to="/practice" className="text-[var(--color-primary)] hover:underline">
              ← Kembali ke Latihan
            </Link>
          </p>
        </section>
      ) : finished ? (
        <section className="theme-card p-6 sm:p-8 space-y-4 text-center">
          <h2 className="text-lg font-semibold text-[var(--color-text)] theme-display">
            Sesi Selesai!
          </h2>
          <p
            data-testid="conjugation-score"
            className="text-xl font-bold text-[var(--color-text)] tabular-nums"
          >
            Skor sesi: {correctCount}/{session.length} benar
          </p>
          <p className="text-sm text-[var(--color-text-secondary)] tabular-nums">
            {session.length > 0
              ? `${Math.round((correctCount / session.length) * 100)}% jawaban benar pada sesi ini.`
              : 'Tidak ada soal pada sesi ini.'}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={startSession}
              data-testid="conjugation-new-session-btn"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 theme-btn-primary text-sm font-medium"
            >
              Sesi Baru
            </button>
            <button
              type="button"
              onClick={resetToSetup}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 theme-btn-secondary text-sm font-medium"
            >
              Ubah Pengaturan
            </button>
          </div>
        </section>
      ) : session.length === 0 ? (
        <section className="theme-card p-6 space-y-3 text-center">
          <p className="text-sm text-[var(--color-text-secondary)]">
            Tidak ada kata kerja untuk bentuk dan grup yang dipilih.
          </p>
          <button
            type="button"
            onClick={resetToSetup}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 theme-btn-secondary text-sm font-medium"
          >
            Kembali ke Pengaturan
          </button>
        </section>
      ) : (
        <section className="space-y-4">
          <div
            data-testid="conjugation-progress"
            className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[var(--color-text-secondary)] tabular-nums"
          >
            <span>
              Soal {cursor + 1} dari {session.length} · Benar: {correctCount}
            </span>
            <button
              type="button"
              onClick={resetToSetup}
              className="px-3 py-1.5 theme-btn-secondary text-xs font-medium"
            >
              Akhiri Sesi
            </button>
          </div>

          <ConjugationQuestion
            key={`${sessionId}-${cursor}`}
            question={session[cursor]}
            position={cursor + 1}
            onGraded={(correct) => setResults((prev) => [...prev, correct])}
          />

          {results.length > cursor && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleNext}
                data-testid="conjugation-next-btn"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 theme-btn-primary text-sm font-medium"
              >
                {cursor + 1 < session.length ? 'Soal Berikutnya' : 'Lihat Hasil Sesi'}
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
