import { Check, PlusCircle, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { getKanaById, kanaList, loadKana } from '@/src/content/contentRegistry';
import { SpeechButton } from '@/src/components/SpeechPlayer';
import {
  StrokeOrderAttribution,
  StrokeOrderDiagram,
  hasStrokeOrder,
} from '@/src/components/StrokeOrderDiagram';
import { StrokeTracer } from '@/src/components/StrokeTracer';
import { useApp } from '@/src/context/AppContext';
import { filterKana } from '@/src/services';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import type { KanaCharacter } from '@/src/types/content';

const GROUP_LABELS: Array<{ key: 'ALL' | KanaCharacter['groupType']; label: string }> = [
  { key: 'ALL', label: 'Semua' },
  { key: 'basic', label: 'Dasar (Gojūon)' },
  { key: 'dakuten', label: 'Dakuten' },
  { key: 'handakuten', label: 'Handakuten' },
  { key: 'yoon', label: 'Yōon' },
  { key: 'extended', label: 'Ekstensi Katakana' },
];

export default function KanaPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  // Deep-link dari lesson (WS-B): char adalah contentKey — fallback ke
  // glyph kana bila param berupa karakter itu sendiri. Nilai awal ini hanya
  // dipakai sebagai initializer state pertama; perubahan searchParams
  // sesudahnya (mis. ganti tab manual) tidak me-reselect karakter.
  const initialCharParam = searchParams.get('char');
  const initialKana: KanaCharacter | null = initialCharParam
    ? (getKanaById(initialCharParam) ??
      kanaList.find((k) => k.kanaChar === initialCharParam) ??
      null)
    : null;
  const initialScript: 'hiragana' | 'katakana' = initialKana
    ? initialKana.script
    : searchParams.get('script') === 'katakana'
      ? 'katakana'
      : 'hiragana';
  const [script, setScript] = useState<'hiragana' | 'katakana'>(initialScript);
  const [group, setGroup] = useState<'ALL' | KanaCharacter['groupType']>('ALL');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<KanaCharacter | null>(initialKana);
  const [showTrace, setShowTrace] = useState(
    () => initialKana !== null && searchParams.get('trace') === '1',
  );
  const fromParam = searchParams.get('from');
  const validFrom = fromParam && fromParam.startsWith('/lessons/') ? fromParam : null;
  const { services, bumpRevision, revision, showToast } = useApp();
  void revision;
  const [datasetsTick, setDatasetsTick] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void loadKana().then(() => {
      if (!cancelled) setDatasetsTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Deep-link selection arrives after the lazy kana dataset loads:
  // the initial useState above ran against an empty list on cold load.
  useEffect(() => {
    if (datasetsTick === 0 || !initialCharParam || selected) return;
    const found =
      getKanaById(initialCharParam) ??
      kanaList.find((k) => k.kanaChar === initialCharParam) ??
      null;
    if (found) {
      setSelected(found);
      setScript(found.script);
      if (searchParams.get('trace') === '1') setShowTrace(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot deep-link apply after load
  }, [datasetsTick]);

  const list = useMemo(
    () => filterKana(script, group === 'ALL' ? undefined : group, query),
    // datasetsTick invalidates the memo after the lazy dataset arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [script, group, query, datasetsTick]
  );

  const handleSelectScript = (next: 'hiragana' | 'katakana') => {
    setScript(next);
    setGroup('ALL');
    setSelected(null);
    setShowTrace(false);
    // User beralih manual: buang char/trace, tapi pertahankan asal lesson.
    const nextParams: Record<string, string> = { script: next };
    if (validFrom) nextParams.from = validFrom;
    setSearchParams(nextParams);
  };

  const handleSelectCharacter = (kana: KanaCharacter) => {
    setSelected(kana);
    setShowTrace(false);
  };

  const handleEnroll = (kana: KanaCharacter) => {
    let res: ReturnType<typeof services.review.enrollCard>;
    try {
      res = services.review.enrollCard('kana', kana.contentKey, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    showToast(
      res.created
        ? `Karakter ${kana.kanaChar} ditambahkan ke antrean pengulangan.`
        : `Karakter ${kana.kanaChar} sudah ada di Pengulangan.`,
      'success'
    );
  };

  const selectedCard = selected
    ? services.review.findCardByTarget('kana', selected.contentKey)
    : undefined;

  const writingLevel = selected ? services.writing.getLevel(selected.kanaChar) : 1;

  const handleWritingComplete = (skipped: number) => {
    if (!selected) return;
    try {
      services.writing.recordSessionResult(
        selected.kanaChar,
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
    if (!selected) return;
    try {
      services.writing.setLevel(selected.kanaChar, level, new Date().toISOString());
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <header className="space-y-0.5 sm:space-y-1">
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-[var(--color-text)] theme-display">
          Tabel Hiragana &amp; Katakana
        </h1>
        <p className="hidden sm:block text-sm text-[var(--color-text-secondary)]">
          104 karakter Hiragana dan 116 karakter Katakana termasuk dakuten, handakuten, yōon, dan
          kombinasi kata serapan.
        </p>
        {validFrom && (
          <Link
            to={validFrom}
            className="hidden lg:inline-block text-sm font-medium text-[var(--color-primary)] hover:underline"
          >
            ← Kembali ke pelajaran
          </Link>
        )}
        <div className="pt-1.5">
          <Link
            to="/writing"
            className="inline-block theme-btn-secondary px-3 py-1.5 text-xs font-medium"
          >
            Sesi latihan menulis
          </Link>
        </div>
      </header>

      {/* Script Tabs & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div className="grid grid-cols-2 sm:flex gap-2">
          {(['hiragana', 'katakana'] as const).map((sc) => (
            <button
              key={sc}
              type="button"
              onClick={() => handleSelectScript(sc)}
              className={`px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium capitalize text-center ${
                script === sc
                  ? 'theme-btn-primary'
                  : 'theme-btn-secondary text-[var(--color-text-secondary)]'
              }`}
            >
              {sc === 'hiragana' ? 'Hiragana (104)' : 'Katakana (116)'}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari romaji atau kana..."
            aria-label="Cari karakter kana berdasarkan romaji atau kana"
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm theme-input"
          />
        </div>
      </div>

      {/* Group filter buttons */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 sm:overflow-visible sm:pb-0 sm:flex-wrap sm:gap-2">
        {GROUP_LABELS.filter((g) => !(script === 'hiragana' && g.key === 'extended')).map((g) => (
          <button
            key={g.key}
            type="button"
            onClick={() => setGroup(g.key)}
            className={`px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
              group === g.key
                ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] border-[var(--color-primary)]'
                : 'bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-text-secondary)]'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-3 gap-4 sm:gap-6 items-start">
        {/* Character Grid */}
        <div className="lg:col-span-2 grid grid-cols-4 sm:grid-cols-5 gap-2 sm:gap-2.5">
          {list.map((k) => {
            const isSel = selected?.contentKey === k.contentKey;
            return (
              <button
                key={k.contentKey}
                type="button"
                onClick={() => handleSelectCharacter(k)}
                className={`p-2 sm:p-3 rounded-xl border text-center transition-colors ${
                  isSel
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]'
                    : 'theme-card-interactive'
                }`}
              >
                <div lang="ja" className="text-2xl sm:text-3xl font-medium text-[var(--color-primary)]">
                  {k.kanaChar}
                </div>
                <div className="text-[11px] sm:text-xs font-semibold text-[var(--color-text)] mt-0.5 sm:mt-1">
                  {k.romaji}
                </div>
              </button>
            );
          })}
        </div>

        {/* Desktop Detail Panel */}
        <aside className="hidden lg:block theme-card p-5 space-y-4 sticky top-6 max-h-[calc(100vh-3rem)] overflow-y-auto">
          {validFrom && (
            <Link
              to={validFrom}
              className="inline-block text-sm font-medium text-[var(--color-primary)] hover:underline"
            >
              ← Kembali ke pelajaran
            </Link>
          )}
          {!selected ? (
            <p className="text-sm text-[var(--color-muted)]">
              Klik salah satu karakter kana di sebelah kiri untuk melihat detail bacaan, jumlah
              goresan, dan contoh kata.
            </p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-4">
                  <div
                    lang="ja"
                    className="w-16 h-16 theme-card-subtle flex items-center justify-center text-4xl font-medium text-[var(--color-primary)] shrink-0"
                  >
                    {selected.kanaChar}
                  </div>
                  <div>
                    <div className="text-xs uppercase text-[var(--color-muted)]">
                      {selected.script} ·{' '}
                      {GROUP_LABELS.find((g) => g.key === selected.groupType)?.label ??
                        selected.groupType}
                    </div>
                    <div className="text-2xl font-bold text-[var(--color-text)]">
                      {selected.romaji}
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                      {selected.strokeCount
                        ? `${selected.strokeCount} goresan`
                        : 'Jumlah goresan tidak tercatat'}
                    </div>
                  </div>
                </div>
                <SpeechButton
                  speechId={`kana-desk-${selected.contentKey}`}
                  text={selected.kanaChar}
                  size="xs"
                />
              </div>

              {hasStrokeOrder(selected.kanaChar) && (
                <div className="space-y-1.5">
                  <div className="text-xs text-[var(--color-muted)]">Urutan Goresan</div>
                  <div className="theme-card-subtle p-2">
                    <StrokeOrderDiagram
                      char={selected.kanaChar}
                      className="w-36 h-36 mx-auto text-[var(--color-text)]"
                    />
                  </div>
                  <StrokeOrderAttribution className="text-[11px] text-[var(--color-muted)]" />
                </div>
              )}

              {hasStrokeOrder(selected.kanaChar) && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowTrace((v) => !v)}
                    aria-expanded={showTrace}
                    className="w-full theme-btn-secondary px-4 py-2.5 text-xs font-medium"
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
                    <div className="theme-card-subtle p-2">
                      <StrokeTracer
                        char={selected.kanaChar}
                        level={writingLevel}
                        onComplete={({ skipped }) => handleWritingComplete(skipped)}
                        className="w-36 h-36 mx-auto text-[var(--color-text)]"
                      />
                    </div>
                  )}
                </div>
              )}

              {selected.exampleWord && (
                <div className="p-3 theme-card-subtle space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs text-[var(--color-muted)]">Contoh Kata</div>
                    <SpeechButton
                      speechId={`kana-desk-ex-${selected.contentKey}`}
                      text={selected.exampleWord}
                      size="xs"
                    />
                  </div>
                  <div lang="ja" className="text-lg font-medium text-[var(--color-text)]">
                    {selected.exampleWord}
                  </div>
                  <div className="text-xs text-[var(--color-text-secondary)]">
                    {selected.exampleRomaji} · {selected.exampleMeaningId}
                  </div>
                </div>
              )}

              {selected.notes && (
                <p className="text-xs text-[var(--color-text-secondary)]">{selected.notes}</p>
              )}

              <button
                type="button"
                onClick={() => handleEnroll(selected)}
                className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium ${
                  selectedCard ? 'theme-banner-success rounded-lg' : 'theme-btn-primary'
                }`}
              >
                {selectedCard ? <Check className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
                {selectedCard ? 'Sudah di Pengulangan' : 'Tambahkan ke Pengulangan'}
              </button>
            </>
          )}
        </aside>
      </div>

      {/* Mobile: asal lesson tetap terlihat walau belum ada karakter terpilih */}
      {validFrom && !selected && (
        <div className="lg:hidden">
          <Link
            to={validFrom}
            className="inline-block text-sm font-medium text-[var(--color-primary)] hover:underline"
          >
            ← Kembali ke pelajaran
          </Link>
        </div>
      )}

      {/* Mobile Selected Kana Floating Sheet */}
      {selected && (
        <div
          className="lg:hidden fixed inset-x-3.5 bottom-20 z-40 theme-card p-4 shadow-lg border-[var(--color-primary)]/50 space-y-3 max-h-[calc(100dvh-6rem)] overflow-y-auto"
          role="region"
          aria-label={`Detail karakter ${selected.kanaChar}`}
        >
          {validFrom && (
            <Link
              to={validFrom}
              className="inline-block text-sm font-medium text-[var(--color-primary)] hover:underline"
            >
              ← Kembali ke pelajaran
            </Link>
          )}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <div
                lang="ja"
                className="w-14 h-14 theme-card-subtle flex items-center justify-center text-3xl font-medium text-[var(--color-primary)] shrink-0"
              >
                {selected.kanaChar}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] uppercase text-[var(--color-muted)]">
                  {selected.script} ·{' '}
                  {GROUP_LABELS.find((g) => g.key === selected.groupType)?.label ??
                    selected.groupType}
                </div>
                <div className="text-xl font-bold text-[var(--color-text)]">{selected.romaji}</div>
                <div className="text-xs text-[var(--color-text-secondary)] tabular-nums">
                  {selected.strokeCount
                    ? `${selected.strokeCount} goresan`
                    : 'Jumlah goresan tidak tercatat'}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <SpeechButton
                speechId={`kana-mob-${selected.contentKey}`}
                text={selected.kanaChar}
                size="xs"
                label="Dengar"
              />
              <button
                type="button"
                onClick={() => {
                  setSelected(null);
                  setShowTrace(false);
                }}
                aria-label="Tutup detail kana"
                className="p-2 -mr-1 rounded-lg text-[var(--color-muted)] hover:bg-[var(--color-surface-subtle)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {hasStrokeOrder(selected.kanaChar) && (
            <div className="theme-card-subtle p-2">
              <StrokeOrderDiagram
                char={selected.kanaChar}
                className="w-24 h-24 mx-auto text-[var(--color-text)]"
              />
              <StrokeOrderAttribution className="text-[10px] text-[var(--color-muted)] text-center mt-1" />
            </div>
          )}

          {hasStrokeOrder(selected.kanaChar) && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowTrace((v) => !v)}
                aria-expanded={showTrace}
                className="w-full theme-btn-secondary px-4 py-2.5 text-xs font-medium"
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
                <StrokeTracer
                  char={selected.kanaChar}
                  level={writingLevel}
                  onComplete={({ skipped }) => handleWritingComplete(skipped)}
                  className="w-32 h-32 sm:w-36 sm:h-36 mx-auto text-[var(--color-text)]"
                />
              )}
            </div>
          )}

          {selected.exampleWord && (
            <div className="px-3 py-2 theme-card-subtle flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <SpeechButton
                  speechId={`kana-mob-ex-${selected.contentKey}`}
                  text={selected.exampleWord}
                  size="xs"
                />
                <span lang="ja" className="text-base font-medium text-[var(--color-text)]">
                  {selected.exampleWord}
                </span>
              </div>
              <span className="text-[var(--color-text-secondary)] text-right shrink-0">
                {selected.exampleRomaji} · {selected.exampleMeaningId}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => handleEnroll(selected)}
            className={`w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-medium ${
              selectedCard ? 'theme-banner-success rounded-lg' : 'theme-btn-primary'
            }`}
          >
            {selectedCard ? <Check className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
            {selectedCard ? 'Sudah di Pengulangan' : 'Tambahkan ke Pengulangan'}
          </button>
        </div>
      )}
    </div>
  );
}
