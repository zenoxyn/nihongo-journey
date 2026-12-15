import { ArrowLeft, Check, Info, PlusCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  StrokeOrderAttribution,
  StrokeOrderDiagram,
  hasStrokeOrder,
} from '@/src/components/StrokeOrderDiagram';
import { StrokeTracer } from '@/src/components/StrokeTracer';
import { Link, useParams, useSearchParams } from 'react-router';
import { levelLabel } from '@/src/components/displayLabels';
import { JapaneseText } from '@/src/components/JapaneseText';
import { SpeechButton } from '@/src/components/SpeechPlayer';
import { getKanjiById, loadKanji } from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { storageErrorMessage } from '@/src/services/storageErrorToast';

export default function KanjiDetailPage() {
  const { kanjiId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const { services, bumpRevision, revision, showToast } = useApp();
  void revision;

  // Deep-link dari lesson (WS-B): trace=1 membuka tracer, from meneruskan
  // konteks kembali ke lesson (divalidasi internal).
  const traceParam = searchParams.get('trace');
  const fromParam = searchParams.get('from');
  const validFrom = fromParam && fromParam.startsWith('/lessons/') ? fromParam : null;
  const [showTrace, setShowTrace] = useState(() => traceParam === '1');

  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void loadKanji().then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [kanjiId]);

  useEffect(() => {
    setShowTrace(traceParam === '1');
    // Hanya bergantung pada kanjiId: param dibaca dari render saat kanji berubah.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kanjiId]);

  const entry = getKanjiById(kanjiId);
  if (!entry && !ready) {
    return (
      <div className="theme-card p-8 text-center text-sm text-[var(--color-muted)]">
        Memuat kanji...
      </div>
    );
  }
  if (!entry) {
    return (
      <div className="theme-card p-6 space-y-3">
        <h1 className="text-xl font-semibold theme-display">Kanji tidak ditemukan</h1>
        <Link
          to="/dictionary?tab=kanji"
          className="text-sm text-[var(--color-primary)] hover:underline"
        >
          ← Kembali ke Daftar Kanji
        </Link>
      </div>
    );
  }

  const existingCard = services.review.findCardByTarget('kanji', entry.contentKey);
  const writingLevel = services.writing.getLevel(entry.kanjiChar);

  const handleWritingComplete = (skipped: number) => {
    try {
      services.writing.recordSessionResult(
        entry.kanjiChar,
        skipped === 0 ? 'clean-pass' : 'completed-with-skips',
        new Date().toISOString(),
      );
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
  };

  const handleSetWritingLevel = (level: number) => {
    try {
      services.writing.setLevel(entry.kanjiChar, level, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
  };

  const handleAddToSrs = () => {
    let res: ReturnType<typeof services.review.enrollCard>;
    try {
      res = services.review.enrollCard('kanji', entry.contentKey, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    showToast(
      res.created
        ? `Kanji ${entry.kanjiChar} ditambahkan ke antrean pengulangan.`
        : `Kanji ${entry.kanjiChar} sudah ada di Pengulangan.`,
      'success'
    );
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
        {validFrom && (
          <Link
            to={validFrom}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-primary)] hover:underline"
          >
            ← Kembali ke pelajaran
          </Link>
        )}
        <Link
          to="/dictionary?tab=kanji"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali ke Daftar Kanji
        </Link>
      </div>

      <header className="theme-card p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-center gap-4 sm:gap-5">
            <div
              lang="ja"
              className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 theme-card-subtle flex items-center justify-center text-4xl sm:text-5xl font-medium text-[var(--color-primary)]"
            >
              {entry.kanjiChar}
            </div>
            <div className="space-y-1 min-w-0">
              <div className="text-xs text-[var(--color-muted)] tabular-nums">
                {entry.groupName} · {entry.strokeCount} goresan · Level {levelLabel(entry.levelCode)}
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[var(--color-text)] theme-display">
                {entry.meaningId}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAddToSrs}
            className={`w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs font-medium shrink-0 ${
              existingCard ? 'theme-banner-success rounded-lg' : 'theme-btn-primary'
            }`}
          >
            {existingCard ? <Check className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
            {existingCard ? 'Sudah di Pengulangan' : 'Tambahkan ke Pengulangan'}
          </button>
        </div>

        {hasStrokeOrder(entry.kanjiChar) ? (
          <div className="space-y-1.5">
            <div className="text-xs text-[var(--color-muted)] uppercase tracking-wider">
              Urutan Goresan
            </div>
            <div className="theme-card-subtle p-3">
              <StrokeOrderDiagram
                char={entry.kanjiChar}
                className="w-44 h-44 sm:w-52 sm:h-52 mx-auto text-[var(--color-text)]"
              />
            </div>
            <StrokeOrderAttribution className="text-[11px] text-[var(--color-muted)]" />
            <button
              type="button"
              onClick={() => setShowTrace((v) => !v)}
              aria-expanded={showTrace}
              className="theme-btn-secondary px-4 py-2 text-xs font-medium"
            >
              {showTrace ? 'Sembunyikan latihan menulis' : 'Latihan menulis'}
            </button>
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label="Pilih level menulis"
            >
              <span className="text-[11px] text-[var(--color-muted)]">Level menulis:</span>
              {[1, 2, 3, 4].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  aria-pressed={writingLevel === lvl}
                  aria-label={`Level menulis ${lvl} dari 4`}
                  onClick={() => handleSetWritingLevel(lvl)}
                  className={
                    writingLevel === lvl
                      ? 'theme-btn-primary px-2.5 py-1 text-[11px] font-medium'
                      : 'theme-btn-secondary px-2.5 py-1 text-[11px] font-medium'
                  }
                >
                  {lvl}
                </button>
              ))}
              <span className="text-[11px] text-[var(--color-muted)]">dari 4</span>
            </div>
            {showTrace && (
              <div className="theme-card-subtle p-3">
                <StrokeTracer
                  char={entry.kanjiChar}
                  level={writingLevel}
                  onComplete={({ skipped }) => handleWritingComplete(skipped)}
                  className="w-44 h-44 sm:w-52 sm:h-52 mx-auto text-[var(--color-text)]"
                />
              </div>
            )}
          </div>
        ) : (
          <div className="p-3.5 theme-card-subtle text-xs text-[var(--color-text-secondary)] flex items-center gap-2">
            <Info className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
            <span>Diagram urutan goresan belum tersedia</span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t theme-divider">
          <div>
            <div className="text-xs text-[var(--color-muted)] uppercase tracking-wider">Onyomi</div>
            <div lang="ja" className="text-lg font-medium text-[var(--color-text)] mt-1">
              {entry.onyomi.length > 0 ? entry.onyomi.join(' · ') : '—'}
            </div>
            {entry.onyomiRomaji.length > 0 && (
              <div className="text-xs text-[var(--color-muted)]">
                {entry.onyomiRomaji.join(' · ')}
              </div>
            )}
          </div>
          <div>
            <div className="text-xs text-[var(--color-muted)] uppercase tracking-wider">Kunyomi</div>
            <div lang="ja" className="text-lg font-medium text-[var(--color-text)] mt-1">
              {entry.kunyomi.length > 0 ? entry.kunyomi.join(' · ') : '—'}
            </div>
            {entry.kunyomiRomaji.length > 0 && (
              <div className="text-xs text-[var(--color-muted)]">
                {entry.kunyomiRomaji.join(' · ')}
              </div>
            )}
          </div>
        </div>
      </header>

      <section className="theme-card p-4 sm:p-6 space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Contoh Kosakata
        </h2>
        <div className="theme-divide">
          {entry.exampleWords.map((w, i) => (
            <div
              key={i}
              className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3"
            >
              <div className="flex items-start gap-2.5 min-w-0">
                <SpeechButton
                  speechId={`kanji-word-${entry.contentKey}-${i}`}
                  text={w.word}
                  size="xs"
                  className="mt-0.5"
                />
                <JapaneseText text={w.word} reading={w.reading} romaji={w.romaji} />
              </div>
              <span className="text-sm text-[var(--color-text-secondary)]">{w.meaningId}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="theme-card p-4 sm:p-6 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
            Contoh Kalimat
          </h2>
          <SpeechButton
            speechId={`kanji-sentence-${entry.contentKey}`}
            text={entry.exampleSentence.japanese}
            size="xs"
            label="Dengarkan"
          />
        </div>
        <JapaneseText
          text={entry.exampleSentence.japanese}
          reading={entry.exampleSentence.reading}
          romaji={entry.exampleSentence.romaji}
        />
        <p className="text-sm text-[var(--color-text-secondary)]">
          {entry.exampleSentence.translationId}
        </p>
        {entry.usageNote && (
          <p className="text-xs text-[var(--color-muted)] pt-2 border-t theme-divider">
            {entry.usageNote}
          </p>
        )}
      </section>
    </div>
  );
}
