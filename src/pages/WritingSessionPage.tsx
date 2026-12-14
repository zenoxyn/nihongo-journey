import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { hasStrokeOrder } from '@/src/components/StrokeOrderDiagram';
import { StrokeTracer } from '@/src/components/StrokeTracer';
import { kanjiList, kanaList, loadKana, loadKanji } from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import type { WritingProgressService } from '@/src/services/WritingProgressService';
import { storageErrorMessage } from '@/src/services/storageErrorToast';

const SESSION_SIZE = 10;

// After a character is completed its result is recorded immediately, but the
// move to the next character is delayed by this long so the tracer's
// "Berhasil! Semua goresan selesai." state is actually readable instead of
// flashing for a single frame (see audit/writing-blink-fix-plan.md). The
// "Lanjut" button shown during the delay advances immediately.
const ADVANCE_DELAY_MS = 2200;

// Every character the tracer can practice: kana with stroke data, plus kanji
// with stroke data. Datasets are lazy-loaded, so the candidate pool is built
// at session-build time (after loadKana/loadKanji resolve), not module load.
function candidateChars(): string[] {
  return [
    ...kanaList.filter((k) => hasStrokeOrder(k.kanaChar)).map((k) => k.kanaChar),
    ...kanjiList.filter((k) => hasStrokeOrder(k.kanjiChar)).map((k) => k.kanjiChar),
  ];
}

interface SessionPlan {
  chars: string[];
  levelsBefore: Record<string, number>;
}

function buildSession(writing: WritingProgressService): SessionPlan {
  const chars = writing.weakestChars(candidateChars(), SESSION_SIZE);
  const levelsBefore: Record<string, number> = {};
  for (const char of chars) {
    levelsBefore[char] = writing.getLevel(char);
  }
  return { chars, levelsBefore };
}

