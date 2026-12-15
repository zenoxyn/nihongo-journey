import { useId, useState } from 'react';
import { ArrowRight, BookOpen, BookmarkPlus, Check } from 'lucide-react';
import { Link, useLocation, useParams } from 'react-router';
import { kanaList, kanjiList, lessons, vocabularyList } from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { JapaneseText, RomajiText } from '@/src/components/JapaneseText';
import { ListeningAudioPlayer, SpeechButton } from '@/src/components/SpeechPlayer';
import {
  StrokeOrderAttribution,
  StrokeOrderDiagram,
  hasStrokeOrder,
} from '@/src/components/StrokeOrderDiagram';
import { parseListeningSegments } from '@/src/services';
import { storageErrorMessage } from '@/src/services/storageErrorToast';
import {
  buildGlossIndex,
  segmentGloss,
  type GlossDictEntry,
  type GlossIndex,
  type GlossSegment,
} from '@/src/services/GlossService';
import type { LessonBlock } from '@/src/types/content';

function blocksContainStrokeDiagram(blocks: LessonBlock[]): boolean {
  return blocks.some((block) => {
    if (block.blockType !== 'main_material' || !Array.isArray(block.payload)) return false;
    return (block.payload as Array<Record<string, unknown>>).some(
      (item) =>
        item !== null &&
        typeof item === 'object' &&
        ('char' in item || 'kanji_id' in item) &&
        hasStrokeOrder(String(item.char ?? '')),
    );
  });
}

