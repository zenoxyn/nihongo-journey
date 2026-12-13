import { ArrowLeft, Check, PlusCircle } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { JapaneseText } from '@/src/components/JapaneseText';
import { getExamplesByGrammar, getGrammarById } from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { storageErrorMessage } from '@/src/services/storageErrorToast';

export default function GrammarDetailPage() {
  const { grammarId = '' } = useParams();
  const { services, bumpRevision, revision, showToast } = useApp();
  void revision;
  const pattern = getGrammarById(grammarId);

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
        ? `"${pattern.name}" ditambahkan ke antrean Review SRS.`
        : `"${pattern.name}" sudah terdaftar di Review SRS.`,
      'success'
    );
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
          {pattern.contentKey} · Level {pattern.levelCode}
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
            {existingCard ? 'Terdaftar di Review SRS' : 'Tambahkan ke Review SRS'}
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
          {examples.map((ex) => (
            <div key={ex.contentKey} className="py-3 first:pt-0 last:pb-0 space-y-1">
              <JapaneseText text={ex.japanese} reading={ex.reading} romaji={ex.romaji} />
              <p className="text-sm text-[var(--color-text-secondary)]">{ex.translationId}</p>
            </div>
          ))}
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