export default function WritingSessionPage() {
  const { services, bumpRevision, showToast } = useApp();
  const [session, setSession] = useState<SessionPlan>(() => ({ chars: [], levelsBefore: {} }));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadKana(), loadKanji()]).then(() => {
      if (!cancelled) {
        setSession(buildSession(services.writing));
        setReady(true);
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot dataset/session init on mount
  }, []);
  const [index, setIndex] = useState(0);
  const [sessionKey, setSessionKey] = useState(0);
  const [pendingAdvance, setPendingAdvance] = useState(false);
  // Synchronous mirror of `pendingAdvance` plus the timer handle: the state
  // alone cannot guard a second `onComplete` arriving in the same tick,
  // before the re-render commits.
  const pendingAdvanceRef = useRef(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // One recorded result per character per session: redoing a finished
  // character inside the hold window must not farm extra level-ups.
  const recordedCharsRef = useRef<Set<string>>(new Set());
  const continueButtonRef = useRef<HTMLButtonElement | null>(null);
  const targetRef = useRef<HTMLDivElement | null>(null);
  const prevIndexRef = useRef(index);

  const clearAdvanceTimer = () => {
    if (advanceTimerRef.current !== null) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  };

  // Never advance (or set state) after leaving the page.
  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) {
        clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
    };
  }, []);

  const cancelPendingAdvance = () => {
    clearAdvanceTimer();
    pendingAdvanceRef.current = false;
    setPendingAdvance(false);
  };

  const advanceNow = () => {
    cancelPendingAdvance();
    setIndex((i) => i + 1);
  };

  const finished = index >= session.chars.length;
  const currentChar = finished ? undefined : session.chars[index];
  const currentLevel = currentChar ? services.writing.getLevel(currentChar) : 1;

  const handleComplete = (skipped: number) => {
    if (!currentChar) return;
    // Anti-double guard: a second onComplete for the same character while
    // its advance is pending must neither record again nor advance again.
    // (StrokeTracer has its own once-guard, but this layer is where
    // recordSessionResult is called.)
    if (pendingAdvanceRef.current) return;
    pendingAdvanceRef.current = true;
    if (!recordedCharsRef.current.has(currentChar)) {
      recordedCharsRef.current.add(currentChar);
      try {
        services.writing.recordSessionResult(
          currentChar,
          skipped === 0 ? 'clean-pass' : 'completed-with-skips',
          new Date().toISOString(),
        );
      } catch (err) {
        showToast(storageErrorMessage(err), 'error');
      }
    }
    bumpRevision();
    // Recorded immediately above, but hold the completed character on
    // screen (same tracer key) for ADVANCE_DELAY_MS before moving on.
    setPendingAdvance(true);
    clearAdvanceTimer();
    advanceTimerRef.current = setTimeout(() => {
      advanceNow();
    }, ADVANCE_DELAY_MS);
  };

  const handleContinue = () => {
    // "Lanjut" during the delay: cancel the timer and advance now. The
    // ref guard makes a repeated click a no-op instead of a double skip.
    if (!pendingAdvanceRef.current) return;
    advanceNow();
  };

  const handleSkipCharacter = () => {
    // Skipping a whole character in the session records nothing. During a
    // pending advance this cancels the timer and advances normally (the
    // completed character's result was already recorded by handleComplete).
    advanceNow();
  };

  const handleNewSession = () => {
    recordedCharsRef.current.clear();
    cancelPendingAdvance();
    setSession(buildSession(services.writing));
    setIndex(0);
    setSessionKey((k) => k + 1);
    bumpRevision();
  };

  // Focus management: the skip-stroke button unmounts when a character
  // completes, which would drop keyboard focus to <body>. Move focus to the
  // Lanjut button while the advance is pending, then to the next character's
  // target box when the advance happens.
  useEffect(() => {
    if (pendingAdvance) {
      continueButtonRef.current?.focus({ preventScroll: true });
    }
  }, [pendingAdvance]);

  useEffect(() => {
    if (prevIndexRef.current !== index) {
      prevIndexRef.current = index;
      if (index < session.chars.length) {
        targetRef.current?.focus({ preventScroll: true });
      }
    }
  }, [index, session.chars.length]);

  const leveledUpCount = session.chars.filter(
    (char) => services.writing.getLevel(char) > (session.levelsBefore[char] ?? 1),
  ).length;

  return (
    <div className="space-y-4 sm:space-y-6 max-w-2xl">
      <header className="space-y-0.5 sm:space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          Sesi latihan menulis
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Tulis {SESSION_SIZE} karakter terlemahmu satu per satu, pada level masing-masing.
        </p>
      </header>

      {!ready ? (
        <div className="theme-card p-8 text-center text-sm text-[var(--color-muted)]">
          Memuat karakter...
        </div>
      ) : session.chars.length === 0 ? (
        <div className="theme-card p-6 text-sm text-[var(--color-text-secondary)]">
          Tidak ada karakter dengan data urutan goresan untuk dilatih.
        </div>
      ) : finished ? (
        <div className="theme-card p-6 space-y-4 text-center">
          <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
            Sesi selesai
          </h2>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {leveledUpCount} dari {session.chars.length} karakter naik level.
          </p>
          <button
            type="button"
            onClick={handleNewSession}
            className="theme-btn-primary px-4 py-2 text-sm font-medium"
          >
            Sesi baru
          </button>
        </div>
      ) : (
        currentChar && (
          <div className="theme-card p-4 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-[var(--color-muted)]">
                  Karakter {index + 1} dari {session.chars.length} · Level {currentLevel} dari 4
                </div>
                <p className="text-xs text-[var(--color-text-secondary)] mt-0.5">
                  {currentLevel >= 3
                    ? 'Tulis dari ingatan — hanya nomor urutan yang tersisa.'
                    : currentLevel === 2
                      ? 'Ikuti titik awal dan nomor urutan goresan.'
                      : 'Ikuti goresan panduan samar.'}
                </p>
              </div>
              <Link
                to="/kana"
                className="text-xs font-medium text-[var(--color-primary)] hover:underline shrink-0"
              >
                Tabel kana
              </Link>
            </div>

            <div
              ref={targetRef}
              tabIndex={-1}
              lang="ja"
              aria-label={`Karakter target ${currentChar}`}
              className="w-20 h-20 mx-auto theme-card-subtle flex items-center justify-center text-5xl font-medium text-[var(--color-primary)] outline-none"
            >
              {currentChar}
            </div>

            <div className="theme-card-subtle p-3">
              <StrokeTracer
                key={`${sessionKey}-${index}-${currentChar}`}
                char={currentChar}
                level={currentLevel}
                onComplete={({ skipped }) => handleComplete(skipped)}
                onReset={() => cancelPendingAdvance()}
                className="w-52 h-52 sm:w-64 sm:h-64 mx-auto text-[var(--color-text)]"
              />
            </div>

            {pendingAdvance && (
              <button
                ref={continueButtonRef}
                type="button"
                onClick={handleContinue}
                className="w-full theme-btn-primary px-4 py-2.5 text-xs font-medium"
              >
                Lanjut
              </button>
            )}

            {!pendingAdvance && (
              <button
                type="button"
                onClick={handleSkipCharacter}
                className="w-full theme-btn-secondary px-4 py-2.5 text-xs font-medium"
              >
                Lewati karakter
              </button>
            )}
          </div>
        )
      )}
    </div>
  );
}