function katakanaToHiragana(text: string): string {
  return text.replace(/[ァ-ヶ]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

/**
 * Gloss dictionary index, built lazily once the vocabulary + kanji
 * datasets have loaded (LessonPage preloads them). Vocabulary surfaces
 * come first so compound words win over single kanji. Kanji readings
 * prefer the (hiragana) kun'yomi with okurigana dots removed.
 */
let cachedGlossIndex: GlossIndex | null = null;
function getGlossIndex(): GlossIndex {
  if (cachedGlossIndex) return cachedGlossIndex;
  const entries: GlossDictEntry[] = [];
  for (const entry of vocabularyList) {
    const surfaces = [...new Set([entry.kanjiForm, entry.word].filter(Boolean) as string[])];
    for (const surface of surfaces) {
      entries.push({ surface, reading: entry.kana, meaningId: entry.meaningId });
    }
  }
  for (const entry of kanjiList) {
    const kunyomi = entry.kunyomi.map((r) => r.replace(/\./g, '')).filter(Boolean);
    const onyomi = entry.onyomi.map(katakanaToHiragana);
    entries.push({
      surface: entry.kanjiChar,
      reading: kunyomi[0] ?? onyomi[0] ?? '',
      meaningId: entry.meaningId,
    });
  }
  const built = buildGlossIndex(entries);
  // Only cache once datasets are actually in (avoid caching an empty index).
  if (vocabularyList.length > 0) cachedGlossIndex = built;
  return built;
}

export function LessonBlocksRenderer({ blocks }: { blocks: LessonBlock[] }) {
  const showStrokeAttribution = blocksContainStrokeDiagram(blocks);
  return (
    <div className="space-y-3.5 sm:space-y-6">
      {blocks.map((block, idx) => (
        <section
          key={`${block.blockType}-${idx}`}
          className="theme-card p-3.5 sm:p-6 space-y-2.5 sm:space-y-4"
        >
          <h2 className="text-sm sm:text-base font-semibold text-[var(--color-primary)] tracking-tight theme-display">
            {block.title}
          </h2>
          <BlockBody block={block} />
        </section>
      ))}
      {showStrokeAttribution && (
        <StrokeOrderAttribution className="text-[11px] text-[var(--color-muted)]" />
      )}
    </div>
  );
}

interface SaveSentenceInput {
  word: string;
  reading?: string | null;
  meaningId: string;
}

function BlockBody({ block }: { block: LessonBlock }) {
  const location = useLocation();
  const params = useParams();
  const { services, bumpRevision, showToast } = useApp();
  // Keyed by the sentence text itself, not the row index: BlockBody instances
  // are reconciled by block position across lessons, so an index-keyed set
  // would leak "saved" state onto the next lesson's identical-shaped block.
  const [savedExamples, setSavedExamples] = useState<ReadonlySet<string>>(() => new Set());
  const payload = block.payload;

  const lessonId =
    params.lessonId ?? location.pathname.match(/\/lessons\/([^/]+)/)?.[1] ?? '';

  const markExampleSaved = (word: string) => {
    setSavedExamples((prev) => {
      const next = new Set(prev);
      next.add(word);
      return next;
    });
  };

  const handleSaveExample = (input: SaveSentenceInput) => {
    const word = input.word.trim();
    const meaningId = input.meaningId.trim();
    if (!word || !meaningId) return;

    // PersonalVocabService.create does not dedupe, so check first and
    // surface a duplicate as an info toast instead of creating a copy.
    const duplicate = services.personalVocab
      .listActive()
      .some((item) => item.word.trim() === word);
    if (duplicate) {
      markExampleSaved(word);
      showToast('Sudah ada di kosakata pribadi.', 'info');
      return;
    }

    try {
      services.personalVocab.create(
        {
          word,
          reading: input.reading?.trim() ? input.reading : null,
          meaningId,
          notes: lessonId
            ? `Pelajaran: ${lessons.find((l) => l.contentKey === lessonId)?.title ?? 'Pelajaran'}`
            : 'Pelajaran',
        },
        new Date().toISOString(),
      );
    } catch (err) {
      showToast(storageErrorMessage(err), 'error');
      return;
    }
    bumpRevision();
    markExampleSaved(word);
    showToast('Kalimat tersimpan di kosakata pribadi.', 'success');
  };

  const renderSaveExampleButton = (input: SaveSentenceInput) => {
    if (!input.word.trim() || !input.meaningId.trim()) return null;
    const saved = savedExamples.has(input.word.trim());
    return (
      <button
        type="button"
        aria-label={`Simpan kalimat: ${input.word.trim()}`}
        onClick={() => handleSaveExample(input)}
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
    );
  };

  if (
    block.blockType === 'objectives' ||
    block.blockType === 'important_notes' ||
    block.blockType === 'common_mistakes'
  ) {
    const items = Array.isArray(payload) ? payload : [];
    if (items.length === 0) {
      return (
        <p className="text-sm text-[var(--color-muted)]">
          Tidak ada catatan tambahan pada bagian ini.
        </p>
      );
    }
    return (
      <ul className="space-y-1.5 sm:space-y-2 text-[13px] sm:text-sm text-[var(--color-text)] list-disc pl-4 sm:pl-5 leading-relaxed">
        {items.map((item, i) => (
          <li key={i}>{String(item)}</li>
        ))}
      </ul>
    );
  }

  if (block.blockType === 'explanation' || block.blockType === 'summary') {
    const text = typeof payload === 'string' ? payload : JSON.stringify(payload);
    return (
      <div className="text-[13px] sm:text-base text-[var(--color-text)] leading-relaxed whitespace-pre-line">
        {text}
      </div>
    );
  }

  if (block.blockType === 'examples') {
    // Actual lesson data uses object rows ({char, word, reading, meaning_id}
    // for kana lessons, {japanese, reading, meaning_id} for sentences);
    // a plain string row is tolerated defensively (no meaning -> no button).
    const rawRows = Array.isArray(payload) ? payload : [];
    const rows: Array<Record<string, unknown>> = rawRows.map((item) =>
      typeof item === 'string'
        ? { japanese: item }
        : (item as Record<string, unknown>),
    );
    return (
      <div className="theme-divide">
        {rows.map((ex, i) => {
          if (typeof ex.word === 'string' && typeof ex.char === 'string') {
            return (
              <div
                key={i}
                className="py-3 first:pt-0 last:pb-0 flex items-baseline justify-between gap-3"
              >
                <div className="flex flex-wrap items-baseline gap-x-2.5 sm:gap-x-3 gap-y-1 min-w-0">
                  <span lang="ja" className="text-2xl font-medium text-[var(--color-primary)]">
                    {ex.char}
                  </span>
                  <RomajiText romaji={String(ex.romaji ?? '')} isContent />
                  <span className="text-[var(--color-muted)]">→</span>
                  <JapaneseText
                    text={String(ex.word)}
                    reading={ex.reading ? String(ex.reading) : null}
                    romaji={ex.word_romaji ? String(ex.word_romaji) : null}
                  />
                </div>
                <span className="flex flex-col items-end gap-1.5 shrink-0 max-w-[45%]">
                  <span className="text-sm text-[var(--color-text-secondary)] text-right">
                    {String(ex.meaning_id ?? '')}
                  </span>
                  {renderSaveExampleButton({
                    word: String(ex.word ?? ''),
                    reading: ex.reading ? String(ex.reading) : null,
                    meaningId: String(ex.meaning_id ?? ''),
                  })}
                </span>
              </div>
            );
          }
          return (
            <div key={i} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <JapaneseText
                  text={String(ex.japanese ?? ex.word ?? '')}
                  reading={ex.reading ? String(ex.reading) : null}
                  romaji={ex.romaji ? String(ex.romaji) : null}
                />
                <p className="text-sm text-[var(--color-text-secondary)]">
                  {String(ex.meaning_id ?? ex.translation_id ?? '')}
                </p>
              </div>
              <span className="flex flex-col items-end gap-1.5 shrink-0">
                <SpeechButton
                  speechId={`example-${i}-${String(ex.japanese ?? ex.word ?? '')}`}
                  text={String(ex.japanese ?? ex.word ?? '')}
                  size="xs"
                />
                {renderSaveExampleButton({
                  word: String(ex.japanese ?? ex.word ?? ''),
                  reading: ex.reading ? String(ex.reading) : null,
                  meaningId: String(ex.meaning_id ?? ex.translation_id ?? ''),
                })}
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  if (block.blockType === 'conjugation_table') {
    const rows = Array.isArray(payload) ? (payload as Array<Record<string, string>>) : [];
    return (
      <div className="overflow-x-auto -mx-1 px-1">
        <table className="w-full min-w-[540px] text-sm text-left border-collapse">
          <thead>
            <tr className="border-b theme-divider text-xs text-[var(--color-muted)] uppercase">
              <th className="py-2 pr-3 font-medium whitespace-nowrap">Kamus</th>
              <th className="py-2 pr-3 font-medium whitespace-nowrap">Grup</th>
              <th className="py-2 pr-3 font-medium whitespace-nowrap">Bentuk ます</th>
              <th className="py-2 pr-3 font-medium whitespace-nowrap">Bentuk て</th>
              <th className="py-2 pr-3 font-medium whitespace-nowrap">Bentuk ない</th>
              <th className="py-2 font-medium whitespace-nowrap">Arti</th>
            </tr>
          </thead>
          <tbody className="theme-divide">
            {rows.map((r, i) => (
              <tr key={i}>
                <td lang="ja" className="py-2.5 pr-3 text-base font-medium text-[var(--color-text)] whitespace-nowrap">
                  {r.dict}
                </td>
                <td className="py-2.5 pr-3 text-[var(--color-text-secondary)] whitespace-nowrap">{r.group}</td>
                <td lang="ja" className="py-2.5 pr-3 text-base whitespace-nowrap">{r.masu}</td>
                <td lang="ja" className="py-2.5 pr-3 text-base text-[var(--color-primary)] font-medium whitespace-nowrap">
                  {r.te}
                </td>
                <td lang="ja" className="py-2.5 pr-3 text-base whitespace-nowrap">{r.nai}</td>
                <td className="py-2.5 text-[var(--color-text-secondary)]">{r.meaning_id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (block.blockType === 'practice_set_links') {
    const links = Array.isArray(payload) ? (payload as Array<Record<string, string>>) : [];
    return (
      <div className="grid sm:grid-cols-2 gap-3">
        {links.map((lnk, i) => (
          <Link
            key={i}
            to={lnk.kind === 'simulation' ? `/simulator/${lnk.assessmentId}` : `/assessments/${lnk.assessmentId}/attempt`}
            state={{ from: location.pathname }}
            className="flex items-center justify-between p-4 theme-card-interactive"
          >
            <span className="text-sm font-medium text-[var(--color-text)]">
              {lnk.label}
            </span>
            <ArrowRight className="w-4 h-4 text-[var(--color-primary)]" />
          </Link>
        ))}
      </div>
    );
  }

  // main_material — payload shapes vary per block kind (kana/kanji/vocab/
  // grammar/passages) and are validated as JSON content upstream.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const items = Array.isArray(payload) ? (payload as Array<Record<string, any>>) : [];
  if (items.length === 0) {
    return (
      <p className="text-sm text-[var(--color-muted)]">
        Materi pokok lihat bagian penjelasan.
      </p>
    );
  }

  // Kana chars grid
  if ('char' in items[0] && 'script' in items[0]) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
        {items.map((ch, i) => {
          const kanaEntry =
            kanaList.find(
              (k) => k.kanaChar === String(ch.char) && k.script === String(ch.script),
            ) ?? kanaList.find((k) => k.kanaChar === String(ch.char));
          return (
            <div
              key={i}
              className="theme-card-subtle p-3 text-center"
            >
              <div lang="ja" className="text-3xl font-medium text-[var(--color-primary)]">
                {String(ch.char)}
              </div>
              <StrokeOrderDiagram
                char={String(ch.char)}
                className="w-20 h-20 sm:w-24 sm:h-24 mx-auto mt-1.5 text-[var(--color-text)]"
              />
              <div className="mt-1 text-sm font-medium text-[var(--color-text)]">
                {String(ch.romaji)}
              </div>
              {ch.strokeCount && (
                <div className="text-[11px] text-[var(--color-muted)] tabular-nums">
                  {ch.strokeCount} goresan
                </div>
              )}
              {kanaEntry && hasStrokeOrder(String(ch.char)) && (
                <Link
                  to={`/kana?script=${kanaEntry.script}&char=${encodeURIComponent(kanaEntry.contentKey)}&from=${encodeURIComponent(location.pathname)}&trace=1`}
                  className="inline-block mt-1 text-[11px] font-medium text-[var(--color-primary)] hover:underline"
                >
                  Latihan menulis
                </Link>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  // Kanji cards
  if ('kanji_id' in items[0]) {
    return (
      <div className="grid sm:grid-cols-2 gap-3">
        {items.map((k, i) => (
          <Link
            key={i}
            to={`/kanji/${k.kanji_id}`}
            className="flex items-start gap-4 p-4 theme-card-interactive"
          >
            <span lang="ja" className="text-4xl font-medium text-[var(--color-primary)] shrink-0">
              {String(k.char)}
            </span>
            <StrokeOrderDiagram
              char={String(k.char)}
              className="w-[72px] h-[72px] shrink-0 text-[var(--color-text)]"
            />
            <div className="min-w-0 space-y-1">
              <div className="font-medium text-[var(--color-text)]">
                {String(k.meaning_id)}
              </div>
              <div className="text-xs text-[var(--color-text-secondary)]">
                On: {Array.isArray(k.onyomi) && k.onyomi.length ? k.onyomi.join(', ') : '-'} · Kun:{' '}
                {Array.isArray(k.kunyomi) && k.kunyomi.length ? k.kunyomi.join(', ') : '-'}
              </div>
              <div className="text-xs text-[var(--color-muted)] tabular-nums">
                {k.stroke_count} goresan
              </div>
            </div>
          </Link>
        ))}
      </div>
    );
  }

  // Vocabulary items
  if ('vocab_id' in items[0] || ('word' in items[0] && 'meaning_id' in items[0])) {
    return (
      <div className="theme-divide">
        {items.map((v, i) => (
          <div key={i} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3">
            <div className="min-w-0 flex items-start gap-2.5">
              <SpeechButton
                speechId={`vocab-block-${i}-${String(v.word)}`}
                text={String(v.word)}
                size="xs"
                className="mt-0.5"
              />
              <JapaneseText
                text={String(v.word)}
                reading={v.reading ? String(v.reading) : null}
                romaji={v.romaji ? String(v.romaji) : null}
              />
            </div>
            <div className="text-left sm:text-right min-w-0">
              <div className="text-sm font-medium text-[var(--color-text)]">
                {String(v.meaning_id)}
              </div>
              {v.pos && <div className="text-xs text-[var(--color-muted)]">{String(v.pos)}</div>}
              {v.vocab_id && (
                <Link
                  to={`/vocabulary/${v.vocab_id}`}
                  className="text-xs font-medium text-[var(--color-primary)] hover:underline inline-block mt-0.5"
                >
                  Lihat detail →
                </Link>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Grammar items
  if ('grammar_id' in items[0]) {
    return (
      <div className="space-y-3">
        {items.map((g, i) => (
          <Link
            key={i}
            to={`/grammar/${g.grammar_id}`}
            className="block p-4 theme-card-interactive"
          >
            <div className="font-semibold text-[var(--color-primary)]">
              {String(g.name)}
            </div>
            <div lang="ja" className="text-base font-medium text-[var(--color-text)] mt-1">
              {String(g.structure)}
            </div>
            <div className="text-sm text-[var(--color-text-secondary)] mt-1">
              {String(g.function)}
            </div>
          </Link>
        ))}
      </div>
    );
  }

  // Passages / Listening scripts
  if ('lines' in items[0]) {
    return (
      <div className="space-y-4">
        {items.map((p, i) => (
          <PassageCard key={i} passage={p} index={i} />
        ))}
      </div>
    );
  }

  // Fallback structured items
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div
          key={i}
          className="p-3 theme-card-subtle text-sm"
        >
          <div className="font-medium text-[var(--color-text)]">
            {String(it.item ?? it.topic ?? it.word ?? JSON.stringify(it))}
          </div>
          {it.desc && (
            <div className="text-[var(--color-text-secondary)] mt-0.5">{String(it.desc)}</div>
          )}
        </div>
      ))}
    </div>
  );
}

interface ActiveGloss {
  lineIndex: number;
  segmentKey: string;
  word: string;
  reading: string;
  meaningId: string;
}

/**
 * JapaneseText layout (main text + optional reading/romaji subline) with
 * dictionary-glossed runs rendered as text-styled buttons. Lines without
 * any gloss keep using JapaneseText unchanged in the parent.
 */
function GlossedJapaneseText({
  text,
  reading,
  romaji,
  hideRomaji = false,
  segments,
  activeSegmentKey,
  onToggleGloss,
  panelId,
}: {
  text: string;
  reading?: string | null;
  romaji?: string | null;
  hideRomaji?: boolean;
  segments: GlossSegment[];
  activeSegmentKey: string | null;
  onToggleGloss: (segment: GlossSegment, segmentIndex: number) => void;
  panelId?: string;
}) {
  const { settings } = useApp();
  const showReading = settings.showReadingLine && Boolean(reading) && reading !== text;
  const showRomajiLine =
    settings.showRomaji && settings.romajiMode !== 'never' && !hideRomaji && Boolean(romaji);
  const showFurigana = settings.showFurigana;

  return (
    <span className="inline-flex flex-col gap-0.5">
      <span lang="ja" className="text-lg font-medium text-[var(--color-text)]">
        {segments.map((segment, si) => {
          if (!segment.gloss) {
            return <span key={si}>{segment.text}</span>;
          }
          const segmentKey = String(si);
          const isActive = activeSegmentKey === segmentKey;
          const furigana =
            showFurigana && segment.gloss.reading && segment.gloss.reading !== segment.text
              ? segment.gloss.reading
              : null;
          return (
            <button
              key={si}
              type="button"
              data-gloss-surface={segment.gloss.word}
              aria-label={`Arti kata ${segment.gloss.word}`}
              aria-expanded={isActive}
              aria-controls={isActive ? panelId : undefined}
              onClick={() => onToggleGloss(segment, si)}
              className="bg-transparent p-0 font-[inherit] text-[inherit] cursor-pointer underline decoration-dotted decoration-[var(--color-muted)] underline-offset-4 hover:text-[var(--color-primary)]"
            >
              {furigana ? (
                <ruby>
                  {segment.text}
                  {/* Hidden from AT: the whole-line reading below already announces it. */}
                  <rt aria-hidden="true">{furigana}</rt>
                </ruby>
              ) : (
                segment.text
              )}
            </button>
          );
        })}
      </span>
      {(showReading || showRomajiLine) && (
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {showReading && (
            <span lang="ja" className="text-xs text-[var(--color-text-secondary)]">
              {reading}
            </span>
          )}
          {showReading && showRomajiLine && (
            <span className="text-xs text-[var(--color-muted)]" aria-hidden="true">
              ·
            </span>
          )}
          {showRomajiLine && (
            <span className="text-xs text-[var(--color-muted)]">{romaji}</span>
          )}
        </span>
      )}
    </span>
  );
}

function PassageCard({
  passage: p,
  index,
}: {
  // Lesson payload passages are untyped JSON from content authoring.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  passage: Record<string, any>;
  index: number;
}) {
  // One active gloss at a time within this passage block.
  const [activeGloss, setActiveGloss] = useState<ActiveGloss | null>(null);
  const [scriptVisible, setScriptVisible] = useState(true);
  const glossPanelId = `${useId().replace(/[^a-zA-Z0-9_-]/g, '')}-gloss-panel`;

  const passageLines = (p.lines as Array<Record<string, string | null>>) ?? [];
  const segments = parseListeningSegments({
    ttsScript: p.tts_script,
    lines: passageLines,
  });
  const passageKey = `lesson-passage-${String(p.id ?? index)}`;
  const isListeningPassage = Boolean(p.audio_path) || p.audio_status === 'script_only';
  // Glossing applies to reading passages only; listening scripts render as before.
  const glossEnabled = String(p.id ?? '').startsWith('RDG-');
  const { settings } = useApp();
  const hideRomaji = settings.romajiMode === 'auto' && String(p.level ?? '') === 'L3';

  const toggleGloss = (lineIndex: number, segment: GlossSegment, segmentIndex: number) => {
    const gloss = segment.gloss;
    if (!gloss) return;
    const segmentKey = `${lineIndex}:${segmentIndex}`;
    setActiveGloss((current) =>
      current?.segmentKey === segmentKey
        ? null
        : {
            lineIndex,
            segmentKey,
            word: gloss.word,
            reading: gloss.reading,
            meaningId: gloss.meaningId,
          }
    );
  };

  return (
    <div className="theme-card-subtle p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--color-text)] flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-[var(--color-primary)] shrink-0" />
          <span>{String(p.title)}</span>
        </h3>
        {!p.audio_path && p.audio_status !== 'script_only' && segments.length > 0 && (
          <SpeechButton
            speechId={passageKey}
            text={passageLines.map((l) => String(l.japanese ?? '')).join('。')}
            size="xs"
            label="Dengarkan Teks"
          />
        )}
      </div>

      {p.audio_path && segments.length > 0 && (
        <ListeningAudioPlayer
          speechId={passageKey}
          segments={segments}
          audioPath={String(p.audio_path)}
          compact
          showScriptToggle
          scriptVisible={scriptVisible}
          onToggleScript={() => setScriptVisible((v) => !v)}
        />
      )}
      {!p.audio_path && p.audio_status === 'script_only' && segments.length > 0 && (
        <ListeningAudioPlayer
          speechId={passageKey}
          segments={segments}
          compact
          showScriptToggle
          scriptVisible={scriptVisible}
          onToggleScript={() => setScriptVisible((v) => !v)}
        />
      )}

      {(!isListeningPassage || scriptVisible) && (
      <div className="space-y-2.5">
        {passageLines.map((line, li) => {
          const japanese = String(line.japanese ?? '');
          const glossSegments = glossEnabled ? segmentGloss(japanese, getGlossIndex()) : [];
          const hasGloss = glossSegments.some((s) => s.gloss);
          const lineActiveGloss =
            activeGloss?.lineIndex === li ? activeGloss : null;

          return (
            <div key={li} className="space-y-1">
              {line.speaker && (
                <span className="text-xs font-semibold text-[var(--color-primary)] mr-2">
                  {line.speaker}:
                </span>
              )}
              {hasGloss ? (
                <GlossedJapaneseText
                  text={japanese}
                  reading={line.reading}
                  romaji={line.romaji}
                  hideRomaji={hideRomaji}
                  segments={glossSegments}
                  activeSegmentKey={
                    lineActiveGloss
                      ? lineActiveGloss.segmentKey.slice(
                          `${li}:`.length
                        )
                      : null
                  }
                  onToggleGloss={(segment, si) => toggleGloss(li, segment, si)}
                  panelId={glossPanelId}
                />
              ) : (
                <JapaneseText
                  text={japanese}
                  reading={line.reading}
                  romaji={line.romaji}
                  hideRomaji={hideRomaji}
                />
              )}
              {lineActiveGloss && (
                <p
                  id={glossPanelId}
                  data-gloss-panel="true"
                  className="text-sm text-[var(--color-text-secondary)] border-l-2 border-[var(--color-primary)] pl-2"
                >
                  <span lang="ja">{lineActiveGloss.word}</span>
                  {lineActiveGloss.reading && (
                    <span lang="ja"> ({lineActiveGloss.reading})</span>
                  )}
                  {' — '}
                  {lineActiveGloss.meaningId}
                </p>
              )}
              <p className="text-sm text-[var(--color-text-secondary)]">
                {String(line.translationId ?? '')}
              </p>
            </div>
          );
        })}
      </div>
      )}
    </div>
  );
}
