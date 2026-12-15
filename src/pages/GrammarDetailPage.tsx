import { ArrowLeft, BookmarkPlus, Check, PlusCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { levelLabel } from '@/src/components/displayLabels';
import { JapaneseText } from '@/src/components/JapaneseText';
import {
  getExamplesByGrammar,
  getGrammarById,
  loadGrammar,
} from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { storageErrorMessage } from '@/src/services/storageErrorToast';

export default function GrammarDetailPage() {
  const { grammarId = '' } = useParams();
  const { services, bumpRevision, revision, showToast } = useApp();
  void revision;
  const [savedExamples, setSavedExamples] = useState<ReadonlySet<string>>(() => new Set());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void loadGrammar().then(() => {
      if (!cancelled) setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [grammarId]);

  const pattern = getGrammarById(grammarId);

  if (!pattern && !ready) {
    return (
      <div className="theme-card p-8 text-center text-sm text-[var(--color-muted)]">
        Memuat tata bahasa...
      </div>
    );
  }
  if (!pattern) {
    return (
      <div className="theme-card p-6 space-y-3">
        <h1 className="text-xl font-semibold theme-display">Pola tata bahasa tidak ditemukan</h1>
        <Link to="/grammar" className="text-sm text-[var(--color-primary)] hover:underline">
          ← Kembali ke Daftar Tata Bahasa
        </Link>
      </div>
    );
  }

  const examples = getExamplesByGrammar(pattern.contentKey);
  const existingCard = services.review.findCardByTarget('grammar', pattern.contentKey);

  const handleAddToSrs = () => {
    let res: ReturnType<typeof services.review.enrollCard>;
    try {
      res = services.review.enrollCard('grammar', pattern.contentKey, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    showToast(
      res.created
        ? `"${pattern.name}" ditambahkan ke antrean pengulangan.`
        : `"${pattern.name}" sudah ada di Pengulangan.`,
      'success'
    );
  };

  const handleSaveExample = (exampleKey: string, japanese: string, reading: string, translationId: string) => {
    const word = japanese.trim();
    const meaningId = translationId.trim();
    if (!word || !meaningId) return;

    // PersonalVocabService.create does not dedupe, so check first and
    // surface a duplicate as an info toast instead of creating a copy.
    const duplicate = services.personalVocab
      .listActive()
      .some((item) => item.word.trim() === word);
    if (duplicate) {
      setSavedExamples((prev) => new Set(prev).add(exampleKey));
      showToast('Sudah ada di kosakata pribadi.', 'info');
      return;
    }

    try {
      services.personalVocab.create(
        {
          word,
          reading: reading.trim() ? reading : null,
          meaningId,
          notes: `Tata Bahasa: ${pattern.name}`,
        },
        new Date().toISOString()
      );
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    setSavedExamples((prev) => new Set(prev).add(exampleKey));
    showToast('Kalimat tersimpan di kosakata pribadi.', 'success');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <Link
        to="/grammar"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Tata Bahasa
      </Link>

      <header className="theme-card p-4 sm:p-6 space-y-3">
        <div className="text-xs text-[var(--color-muted)]">
          Level {levelLabel(pattern.levelCode)}
          {pattern.focusParticle ? ` · Fokus partikel: ${pattern.focusParticle}` : ''}
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--color-text)] theme-display">
          {pattern.name}
        </h1>
        <div
          lang="ja"
          className="text-lg sm:text-xl font-semibold text-[var(--color-primary)] theme-card-subtle p-3.5"
        >
          {pattern.structure}
        </div>
        <p className="text-sm text-[var(--color-text-secondary)]">{pattern.functionText}</p>
        <div>
          <button
            type="button"
            onClick={handleAddToSrs}
            className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 sm:py-2 text-xs font-medium ${
              existingCard ? 'theme-banner-success rounded-lg' : 'theme-btn-primary'
            }`}
          >
            {existingCard ? <Check className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
            {existingCard ? 'Sudah di Pengulangan' : 'Tambahkan ke Pengulangan'}
          </button>
        </div>
      </header>

      <section className="theme-card p-4 sm:p-6 space-y-3">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Penjelasan &amp; Penggunaan
        </h2>
        <p className="text-sm text-[var(--color-text)] leading-relaxed">{pattern.explanation}</p>
        <p className="text-sm text-[var(--color-text-secondary)]">{pattern.usageText}</p>
        {pattern.notes && (
          <div className="p-3 theme-card-subtle text-xs text-[var(--color-text-secondary)]">
            <span className="font-semibold text-[var(--color-text)]">Catatan: </span>
            {pattern.notes}
          </div>
        )}
      </section>

      <section className="theme-card p-4 sm:p-6 space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
          Contoh Kalimat
        </h2>
        <div className="theme-divide">
          {examples.map((ex) => {
            const saved = savedExamples.has(ex.contentKey);
            return (
              <div key={ex.contentKey} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <JapaneseText text={ex.japanese} reading={ex.reading} romaji={ex.romaji} />
                  <p className="text-sm text-[var(--color-text-secondary)]">{ex.translationId}</p>
                </div>
                {ex.japanese.trim() && ex.translationId.trim() && (
                  <button
                    type="button"
                    aria-label={`Simpan kalimat: ${ex.japanese}`}
                    onClick={() =>
                      handleSaveExample(ex.contentKey, ex.japanese, ex.reading, ex.translationId)
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-medium shrink-0 ${
                      saved
                        ? 'theme-banner-success cursor-default'
                        : 'border-[var(--color-border)] text-[var(--color-primary)] hover:bg-[var(--color-surface-subtle)]'
                    }`}
                  >
                    {saved ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {saved ? 'Tersimpan' : 'Simpan kalimat'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {pattern.commonMistakes.length > 0 && (
        <section className="theme-card p-4 sm:p-6 space-y-2">
          <h2 className="text-base font-semibold text-[var(--color-text)] theme-display">
            Kesalahan Umum
          </h2>
          <ul className="list-disc pl-5 text-sm text-[var(--color-text-secondary)] space-y-1">
            {pattern.commonMistakes.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
