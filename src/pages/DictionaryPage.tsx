import { ArrowRight, NotebookPen, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { levelLabel } from '@/src/components/displayLabels';
import { JapaneseText } from '@/src/components/JapaneseText';
import {
  loadGrammar,
  loadKanji,
  loadVocabulary,
  vocabularyList,
} from '@/src/content/contentRegistry';
import { searchGrammar, searchKanji, searchVocabulary } from '@/src/services';
import { useTheme } from '@/src/theme';

type Tab = 'vocab' | 'kanji' | 'grammar';

export default function DictionaryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as Tab) || 'vocab';
  const [tab, setTab] = useState<Tab>(
    initialTab === 'kanji' || initialTab === 'grammar' ? initialTab : 'vocab'
  );
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [levelFilter, setLevelFilter] = useState('');
  const { labels } = useTheme();
  const [datasetsTick, setDatasetsTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void Promise.all([loadVocabulary(), loadKanji(), loadGrammar()]).then(() => {
      if (!cancelled) setDatasetsTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = useMemo(
    () => [...new Set(vocabularyList.map((v) => v.category))].sort(),
    [datasetsTick]
  );

  const vocabResults = useMemo(
    () =>
      searchVocabulary(query, {
        category: categoryFilter || undefined,
        levelCode: levelFilter || undefined,
      }),
    // datasetsTick invalidates the memo once lazy datasets arrive
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, categoryFilter, levelFilter, datasetsTick]
  );

  const kanjiResults = useMemo(() => searchKanji(query), [query, datasetsTick]);
  const grammarResults = useMemo(
    () => searchGrammar(query, { levelCode: levelFilter || undefined }),
    [query, levelFilter, datasetsTick]
  );

  const switchTab = (next: Tab) => {
    setTab(next);
    setSearchParams(next === 'vocab' ? {} : { tab: next });
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 sm:space-y-1">
          <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
            {labels.dictionaryTitle}
          </h1>
          <p className="hidden sm:block text-sm text-[var(--color-text-secondary)]">
            Cari kosakata, kanji, atau pola tata bahasa menggunakan kanji, kana, romaji, atau arti
            bahasa Indonesia.
          </p>
        </div>
        <div className="w-full sm:w-auto grid grid-cols-2 sm:flex gap-2">
          <Link
            to="/kana"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 theme-btn-secondary text-xs font-medium text-center"
          >
            <span>Tabel Kana (220)</span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </Link>
          <Link
            to="/personal-vocabulary"
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 theme-btn-primary text-xs font-medium text-center"
          >
            <NotebookPen className="w-3.5 h-3.5 shrink-0" />
            <span>{labels.personalVocabTitle}</span>
          </Link>
        </div>
      </header>

      {/* Tabs */}
      <div className="grid grid-cols-3 sm:flex gap-1.5 sm:gap-2 border-b theme-divider pb-2.5 sm:pb-3">
        {[
          { key: 'vocab' as const, label: 'Kosakata' },
          { key: 'kanji' as const, label: 'Kanji' },
          { key: 'grammar' as const, label: 'Tata Bahasa' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => switchTab(t.key)}
            className={`px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-center transition-colors ${
              tab === t.key ? 'theme-btn-primary' : 'theme-btn-secondary text-[var(--color-text-secondary)]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="theme-card p-2.5 sm:p-4 grid grid-cols-2 sm:flex sm:flex-row gap-2 sm:gap-3">
        <div className="relative col-span-2 sm:flex-1">
          <Search className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kanji, kana, romaji, atau arti..."
            aria-label="Cari kosakata, kanji, atau tata bahasa berdasarkan kanji, kana, romaji, atau arti"
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm theme-input"
          />
        </div>
        {tab === 'vocab' && (
          <select
            aria-label="Filter kategori kosakata"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className={`px-2.5 sm:px-3 py-2 text-xs sm:text-sm theme-input ${tab === 'vocab' ? '' : 'col-span-2'}`}
          >
            <option value="">Semua Kategori</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
        {tab !== 'kanji' && (
          <select
            aria-label="Filter level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className={`px-2.5 sm:px-3 py-2 text-xs sm:text-sm theme-input ${tab === 'grammar' ? 'col-span-2 sm:col-span-1' : ''}`}
          >
            <option value="">Semua Level</option>
            <option value="L1">{levelLabel('L1')}</option>
            <option value="L2">{levelLabel('L2')}</option>
            <option value="L3">{levelLabel('L3')}</option>
          </select>
        )}
      </div>

      {/* Results */}
      {tab === 'vocab' && (
        <div className="theme-card theme-divide overflow-hidden">
          {vocabResults.length === 0 ? (
            <div className="p-6 sm:p-8 text-center text-sm text-[var(--color-muted)]">
              Tidak ada kosakata yang cocok dengan pencarian Anda.
            </div>
          ) : (
            vocabResults.map((v) => (
              <Link
                key={v.contentKey}
                to={`/vocabulary/${v.contentKey}`}
                className="px-3.5 py-2.5 sm:p-4 flex items-center justify-between gap-3 hover:bg-[var(--color-surface-subtle)] transition-colors"
              >
                <div className="min-w-0">
                  <JapaneseText text={v.word} reading={v.kana} romaji={v.romaji} />
                </div>
                <div className="text-right min-w-0 shrink-0 max-w-[48%]">
                  <div className="text-xs sm:text-sm font-medium text-[var(--color-text)] truncate sm:whitespace-normal">
                    {v.meaningId}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[var(--color-muted)] truncate">
                    {v.posLabel} · {levelLabel(v.levelCode)}
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      )}

      {tab === 'kanji' && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {kanjiResults.length === 0 ? (
            <div className="col-span-full theme-card p-6 sm:p-8 text-center text-sm text-[var(--color-muted)]">
              Tidak ada kanji yang cocok.
            </div>
          ) : (
            kanjiResults.map((k) => (
              <Link
                key={k.contentKey}
                to={`/kanji/${k.contentKey}`}
                className="theme-card-interactive p-3 sm:p-4 flex items-start gap-3 sm:gap-4"
              >
                <span lang="ja" className="text-3xl sm:text-4xl font-medium text-[var(--color-primary)] shrink-0">
                  {k.kanjiChar}
                </span>
                <div className="min-w-0 space-y-0.5 sm:space-y-1">
                  <div className="text-sm sm:text-base font-semibold text-[var(--color-text)]">{k.meaningId}</div>
                  <div className="text-[11px] sm:text-xs text-[var(--color-text-secondary)] truncate">
                    On: {k.onyomi.join(', ') || '-'} · Kun: {k.kunyomi.join(', ') || '-'}
                  </div>
                  <div className="text-[11px] sm:text-xs text-[var(--color-muted)] tabular-nums">
                    {k.strokeCount} goresan · {k.groupName}
                  </div>
                </div>
              </Link>
            ))
          )}
        </div>
      )}

      {tab === 'grammar' && (
        <div className="theme-card theme-divide overflow-hidden">
          {grammarResults.length === 0 ? (
            <div className="p-6 sm:p-8 text-center text-sm text-[var(--color-muted)]">
              Tidak ada pola tata bahasa yang cocok.
            </div>
          ) : (
            grammarResults.map((g) => (
              <Link
                key={g.contentKey}
                to={`/grammar/${g.contentKey}`}
                className="px-3.5 py-3 sm:p-4 block hover:bg-[var(--color-surface-subtle)] space-y-0.5 sm:space-y-1 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm sm:text-base font-semibold text-[var(--color-primary)]">{g.name}</span>
                  <span className="text-[11px] sm:text-xs text-[var(--color-muted)] shrink-0">
                    Level {levelLabel(g.levelCode)}
                  </span>
                </div>
                <div lang="ja" className="text-sm sm:text-base font-medium text-[var(--color-text)]">
                  {g.structure}
                </div>
                <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] line-clamp-2 sm:line-clamp-none">
                  {g.functionText}
                </p>
              </Link>
            ))
          )}
        </div>
      )}
    </div>
  );
}
