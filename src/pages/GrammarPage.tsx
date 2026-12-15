import { ArrowLeft, ArrowRight, Printer, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { levelLabel } from '@/src/components/displayLabels';
import { loadGrammar } from '@/src/content/contentRegistry';
import { searchGrammar } from '@/src/services';
import { useTheme } from '@/src/theme';

export default function GrammarPage() {
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const { labels } = useTheme();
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

  const items = useMemo(
    () => searchGrammar(query, { levelCode: level || undefined }),
    // datasetsTick invalidates the memo after the lazy dataset arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, level, datasetsTick]
  );

  return (
    <div className="space-y-6">
      <Link
        to="/dictionary?tab=grammar"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-primary)]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Kembali ke {labels.navDictionary}
      </Link>

      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          Tata Bahasa N5
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          Pola kalimat inti JLPT N5 lengkap dengan struktur, fungsi, kesalahan umum, dan contoh.
        </p>
      </header>

      <Link
        to="/grammar/cheat-sheet"
        className="flex items-center justify-between gap-3 p-4 theme-card-interactive"
      >
        <span className="flex items-center gap-3 min-w-0">
          <Printer className="w-5 h-5 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block font-semibold text-[var(--color-text)]">
              Ringkasan Tata Bahasa
            </span>
            <span className="block text-xs text-[var(--color-text-secondary)]">
              Ringkasan semua pola dalam satu halaman — siap dicetak.
            </span>
          </span>
        </span>
        <ArrowRight className="w-4 h-4 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
      </Link>

      <div className="theme-card p-3.5 sm:p-4 flex flex-col sm:flex-row gap-2.5 sm:gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari partikel atau pola (mis. は, て, keberadaan)..."
            className="w-full pl-9 pr-3 py-2.5 sm:py-2 text-sm theme-input"
          />
        </div>
        <select
          aria-label="Filter level tata bahasa"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          className="w-full sm:w-auto px-3 py-2.5 sm:py-2 text-sm theme-input"
        >
          <option value="">Semua Level</option>
          <option value="L1">{levelLabel('L1')}</option>
          <option value="L2">{levelLabel('L2')}</option>
          <option value="L3">{levelLabel('L3')}</option>
        </select>
      </div>

      <div className="theme-card theme-divide overflow-hidden">
        {items.map((g) => (
          <Link
            key={g.contentKey}
            to={`/grammar/${g.contentKey}`}
            className="p-4 block hover:bg-[var(--color-surface-subtle)] space-y-1 transition-colors"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[var(--color-primary)]">{g.name}</span>
              <span className="text-xs text-[var(--color-muted)]">
                Level {levelLabel(g.levelCode)}
              </span>
            </div>
            <div lang="ja" className="text-base font-medium text-[var(--color-text)]">
              {g.structure}
            </div>
            <p className="text-sm text-[var(--color-text-secondary)]">{g.functionText}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
