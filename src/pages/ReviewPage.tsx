import { CheckCircle2, Eye, Layers, RefreshCw, RotateCw, Shuffle } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { JapaneseText } from '@/src/components/JapaneseText';
import { SpeechButton } from '@/src/components/SpeechPlayer';
import { sanitizeLegacyNoteText } from '@/src/components/displayLabels';
import { formatIntervalHint, REVIEW_CONFIG } from '@/src/config/review';
import {
  getExamplesByGrammar,
  getGrammarById,
  getKanaById,
  getKanjiById,
  getVocabularyById,
  loadAllDatasets,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { hasJapaneseText, shuffleItems } from '@/src/services';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import { useTheme } from '@/src/theme';
import type { ReviewCard, ReviewRating } from '@/src/types/user';

interface CardDisplay {
  badge: string;
  front: string;
  reading: string | null;
  romaji: string | null;
  meaning: string;
  /** Grammar cards: pattern name shown above the (cloze) example on the front. */
  frontTitle?: string;
  /** Grammar cards: pattern structure shown under the example on the front. */
  frontSub?: string;
  /** Grammar cards: full example sentence shown on the back instead of the cloze front. */
  backFront?: string;
  /** Grammar cards: speaking the full reading aloud would reveal the blanked particle. */
  hideSpeech?: boolean;
  /** Grammar example sentences are long; render them smaller than a single character/word. */
  frontLarge?: boolean;
}

/**
 * Blank the pattern's focus particle in the example sentence, but only when
 * that is mechanically safe: the particle occurs exactly once in the
 * sentence and not at its very start. Otherwise the full sentence is shown
 * as a clue and the pattern name/structure carry the question.
 */
function buildGrammarCloze(focusParticle: string | null, sentence: string): string {
  if (!focusParticle || !sentence) return sentence;
  const first = sentence.indexOf(focusParticle);
  if (first <= 0) return sentence;
  if (sentence.indexOf(focusParticle, first + focusParticle.length) !== -1) return sentence;
  return `${sentence.slice(0, first)}（　）${sentence.slice(first + focusParticle.length)}`;
}

export default function ReviewPage() {
  const { settings, services, revision, bumpRevision, showToast } = useApp();
  void revision;
  const { labels } = useTheme();

  const [sessionCards, setSessionCards] = useState<ReviewCard[] | null>(null);
  const [isShuffled, setIsShuffled] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [cardShownAt, setCardShownAt] = useState<number>(() => Date.now());
  const [ratedCount, setRatedCount] = useState(0);
  const [datasetsReady, setDatasetsReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void loadAllDatasets().then(() => {
      if (!cancelled) setDatasetsReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const nowUtc = new Date().toISOString();
  const dueCounts = services.review.getDueCounts(nowUtc, settings.timezone);
  const dueQueue = useMemo(() => services.review.getDueQueue(nowUtc), [services, nowUtc]);

  const activeQueue = sessionCards ?? dueQueue;
  const currentCard = activeQueue[cursor];

  const startBatch = () => {
    const q = services.review.getDueQueue(new Date().toISOString());
    setSessionCards(isShuffled ? shuffleItems(q) : q);
    setCursor(0);
    setShowAnswer(false);
    setCardShownAt(Date.now());
    setRatedCount(0);
  };

  const handleShuffleQueue = () => {
    const base = sessionCards ?? dueQueue;
    if (base.length <= 1) return;
    setSessionCards(shuffleItems(base));
    setIsShuffled(true);
    setCursor(0);
    setShowAnswer(false);
    setCardShownAt(Date.now());
    showToast('Urutan kartu pengulangan diacak.', 'info');
  };

  const handleRate = (rating: ReviewRating) => {
    if (!currentCard) return;
    const frozenQueue = sessionCards ?? [...dueQueue];
    if (sessionCards === null) {
      setSessionCards(frozenQueue);
    }
    const durationMs = Math.max(0, Date.now() - cardShownAt);
    let res: ReturnType<typeof services.review.rateCard>;
    try {
      res = services.review.rateCard(
        currentCard.id,
        rating,
        durationMs,
        new Date().toISOString(),
      );
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    setRatedCount((c) => c + 1);
    bumpRevision();
    if (res.xpAwarded > 0) {
      showToast(`Pengulangan tercatat (+${res.xpAwarded} poin)`, 'success');
    }

    if (cursor + 1 < frozenQueue.length) {
      setCursor((i) => i + 1);
      setShowAnswer(false);
      setCardShownAt(Date.now());
    } else {
      setSessionCards([]);
      setCursor(0);
    }
  };

  const resolveCardDisplay = (card: ReviewCard): CardDisplay => {
    if (card.targetType === 'kana') {
      const k = getKanaById(card.targetId);
      if (k) {
        return {
          badge: k.script === 'hiragana' ? 'Hiragana' : 'Katakana',
          front: k.kanaChar,
          reading: null,
          romaji: k.romaji,
          meaning: k.exampleWord
            ? `Dibaca "${k.romaji}" · Contoh: ${k.exampleWord} (${k.exampleMeaningId ?? ''})`
            : `Dibaca "${k.romaji}"`,
        };
      }
    }
    if (card.targetType === 'vocabulary') {
      const v = getVocabularyById(card.targetId);
      if (v) {
        return {
          badge: `Kosakata · ${v.posLabel}`,
          front: v.word,
          reading: v.kana,
          romaji: v.romaji,
          meaning: `${v.meaningId}${v.exampleJp ? ` — Contoh: ${v.exampleJp} (${v.exampleTranslationId})` : ''}`,
        };
      }
    }
    if (card.targetType === 'kanji') {
      const kj = getKanjiById(card.targetId);
      if (kj) {
        return {
          badge: `Kanji · ${kj.strokeCount} goresan`,
          front: kj.kanjiChar,
          reading: null,
          romaji: null,
          meaning: `${kj.meaningId} · On: ${kj.onyomi.join(', ') || '-'} · Kun: ${kj.kunyomi.join(', ') || '-'}`,
        };
      }
    }
    if (card.targetType === 'grammar') {
      const pattern = getGrammarById(card.targetId);
      const example = pattern ? getExamplesByGrammar(pattern.contentKey)[0] : undefined;
      if (pattern && example) {
        return {
          badge: `Tata Bahasa`,
          front: buildGrammarCloze(pattern.focusParticle, example.japanese),
          frontTitle: pattern.name,
          frontSub: pattern.structure,
          backFront: example.japanese,
          reading: example.reading,
          romaji: example.romaji,
          meaning: `${example.translationId} · Pola: ${pattern.structure} — ${pattern.functionText}`,
          hideSpeech: true,
          frontLarge: false,
        };
      }
      if (pattern) {
        return {
          badge: `Tata Bahasa`,
          front: pattern.structure,
          frontTitle: pattern.name,
          reading: null,
          romaji: null,
          meaning: `${pattern.functionText} — ${pattern.explanation}`,
          hideSpeech: true,
          frontLarge: false,
        };
      }
    }
    if (card.targetType === 'personal') {
      const pv = services.personalVocab.getById(card.targetId);
      if (pv) {
        return {
          badge: labels.personalVocabTitle,
          front: pv.word,
          reading: pv.reading,
          romaji: null,
          meaning: `${pv.meaningId}${pv.ownSentence ? ` · Contohku: ${pv.ownSentence}` : ''}${pv.notes ? ` · ${sanitizeLegacyNoteText(pv.notes)}` : ''}`,
        };
      }
    }
    return {
      badge: 'Pengulangan',
      front: 'Kartu tidak ditemukan',
      reading: null,
      romaji: null,
      meaning: 'Item pengulangan',
    };
  };

  if (!datasetsReady) {
    return (
      <div className="theme-card p-8 text-center text-sm text-[var(--color-muted)] max-w-3xl mx-auto">
        Memuat materi pengulangan...
      </div>
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 max-w-3xl mx-auto">
      <header className="space-y-0.5 sm:space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          {labels.reviewTitle}
        </h1>
        <p className="text-xs sm:text-sm text-[var(--color-text-secondary)]">
          Maksimal {REVIEW_CONFIG.batchSize} kartu per sesi.
        </p>
      </header>

      {/* Due Stats */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        {[
          { label: 'Jatuh Tempo', value: dueCounts.dueNow, accent: true },
          { label: 'Hari Ini', value: dueCounts.dueToday },
          { label: '7 Hari Depan', value: dueCounts.next7Days },
          { label: 'Kartu Aktif', value: dueCounts.totalActive },
        ].map((st) => (
          <div key={st.label} className="theme-card p-3 sm:p-4">
            <div className="text-[11px] sm:text-xs text-[var(--color-muted)]">{st.label}</div>
            <div
              className={`text-lg sm:text-2xl font-bold tabular-nums mt-0.5 sm:mt-1 ${
                st.accent && st.value > 0
                  ? 'text-[var(--color-accent)]'
                  : 'text-[var(--color-text)]'
              }`}
            >
              {st.value}
            </div>
          </div>
        ))}
      </section>

      {/* Session Area */}
      {sessionCards !== null && sessionCards.length === 0 ? (
        <section className="theme-card p-8 text-center space-y-4">
          <CheckCircle2 className="w-10 h-10 text-[var(--color-success)] mx-auto" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[var(--color-text)] theme-display">
              Sesi Pengulangan Selesai!
            </h2>
            <p className="text-sm text-[var(--color-text-secondary)] tabular-nums">
              Anda telah menilai {ratedCount} kartu pada sesi ini.
            </p>
          </div>
          {dueCounts.dueNow > 0 ? (
            <button
              type="button"
              onClick={startBatch}
              className="inline-flex items-center gap-2 px-5 py-2.5 theme-btn-primary text-sm font-medium"
            >
              <RefreshCw className="w-4 h-4" />
              Lanjutkan Batch Berikutnya ({dueCounts.dueNow} tersisa)
            </button>
          ) : (
            <div className="flex justify-center gap-3">
              <Link to="/path" className="px-4 py-2 theme-btn-primary text-sm font-medium">
                Kembali ke {labels.curriculumSingular}
              </Link>
            </div>
          )}
        </section>
      ) : activeQueue.length === 0 ? (
        <section className="theme-card p-8 text-center space-y-4">
          <Layers className="w-10 h-10 text-[var(--color-primary)] mx-auto opacity-80" />
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[var(--color-text)] theme-display">
              {dueCounts.totalActive === 0
                ? 'Belum Ada Kartu Terdaftar'
                : 'Tidak Ada Kartu Jatuh Tempo Saat Ini'}
            </h2>
            <p className="text-sm text-[var(--color-text-secondary)] max-w-md mx-auto">
              {dueCounts.totalActive === 0
                ? 'Tambahkan karakter Kana, Kosakata, Kanji, Tata Bahasa, atau Kosakata Pribadi ke Pengulangan untuk mulai berlatih.'
                : 'Semua kartu terjadwal sudah ditinjau untuk saat ini. Cek lagi nanti atau tambah kosakata baru.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Link to="/kana" className="px-4 py-2 theme-btn-primary text-sm font-medium">
              Buka Tabel Kana
            </Link>
            <Link to="/dictionary" className="px-4 py-2 theme-btn-secondary text-sm font-medium">
              Cari di {labels.navDictionary}
            </Link>
          </div>
        </section>
      ) : (
        (() => {
          const disp = resolveCardDisplay(currentCard);
          return (
            <section className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-muted)] tabular-nums">
                <span>
                  Kartu {cursor + 1} dari {activeQueue.length} · Status:{' '}
                  {{ new: 'Baru', learning: 'Sedang dipelajari', review: 'Sedang diulang' }[
                    currentCard.state
                  ] ?? currentCard.state}{' '}
                  (ke-{currentCard.reviewCount + 1})
                </span>
                <button
                  type="button"
                  onClick={handleShuffleQueue}
                  disabled={activeQueue.length <= 1}
                  data-testid="review-shuffle-btn"
                  className="inline-flex items-center gap-1.5 px-3 py-2 theme-btn-secondary text-xs font-medium disabled:opacity-40"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                  <span>{isShuffled ? 'Acak Ulang' : 'Acak Kartu'}</span>
                </button>
              </div>

              {/* Tactile Vertical Playing-Card Proportions (3:4 Portrait) */}
              <div className="relative w-full max-w-[260px] min-[390px]:max-w-[295px] sm:max-w-[340px] mx-auto pt-1 pb-2">
                {activeQueue.length > 1 && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-3 top-3 bottom-0 theme-card opacity-50 translate-y-1 pointer-events-none"
                  />
                )}

                <div className="flashcard-scene w-full aspect-[3/4] relative">
                  <div
                    onClick={() => setShowAnswer((s) => !s)}
                    data-testid="review-flashcard"
                    className={`flashcard-inner block w-full h-full text-left cursor-pointer rounded-2xl ${
                      showAnswer ? 'is-flipped' : ''
                    }`}
                  >
                    {/* Front Face */}
                    <div className="flashcard-face theme-card rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-md border-[var(--color-border-strong)]/40">
                      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                        <span>{disp.badge}</span>
                        <div className="flex items-center gap-2">
                          {hasJapaneseText(disp.front) && !disp.hideSpeech && (
                            <SpeechButton
                              speechId={`review-${currentCard.id}`}
                              text={disp.reading ?? disp.front}
                              size="xs"
                              label="Dengar"
                              stopPropagation
                            />
                          )}
                          <span className="tabular-nums">
                            #{String(cursor + 1).padStart(2, '0')}
                          </span>
                        </div>
                      </div>

                      <div className="flex-1 flex flex-col items-center justify-center text-center px-2 overflow-y-auto">
                        {disp.frontTitle && (
                          <span className="text-sm sm:text-base font-semibold text-[var(--color-text)] leading-snug">
                            {disp.frontTitle}
                          </span>
                        )}
                        <span
                          lang="ja"
                          className={`font-medium text-[var(--color-primary)] leading-tight break-words ${
                            disp.frontLarge === false
                              ? 'text-3xl sm:text-4xl mt-2'
                              : 'text-5xl sm:text-6xl'
                          }`}
                        >
                          {disp.front}
                        </span>
                        {disp.frontSub && (
                          <span className="mt-2 text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
                            {disp.frontSub}
                          </span>
                        )}
                      </div>

                      <div className="pt-3 border-t theme-divider flex items-center justify-center gap-1.5 text-xs font-medium text-[var(--color-primary)]">
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ketuk kartu untuk melihat jawaban</span>
                      </div>
                    </div>

                    {/* Back Face */}
                    <div className="flashcard-face flashcard-face-back theme-card rounded-2xl p-6 flex flex-col justify-between shadow-md border-[var(--color-primary)]">
                      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-[var(--color-primary)]">
                        <span>{disp.badge}</span>
                        <span>Jawaban</span>
                      </div>

                      <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 px-2 overflow-y-auto">
                        <span lang="ja" className="text-2xl font-semibold text-[var(--color-primary)]">
                          {disp.backFront ?? disp.front}
                        </span>
                        {(disp.reading || disp.romaji) && (
                          <div className="flex justify-center">
                            <JapaneseText
                              text={disp.reading ?? disp.backFront ?? disp.front}
                              romaji={disp.romaji}
                              className="text-base font-medium text-[var(--color-text)]"
                            />
                          </div>
                        )}
                        <p className="text-sm sm:text-base font-medium text-[var(--color-text)] leading-relaxed">
                          {disp.meaning}
                        </p>
                      </div>

                      <div className="pt-3 border-t theme-divider flex items-center justify-center gap-1.5 text-xs text-[var(--color-muted)]">
                        <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ketuk untuk balik</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAnswer((s) => !s)}
                  aria-pressed={showAnswer}
                  aria-label={
                    showAnswer ? 'Balik kartu ke sisi depan' : 'Balik kartu untuk melihat jawaban'
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 theme-btn-secondary text-sm font-semibold text-[var(--color-primary)]"
                >
                  <Eye className="w-4 h-4" aria-hidden="true" />
                  <span>{showAnswer ? 'Balik ke Depan' : 'Balik Kartu'}</span>
                </button>
              </div>

              {showAnswer && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 max-w-xl mx-auto">
                  {(['again', 'hard', 'good', 'easy'] as const).map((rating) => {
                    const rule = REVIEW_CONFIG.ratings[rating];
                    return (
                      <button
                        key={rating}
                        type="button"
                        onClick={() => handleRate(rating)}
                        className={`p-3 rounded-xl border text-center transition-colors ${
                          rating === 'again'
                            ? 'theme-banner-danger'
                            : rating === 'good'
                              ? 'theme-btn-primary border-[var(--color-primary)]'
                              : 'theme-btn-secondary'
                        }`}
                      >
                        <div className="text-sm font-semibold">{rule.label}</div>
                        <div className="text-xs opacity-80">
                          {formatIntervalHint(currentCard, rating)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })()
      )}
    </div>
  );
}
