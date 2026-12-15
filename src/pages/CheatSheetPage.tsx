import { ArrowLeft, ArrowRight, Printer, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { levelLabel } from '@/src/components/displayLabels';
import { getExamplesByGrammar, loadGrammar } from '@/src/content/contentRegistry';
import { searchGrammar } from '@/src/services';

export default function CheatSheetPage() {
  const [query, setQuery] = useState('');
  const [datasetsTick, setDatasetsTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void loadGrammar().then(() => {
      if (!cancelled) setDatasetsTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Same registry access as GrammarPage (searchGrammar over all patterns);
  // an empty query returns every pattern.
  const items = useMemo(() => searchGrammar(query), [query, datasetsTick]);

  return (
    <div className="space-y-6">
      <Link
        to="/grammar"
        className="no-print inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke Tata Bahasa
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
            Ringkasan Tata Bahasa
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Ringkasan semua pola tata bahasa N5 — struktur, fungsi, dan satu contoh tiap pola.
            {items.length > 0 && (
              <span className="tabular-nums"> Menampilkan {items.length} pola.</span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="no-print inline-flex items-center justify-center gap-1.5 px-4 py-2 theme-btn-primary text-sm font-medium"
        >
          <Printer className="w-4 h-4" aria-hidden="true" />
          Cetak
        </button>
      </header>

      <div className="no-print theme-card p-3.5 sm:p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Saring pola (mis. は, て, keberadaan)..."
            aria-label="Cari pola tata bahasa"
            className="w-full pl-9 pr-3 py-2.5 sm:py-2 text-sm theme-input"
          />
        </div>
        <p className="text-xs text-[var(--color-muted)] mt-2">
          Saringan hanya untuk tampilan di layar — kosongkan untuk mencetak semua pola.
        </p>
      </div>

      {items.length === 0 ? (
        <div className="theme-card p-8 text-center text-sm text-[var(--color-muted)]">
          Tidak ada pola yang cocok dengan kata kunci itu.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((pattern) => {
            const example = getExamplesByGrammar(pattern.contentKey)[0];
            return (
              <article
                key={pattern.contentKey}
                className="cheat-sheet-item theme-card p-4 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-[var(--color-primary)]">{pattern.name}</h2>
                  <span className="text-xs text-[var(--color-muted)] whitespace-nowrap shrink-0">
                    Level {levelLabel(pattern.levelCode)}
                  </span>
                </div>
                <div lang="ja" className="text-base font-medium text-[var(--color-text)]">
                  {pattern.structure}
                </div>
                <p className="text-sm text-[var(--color-text-secondary)]">{pattern.functionText}</p>
                {example && (
                  <div className="pt-1.5 space-y-0.5">
                    <div className="text-[11px] font-medium uppercase tracking-wide text-[var(--color-muted)]">
                      Contoh
                    </div>
                    <p lang="ja" className="text-base font-medium text-[var(--color-text)]">
                      {example.japanese}
                    </p>
                    {example.reading && (
                      <p lang="ja" className="text-xs text-[var(--color-text-secondary)]">
                        {example.reading}
                      </p>
                    )}
                    <p className="text-sm text-[var(--color-text-secondary)]">
                      {example.translationId}
                    </p>
                  </div>
                )}
                <Link
                  to={`/grammar/${pattern.contentKey}`}
                  className="no-print inline-flex items-center gap-1 pt-1 text-xs font-medium text-[var(--color-primary)] hover:underline"
                >
                  Detail pola
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
