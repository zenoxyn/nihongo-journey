import { CheckCircle2, Eye, RotateCcw, XCircle } from 'lucide-react';
import { useRef, useState } from 'react';
import { JapaneseText } from '@/src/components/JapaneseText';
import { ListeningAudioPlayer, useSpeechPlayer } from '@/src/components/SpeechPlayer';
import { getPassageById } from '@/src/content/contentRegistry';
import { useApp } from '@/src/context/AppContext';
import { parseListeningSegments } from '@/src/services';
import type { AttemptResponse } from '@/src/types/user';

interface QuestionPresenterProps {
  item: AttemptResponse;
  revealFeedback: boolean;
  disabled: boolean;
  onAnswer: (response: unknown) => void;
}

export function QuestionPresenter({
  item,
  revealFeedback,
  disabled,
  onAnswer,
}: QuestionPresenterProps) {
  const { settings, showToast } = useApp();
  const snap = item.questionSnapshot;
  const [flashcardFlipped, setFlashcardFlipped] = useState(false);
  const savedTypingText = typeof item.response === 'string' ? item.response : '';
  const [typingInput, setTypingInput] = useState<string>(savedTypingText);
  const [emptySubmitAttempted, setEmptySubmitAttempted] = useState(false);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [tempShowRomaji, setTempShowRomaji] = useState(false);
  const [showListeningScript, setShowListeningScript] = useState(false);
  const { supported: speechSupported } = useSpeechPlayer();

  const hasSavedTyping = savedTypingText.trim().length > 0;
  const isTypingSynced = hasSavedTyping && typingInput.trim() === savedTypingText.trim();
  const hasUnsavedTypingChanges = hasSavedTyping && !isTypingSynced;

  const passage = snap.passageId ? getPassageById(snap.passageId) : undefined;
  const inlineContext =
    snap.context && typeof snap.context === 'object'
      ? (snap.context as Record<string, unknown>)
      : null;

  const isListening = snap.questionType === 'listening_comprehension';
  const listeningSegments = isListening
    ? passage
      ? parseListeningSegments({ ttsScript: passage.ttsScript, lines: passage.lines })
      : inlineContext
        ? parseListeningSegments({
            ttsScript: inlineContext.ttsScript,
            script: inlineContext.script ? String(inlineContext.script) : null,
            japanese: inlineContext.japanese ? String(inlineContext.japanese) : null,
          })
        : []
    : [];
  const showContextScript = !isListening || revealFeedback || !speechSupported || showListeningScript;

  const choiceList: string[] =
    item.presentedOptions && item.presentedOptions.length > 0
      ? item.presentedOptions
      : Array.isArray(snap.options)
        ? snap.options.map(String)
        : [];

  // Keep the radiogroup label concise; very long prompts are already rendered
  // as visible text immediately above the choices.
  const choiceGroupLabel =
    snap.prompt && snap.prompt.length <= 200
      ? `Pilihan jawaban: ${snap.prompt}`
      : 'Pilihan jawaban';

  return (
    <div className="theme-card p-3.5 sm:p-4 space-y-3 sm:space-y-4">
      {/* Header metadata */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs text-[var(--color-muted)]">
        <span className="font-medium uppercase tracking-wider">
          Soal #{item.position} · {formatQuestionTypeLabel(snap.questionType)}
        </span>
        {snap.romajiIsContent && (
          <span className="text-[var(--color-text-secondary)]">Romaji adalah materi soal ini</span>
        )}
      </div>

      {/* Browser Text-to-Speech Listening Player */}
      {isListening && listeningSegments.length > 0 && (
        <ListeningAudioPlayer
          speechId={`question-${item.id}`}
          segments={listeningSegments}
          audioPath={passage?.audioPath ?? undefined}
          showScriptToggle={!revealFeedback && speechSupported}
          scriptVisible={showListeningScript}
          onToggleScript={() => setShowListeningScript((v) => !v)}
        />
      )}

      {/* Linked passage or inline context */}
      {passage && showContextScript && (
        <div className="p-3 theme-card-subtle space-y-2.5 max-h-44 sm:max-h-56 overflow-y-auto">
          <div className="text-xs font-semibold text-[var(--color-primary)]">
            {passage.title}
          </div>
          {passage.lines.map((ln, idx) => (
            <div key={idx} className="space-y-1">
              {ln.speaker && (
                <span className="text-xs font-semibold text-[var(--color-primary)] mr-1.5">
                  {ln.speaker}:
                </span>
              )}
              <JapaneseText
                text={ln.japanese}
                reading={ln.reading}
                romaji={ln.romaji}
                romajiIsContent={snap.romajiIsContent && !tempShowRomaji}
              />
            </div>
          ))}
        </div>
      )}

      {!passage && inlineContext && showContextScript && (
        <div className="p-3 theme-card-subtle space-y-2 max-h-44 sm:max-h-56 overflow-y-auto">
          {Boolean(inlineContext.title) && (
            <div className="text-xs font-semibold text-[var(--color-primary)]">
              {String(inlineContext.title)}
            </div>
          )}
          <JapaneseText
            text={String(inlineContext.japanese ?? inlineContext.script ?? '')}
            reading={inlineContext.reading ? String(inlineContext.reading) : null}
            romaji={inlineContext.romaji ? String(inlineContext.romaji) : null}
            romajiIsContent={snap.romajiIsContent && !tempShowRomaji}
          />
          {!settings.showRomaji && Boolean(inlineContext.romaji) && (
            <button
              type="button"
              onClick={() => setTempShowRomaji((v) => !v)}
              className="text-xs text-[var(--color-primary)] hover:underline"
            >
              {tempShowRomaji ? 'Sembunyikan romaji bantuan' : 'Tampilkan romaji sementara'}
            </button>
          )}
        </div>
      )}

      {/* Prompt */}
      <div className="text-sm sm:text-base font-medium text-[var(--color-text)] leading-snug sm:leading-snug">
        {snap.prompt}
      </div>

      {/* Type-specific interaction */}
      {snap.questionType === 'flashcard' && (
        <div className="space-y-3">
          <div className="text-xs text-[var(--color-muted)]">
            Kartu belajar — tidak dihitung ke skor asesmen.
          </div>
          {!flashcardFlipped ? (
            <button
              type="button"
              onClick={() => setFlashcardFlipped(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 theme-btn-primary text-sm font-medium"
            >
              <Eye className="w-4 h-4" />
              Lihat Jawaban Kartu
            </button>
          ) : (
            <div className="p-4 theme-card-subtle space-y-1.5">
              <div className="text-base font-semibold text-[var(--color-primary)]">
                {String(snap.correctAnswer)}
              </div>
              <p className="text-sm text-[var(--color-text-secondary)]">{snap.explanation}</p>
            </div>
          )}
        </div>
      )}

      {snap.questionType === 'true_false' && (
        <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Pilihan benar atau salah">
          {[
            { value: 'true', label: 'Benar' },
            { value: 'false', label: 'Salah' },
          ].map((opt) => {
            const selected = item.response === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={disabled}
                onClick={() => onAnswer(opt.value)}
                className={`p-3.5 rounded-lg border text-sm font-medium text-center transition-colors ${
                  selected
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] text-[var(--color-text)]'
                } disabled:opacity-60`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      {snap.questionType === 'typing_answer' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (disabled) return;
            if (!typingInput.trim()) {
              setEmptySubmitAttempted(true);
              return;
            }
            setEmptySubmitAttempted(false);
            onAnswer(typingInput);
            showToast('Jawaban berhasil disimpan.', 'success');
          }}
          className="space-y-2.5"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={typingInput}
              disabled={disabled}
              onChange={(e) => {
                setTypingInput(e.target.value);
                if (emptySubmitAttempted) setEmptySubmitAttempted(false);
              }}
              onBlur={() => {
                if (!disabled && typingInput.trim() && typingInput.trim() !== savedTypingText.trim()) {
                  onAnswer(typingInput);
                }
              }}
              placeholder="Ketik jawaban Anda di sini..."
              aria-label="Ketik jawaban Anda"
              className="flex-1 px-3.5 py-2.5 theme-input text-base"
            />
            {!disabled && (
              <button
                type="submit"
                data-testid="typing-save-btn"
                className={`inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium whitespace-nowrap ${
                  isTypingSynced
                    ? 'theme-banner-success rounded-lg px-4 py-2.5 font-semibold'
                    : 'theme-btn-primary'
                }`}
              >
                {isTypingSynced && <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
                <span>{isTypingSynced ? 'Jawaban Tersimpan' : 'Simpan Jawaban'}</span>
              </button>
            )}
          </div>

          {!disabled && isTypingSynced && (
            <div
              role="status"
              data-testid="typing-saved-status"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-success)]"
            >
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                Jawaban tersimpan: &ldquo;{savedTypingText}&rdquo;
              </span>
            </div>
          )}

          {!disabled && hasUnsavedTypingChanges && (
            <div
              role="status"
              data-testid="typing-unsaved-status"
              className="text-xs font-medium text-[var(--color-warning)]"
            >
              Perubahan belum disimpan — klik &ldquo;Simpan Jawaban&rdquo; untuk menyimpan.
            </div>
          )}

          {!disabled && emptySubmitAttempted && !typingInput.trim() && (
            <div role="alert" className="text-xs font-medium text-[var(--color-danger)]">
              Ketik jawaban terlebih dahulu sebelum menyimpan.
            </div>
          )}

          <p className="text-xs text-[var(--color-muted)]">
            Huruf besar/kecil dan vokal panjang (ō atau o) otomatis dinormalisasi.
          </p>
        </form>
      )}

      {snap.questionType === 'matching' && (
        <MatchingWidget
          options={snap.options as { left: string[]; right: string[] }}
          presentedRight={item.presentedOptions}
          value={(item.response as Record<string, string>) ?? {}}
          selectedLeft={selectedLeft}
          setSelectedLeft={setSelectedLeft}
          disabled={disabled}
          onChange={onAnswer}
        />
      )}

      {snap.questionType === 'sentence_arrangement' && (
        <SentenceArrangementWidget
          tokens={choiceList}
          value={Array.isArray(item.response) ? item.response.map(String) : []}
          disabled={disabled}
          onChange={onAnswer}
        />
      )}

      {![
        'flashcard',
        'true_false',
        'typing_answer',
        'matching',
        'sentence_arrangement',
      ].includes(snap.questionType) && (
        <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label={choiceGroupLabel}>
          {choiceList.map((opt, idx) => {
            const selected = item.response === opt;
            const isAnswerKey = revealFeedback && String(snap.correctAnswer) === opt;
            return (
              <button
                key={`${opt}-${idx}`}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={disabled}
                onClick={() => onAnswer(opt)}
                className={`w-full min-w-0 flex items-center gap-2.5 sm:gap-3 p-2.5 sm:p-3 rounded-lg border text-left transition-colors ${
                  isAnswerKey
                    ? 'theme-banner-success'
                    : selected
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-primary)] text-[var(--color-text)]'
                } disabled:cursor-default`}
              >
                <span className="w-6 h-6 rounded-md border border-current flex items-center justify-center text-xs font-semibold shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <span lang="ja" className="text-sm sm:text-base leading-snug">
                  {opt}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Feedback Banner */}
      {revealFeedback && snap.questionType !== 'flashcard' && (
        <div
          className={`p-4 text-sm space-y-1.5 ${
            item.isCorrect ? 'theme-banner-success' : 'theme-banner-danger'
          }`}
        >
          <div className="font-semibold flex items-center gap-2">
            {item.isCorrect ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                Jawaban Benar
              </>
            ) : (
              <>
                <XCircle className="w-4 h-4" />
                {item.response === null ? 'Belum Dijawab' : 'Belum Tepat'}
              </>
            )}
          </div>
          <div>
            <span className="font-medium">Kunci jawaban: </span>
            <span lang="ja">{formatAnswerKey(snap.correctAnswer)}</span>
          </div>
          <p className="text-[var(--color-text)] opacity-90">{snap.explanation}</p>
        </div>
      )}
    </div>
  );
}

function MatchingWidget({
  options,
  presentedRight,
  value,
  selectedLeft,
  setSelectedLeft,
  disabled,
  onChange,
}: {
  options: { left: string[]; right: string[] };
  presentedRight: string[] | null;
  value: Record<string, string>;
  selectedLeft: string | null;
  setSelectedLeft: (val: string | null) => void;
  disabled: boolean;
  onChange: (next: Record<string, string>) => void;
}) {
  const leftItems = options?.left ?? [];
  const rightItems = presentedRight && presentedRight.length > 0 ? presentedRight : options?.right ?? [];
  const usedRight = new Set(Object.values(value));
  const pairedCount = leftItems.filter((l) => Boolean(value[l])).length;
  const totalPairs = leftItems.length;

  const leftButtonRefs = useRef(new Map<string, HTMLButtonElement | null>());
  const summaryRef = useRef<HTMLSpanElement | null>(null);

  // After a pair is placed the right-hand button stays in the DOM, so move
  // keyboard focus on to the next unpaired left item; when none remain,
  // focus the "Terpasang x / y" summary (a live region) instead.
  const focusNextUnpaired = (next: Record<string, string>) => {
    requestAnimationFrame(() => {
      const nextLeft = leftItems.find((l) => !next[l]);
      if (nextLeft) {
        leftButtonRefs.current.get(nextLeft)?.focus();
      } else {
        summaryRef.current?.focus();
      }
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-muted)]">
        <span>Pilih satu item di kolom kiri, lalu klik pasangannya di kolom kanan.</span>
        {totalPairs > 0 && (
          <span
            ref={summaryRef}
            tabIndex={-1}
            aria-live="polite"
            aria-atomic="true"
            className="font-medium tabular-nums text-[var(--color-text-secondary)]"
          >
            Terpasang {pairedCount} / {totalPairs}
          </span>
        )}
      </div>
      <div className="grid sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          {leftItems.map((l) => {
            const paired = value[l];
            const isSelected = selectedLeft === l;
            return (
              <button
                key={l}
                ref={(el) => {
                  if (el) leftButtonRefs.current.set(l, el);
                  else leftButtonRefs.current.delete(l);
                }}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                aria-label={
                  paired ? `${l}, sudah terpasang dengan ${paired}` : `${l}, belum terpasang`
                }
                onClick={() => setSelectedLeft(isSelected ? null : l)}
                className={`w-full flex items-center justify-between p-3 rounded-lg border text-sm ${
                  isSelected
                    ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] font-semibold'
                    : paired
                      ? 'border-[var(--color-primary)]/40 bg-[var(--color-surface-subtle)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                }`}
              >
                <span lang="ja" className="text-lg font-medium">
                  {l}
                </span>
                <span className="text-xs text-[var(--color-primary)] font-medium">
                  {paired ? `→ ${paired}` : 'Pilih'}
                </span>
              </button>
            );
          })}
        </div>
        <div className="space-y-2">
          {rightItems.map((r) => {
            const isUsed = usedRight.has(r);
            return (
              <button
                key={r}
                type="button"
                disabled={disabled || !selectedLeft}
                aria-label={isUsed ? `${r}, sudah terpasang` : undefined}
                onClick={() => {
                  if (!selectedLeft) return;
                  const next = { ...value, [selectedLeft]: r };
                  onChange(next);
                  setSelectedLeft(null);
                  focusNextUnpaired(next);
                }}
                className={`w-full p-3 rounded-lg border text-sm text-left ${
                  selectedLeft
                    ? 'border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)] cursor-pointer'
                    : isUsed
                      ? 'border-[var(--color-border)] bg-[var(--color-surface-subtle)] text-[var(--color-muted)]'
                      : 'border-[var(--color-border)] bg-[var(--color-surface)]'
                } disabled:cursor-default`}
              >
                {r}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        {!disabled && pairedCount > 0 && pairedCount < totalPairs && (
          <span className="text-xs text-[var(--color-muted)]" data-testid="matching-incomplete-hint">
            Lengkapi seluruh {totalPairs} pasangan untuk menyelesaikan soal ini.
          </span>
        )}
        {!disabled && Object.keys(value).length > 0 && (
          <button
            type="button"
            onClick={() => {
              onChange({});
              setSelectedLeft(null);
              // The reset button unmounts once the value is empty; move
              // focus to the first (now unpaired) left item.
              focusNextUnpaired({});
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset pasangan
          </button>
        )}
      </div>
    </div>
  );
}

function SentenceArrangementWidget({
  tokens,
  value,
  disabled,
  onChange,
}: {
  tokens: string[];
  value: string[];
  disabled: boolean;
  onChange: (next: string[]) => void;
}) {
  const remaining = [...tokens];
  for (const chosen of value) {
    const idx = remaining.indexOf(chosen);
    if (idx !== -1) remaining.splice(idx, 1);
  }

  const answerAreaRef = useRef<HTMLDivElement | null>(null);
  const remainingRefs = useRef(new Map<number, HTMLButtonElement | null>());

  const focusAnswerArea = () => {
    requestAnimationFrame(() => answerAreaRef.current?.focus());
  };

  // The clicked token leaves the remaining list, so move focus to the token
  // that takes its place (or the previous one / the answer area if it was last).
  const focusNextRemaining = (clickedIndex: number) => {
    requestAnimationFrame(() => {
      const target =
        remainingRefs.current.get(clickedIndex) ??
        remainingRefs.current.get(clickedIndex - 1) ??
        remainingRefs.current.get(0);
      if (target) target.focus();
      else answerAreaRef.current?.focus();
    });
  };

  return (
    <div className="space-y-3">
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {value.length === 0
          ? 'Belum ada token yang disusun.'
          : `Susunan saat ini, ${value.length} token: ${value.join(' ')}`}
      </span>
      <div
        ref={answerAreaRef}
        tabIndex={-1}
        aria-label="Area susunan jawaban"
        className="min-h-[56px] p-3 rounded-lg border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface-subtle)] flex flex-wrap gap-2 items-center"
      >
        {value.length === 0 ? (
          <span className="text-xs text-[var(--color-muted)]">
            Klik potongan kata di bawah sesuai urutan kalimat yang benar.
          </span>
        ) : (
          value.map((tok, i) => (
            <button
              key={`${tok}-${i}`}
              type="button"
              disabled={disabled}
              aria-label={`Hapus token ${tok} dari posisi ${i + 1}`}
              onClick={() => {
                onChange(value.filter((_, idx) => idx !== i));
                // This button unmounts on removal; focus the answer area.
                focusAnswerArea();
              }}
              lang="ja"
              className="px-3 py-1.5 theme-btn-primary text-base font-medium disabled:opacity-90"
            >
              {tok}
            </button>
          ))
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {remaining.map((tok, i) => (
          <button
            key={`${tok}-${i}`}
            ref={(el) => {
              if (el) remainingRefs.current.set(i, el);
              else remainingRefs.current.delete(i);
            }}
            type="button"
            disabled={disabled}
            aria-label={`Tambahkan token ${tok} ke susunan`}
            onClick={() => {
              onChange([...value, tok]);
              focusNextRemaining(i);
            }}
            lang="ja"
            className="px-3 py-1.5 theme-btn-secondary text-base disabled:opacity-50"
          >
            {tok}
          </button>
        ))}
      </div>

      {!disabled && value.length > 0 && (
        <button
          type="button"
          onClick={() => {
            onChange([]);
            // This button unmounts once the answer is empty.
            focusAnswerArea();
          }}
          className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Ulangi susunan
        </button>
      )}
    </div>
  );
}

function formatAnswerKey(ans: unknown): string {
  if (ans === 'true') return 'Benar';
  if (ans === 'false') return 'Salah';
  if (Array.isArray(ans)) return ans.join(' ');
  if (typeof ans === 'object' && ans !== null) {
    return Object.entries(ans as Record<string, unknown>)
      .map(([k, v]) => `${k} → ${String(v)}`)
      .join(', ');
  }
  return String(ans ?? '');
}

function formatQuestionTypeLabel(t: string): string {
  const map: Record<string, string> = {
    multiple_choice: 'Pilihan Ganda',
    true_false: 'Benar / Salah',
    matching: 'Menjodohkan',
    flashcard: 'Kartu Belajar',
    typing_answer: 'Ketik Jawaban',
    fill_in_blank: 'Isi Rumpang',
    sentence_arrangement: 'Susun Kalimat',
    reading_comprehension: 'Pemahaman Bacaan',
    listening_comprehension: 'Menyimak (Audio TTS)',
    character_recognition: 'Pengenalan Karakter',
    vocabulary_recall: 'Ingatan Kosakata',
    reading: 'Cara Baca',
  };
  return map[t] ?? t;
}
