import { useState } from 'react';
import { Link } from 'react-router';
import { hasStrokeOrder } from '@/src/components/StrokeOrderDiagram';
import { StrokeTracer } from '@/src/components/StrokeTracer';
import { kanjiList, kanaList } from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import type { WritingProgressService } from '@/src/services/WritingProgressService';
import { storageErrorMessage } from '@/src/services/storageErrorToast';

const SESSION_SIZE = 10;

// Every character the tracer can practice: kana with stroke data, plus kanji
// with stroke data. Glyphs are static (stroke-order.json), so no question
// loading is needed here.
const CANDIDATE_CHARS: string[] = [
  ...kanaList.filter((k) => hasStrokeOrder(k.kanaChar)).map((k) => k.kanaChar),
  ...kanjiList.filter((k) => hasStrokeOrder(k.kanjiChar)).map((k) => k.kanjiChar),
];

interface SessionPlan {
  chars: string[];
  levelsBefore: Record<string, number>;
}

function buildSession(writing: WritingProgressService): SessionPlan {
  const chars = writing.weakestChars(CANDIDATE_CHARS, SESSION_SIZE);
  const levelsBefore: Record<string, number> = {};
  for (const char of chars) {
    levelsBefore[char] = writing.getLevel(char);
  }
  return { chars, levelsBefore };
}

export default function WritingSessionPage() {
  const { services, bumpRevision, showToast } = useApp();
  const [session, setSession] = useState<SessionPlan>(() => buildSession(services.writing));
  const [index, setIndex] = useState(0);
  const [sessionKey, setSessionKey] = useState(0);

  const finished = index >= session.chars.length;
  const currentChar = finished ? undefined : session.chars[index];
  const currentLevel = currentChar ? services.writing.getLevel(currentChar) : 1;

  const handleComplete = (skipped: number) => {
    if (!currentChar) return;
    try {
      services.writing.recordSessionResult(
        currentChar,
        skipped === 0 ? 'clean-pass' : 'completed-with-skips',
        new Date().toISOString(),
      );
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
    }
    bumpRevision();
    setIndex((i) => i + 1);
  };

  const handleSkipCharacter = () => {
    // Skipping a whole character in the session records nothing.
    setIndex((i) => i + 1);
  };

  const handleNewSession = () => {
    setSession(buildSession(services.writing));
    setIndex(0);
    setSessionKey((k) => k + 1);
    bumpRevision();
  };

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

      {session.chars.length === 0 ? (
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
              lang="ja"
              aria-label={`Karakter target ${currentChar}`}
              className="w-20 h-20 mx-auto theme-card-subtle flex items-center justify-center text-5xl font-medium text-[var(--color-primary)]"
            >
              {currentChar}
            </div>

            <div className="theme-card-subtle p-3">
              <StrokeTracer
                key={`${sessionKey}-${index}-${currentChar}`}
                char={currentChar}
                level={currentLevel}
                onComplete={({ skipped }) => handleComplete(skipped)}
                className="w-52 h-52 sm:w-64 sm:h-64 mx-auto text-[var(--color-text)]"
              />
            </div>

            <button
              type="button"
              onClick={handleSkipCharacter}
              className="w-full theme-btn-secondary px-4 py-2.5 text-xs font-medium"
            >
              Lewati karakter
            </button>
          </div>
        )
      )}
    </div>
  );
}
