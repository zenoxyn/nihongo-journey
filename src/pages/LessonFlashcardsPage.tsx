import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Dices,
  Eye,
  PlusCircle,
  RotateCcw,
  RotateCw,
  Shuffle,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { SpeechButton } from '@/src/components/SpeechPlayer';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import {
  getFlashcardQuestionsForLesson,
  getLessonById,
  loadAssessmentsForLesson,
  loadQuestionsForLesson,
} from '@/src/content/contentRegistry';
import type { Question } from '@/src/types/content';
import { useApp } from '@/src/context/AppContext';
import { hasJapaneseText, pickRandomIndex, shuffleItems } from '@/src/services';
import { useTheme } from '@/src/theme';

export default function LessonFlashcardsPage() {
  const { lessonId = '' } = useParams();
  const { services, bumpRevision, showToast } = useApp();
  const { labels } = useTheme();

  const lesson = getLessonById(lessonId);

  const [originalCards, setOriginalCards] = useState<Question[]>([]);
  const [cardsLoaded, setCardsLoaded] = useState(false);
  const [deck, setDeck] = useState<Question[]>([]);
  const [isShuffled, setIsShuffled] = useState(false);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Questions are lazy-loaded per module; load this lesson's module first,
  // then sync the deck (also when navigating to a different lesson).
  useEffect(() => {
    let cancelled = false;
    setCardsLoaded(false);
    setOriginalCards([]);
    setDeck([]);
    setIsShuffled(false);
    setIndex(0);
    setFlipped(false);

    const load = async () => {
      try {
        await Promise.all([
          loadQuestionsForLesson(lessonId),
          loadAssessmentsForLesson(lessonId),
        ]);
      } catch {
        if (!cancelled) {
          showToast('Gagal memuat flashcard lesson ini. Coba lagi.', 'error');
        }
      }
      if (cancelled) return;
      const cards = getFlashcardQuestionsForLesson(lessonId);
      setOriginalCards(cards);
      setDeck(cards);
      setCardsLoaded(true);
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [lessonId, showToast]);

  const goPrev = useCallback(() => {
    setIndex((i) => Math.max(0, i - 1));
    setFlipped(false);
  }, []);

  const goNext = useCallback(() => {
    setIndex((i) => Math.min(deck.length - 1, i + 1));
    setFlipped(false);
  }, [deck.length]);

  const handleShuffleDeck = useCallback(() => {
    if (deck.length <= 1) return;
    setDeck(shuffleItems(originalCards));
    setIsShuffled(true);
    setIndex(0);
    setFlipped(false);
    showToast('Urutan flashcard diacak.', 'info');
  }, [deck.length, originalCards, showToast]);

  const handleResetOrder = useCallback(() => {
    setDeck(originalCards);
    setIsShuffled(false);
    setIndex(0);
    setFlipped(false);
    showToast('Urutan flashcard dikembalikan ke awal.', 'info');
  }, [originalCards, showToast]);

  const handleRandomCard = useCallback(() => {
    if (deck.length <= 1) return;
    const nextIdx = pickRandomIndex(deck.length, index);
    setIndex(nextIdx);
    setFlipped(false);
  }, [deck.length, index]);

  // Keyboard shortcuts: Left/Right to navigate, Space/Enter to flip, R to random jump
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === ' ' && tag !== 'BUTTON') {
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        handleRandomCard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goPrev, goNext, handleRandomCard]);

  if (!lesson) {
    return (
      <div className="theme-card p-6 space-y-3">
        <h1 className="text-xl font-semibold theme-display">
          {labels.lessonSingular} tidak ditemukan
        </h1>
        <Link to="/path" className="text-sm text-[var(--color-primary)] hover:underline">
          ← Kembali ke {labels.curriculumSingular}
        </Link>
      </div>
    );
  }

  const current = deck[index];
  const progressPercent = deck.length > 0 ? Math.round(((index + 1) / deck.length) * 100) : 0;

  const handleEnrollLesson = () => {
    let added: number;
    try {
      added = services.review.enrollFromLesson(lesson.contentKey, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    showToast(
      added > 0
        ? `${added} kartu ditambahkan ke antrean Review SRS.`
        : 'Kartu dari lesson ini sudah terdaftar di Review SRS.',
      'success'
    );
  };

  return (
    <div className="space-y-4 sm:space-y-6 max-w-2xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Link
          to={`/lessons/${lesson.contentKey}`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] py-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke {labels.lessonSingular}
        </Link>
        <button
          type="button"
          onClick={handleEnrollLesson}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-primary)] hover:underline py-1"
        >
          <PlusCircle className="w-3.5 h-3.5" />
          Daftarkan ke Review SRS
        </button>
      </div>

      <header className="space-y-1">
        <div className="text-xs font-semibold text-[var(--color-primary)]">
          FLASHCARDS · {lesson.contentKey}
        </div>
        <h1 className="text-lg sm:text-xl font-bold text-[var(--color-text)] theme-display">
          {lesson.title}
        </h1>
      </header>

      {!cardsLoaded ? (
        <div className="theme-card p-6 text-center text-sm text-[var(--color-muted)]">
          Memuat flashcard...
        </div>
      ) : deck.length === 0 || !current ? (
        <div className="theme-card p-6 text-center text-sm text-[var(--color-muted)]">
          Belum ada flashcard khusus untuk materi ini.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Interactive Deck Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-[var(--color-text-secondary)] tabular-nums font-medium">
              Kartu {index + 1} dari {deck.length}
              {isShuffled && (
                <span className="ml-2 text-[var(--color-primary)] font-semibold">· Acak</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleShuffleDeck}
                disabled={deck.length <= 1}
                data-testid="flashcard-shuffle-btn"
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors disabled:opacity-40 ${
                  isShuffled
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'theme-btn-secondary'
                }`}
              >
                <Shuffle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isShuffled ? 'Acak Ulang' : 'Acak Urutan'}</span>
              </button>

              <button
                type="button"
                onClick={handleRandomCard}
                disabled={deck.length <= 1}
                data-testid="flashcard-random-pick-btn"
                className="inline-flex items-center gap-1.5 px-3 py-2 theme-btn-secondary text-xs font-medium disabled:opacity-40"
              >
                <Dices className="w-3.5 h-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Kartu Acak</span>
              </button>

              {isShuffled && (
                <button
                  type="button"
                  onClick={handleResetOrder}
                  data-testid="flashcard-reset-order-btn"
                  className="inline-flex items-center gap-1 px-2.5 py-2 text-xs text-[var(--color-muted)] hover:text-[var(--color-text)]"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Deck progress bar */}
          <div className="h-1.5 w-full max-w-[260px] min-[390px]:max-w-[295px] sm:max-w-[340px] mx-auto rounded-full theme-progress-track overflow-hidden">
            <div
              className="h-full theme-progress-fill transition-all"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          {/* Tactile Vertical Playing-Card Proportions (3:4 Portrait) */}
          <div className="relative w-full max-w-[260px] min-[390px]:max-w-[295px] sm:max-w-[340px] mx-auto pt-1 pb-2">
            {deck.length > 1 && (
              <div
                aria-hidden="true"
                className="absolute inset-x-3 top-3 bottom-0 theme-card opacity-50 translate-y-1 pointer-events-none"
              />
            )}

            <div className="flashcard-scene w-full aspect-[3/4] relative">
              <div
                onClick={() => setFlipped((f) => !f)}
                data-testid="flashcard-card"
                className={`flashcard-inner block w-full h-full text-left cursor-pointer rounded-2xl ${
                  flipped ? 'is-flipped' : ''
                }`}
              >
                {/* Front Face */}
                <div className="flashcard-face theme-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-md border-[var(--color-border-strong)]/40">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                    <span className="tabular-nums">
                      #{String(index + 1).padStart(2, '0')}
                    </span>
                    <div className="flex items-center gap-2">
                      {hasJapaneseText(current.prompt) && (
                        <SpeechButton
                          speechId={`flashcard-${current.contentKey}`}
                          text={current.prompt}
                          size="xs"
                          label="Dengar"
                          stopPropagation
                        />
                      )}
                      <span>Depan</span>
                    </div>
                  </div>

                  <div className="flex-1 flex flex-col items-center justify-center text-center px-2 overflow-y-auto">
                    <span
                      lang="ja"
                      className="text-5xl sm:text-6xl font-medium text-[var(--color-text)] leading-tight break-words"
                    >
                      {current.prompt}
                    </span>
                  </div>

                  <div className="pt-2.5 sm:pt-3 border-t theme-divider flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--color-primary)]">
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ketuk kartu untuk melihat jawaban</span>
                  </div>
                </div>

                {/* Back Face */}
                <div className="flashcard-face flashcard-face-back theme-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-md border-[var(--color-primary)]">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                    <span className="tabular-nums">
                      #{String(index + 1).padStart(2, '0')}
                    </span>
                    <span>Jawaban</span>
                  </div>

                  <div className="flex-1 flex flex-col items-center justify-center text-center gap-2.5 sm:gap-3 px-2 overflow-y-auto">
                    <span
                      lang="ja"
                      className="text-lg font-medium text-[var(--color-muted)]"
                    >
                      {current.prompt}
                    </span>
                    <div className="text-2xl sm:text-3xl font-bold text-[var(--color-primary)] leading-snug">
                      {String(current.correctAnswer)}
                    </div>
                    {current.explanation && (
                      <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
                        {current.explanation}
                      </p>
                    )}
                  </div>

                  <div className="pt-2.5 sm:pt-3 border-t theme-divider flex items-center justify-center gap-1.5 text-xs text-[var(--color-muted)]">
                    <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ketuk untuk balik ke depan</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Prev / Flip / Next Controls */}
          <div className="w-full max-w-[320px] sm:max-w-[340px] mx-auto flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={index === 0}
              onClick={goPrev}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-2.5 theme-btn-secondary text-xs sm:text-sm font-medium disabled:opacity-40 whitespace-nowrap"
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>Sebelumnya</span>
            </button>

            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              aria-pressed={flipped}
              aria-label={flipped ? 'Balik kartu ke sisi depan' : 'Balik kartu untuk melihat jawaban'}
              className="px-3.5 py-2.5 theme-btn-secondary text-xs font-semibold text-[var(--color-primary)] shrink-0"
            >
              Balik
            </button>

            <button
              type="button"
              disabled={index >= deck.length - 1}
              onClick={goNext}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1 px-3 sm:px-4 py-2.5 theme-btn-primary text-xs sm:text-sm font-medium disabled:opacity-40 whitespace-nowrap"
            >
              <span>Berikutnya</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
