import { Eye, EyeOff, Square, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  SPEECH_RATE_OPTIONS,
  speechController,
  type SpeechSegment,
  type SpeechState,
} from '@/src/services';

export function useSpeechPlayer() {
  const [state, setState] = useState<SpeechState>(() => speechController.getState());

  useEffect(() => {
    setState(speechController.getState());
    return speechController.subscribe(setState);
  }, []);

  return {
    ...state,
    speakText: (id: string, text: string) => speechController.speakText(id, text),
    speakSegments: (id: string, segments: SpeechSegment[]) =>
      speechController.speakSegments(id, segments),
    setRate: (rate: number) => speechController.setRate(rate),
    stop: () => speechController.stop(),
  };
}

interface SpeechButtonProps {
  speechId: string;
  text: string;
  label?: string;
  /** Overrides the default aria-label (which speaks the text) — for dictation-style prompts where the answer must not leak to assistive tech. */
  accessibleLabel?: string;
  stopPropagation?: boolean;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

export function SpeechButton({
  speechId,
  text,
  label,
  accessibleLabel,
  stopPropagation = false,
  size = 'sm',
  className = '',
}: SpeechButtonProps) {
  const { status, activeId, supported, hasJapaneseVoice, error, speakText, stop } =
    useSpeechPlayer();
  const isThisPlaying = status === 'playing' && activeId === speechId;
  const thisError = error?.id === speechId ? error : null;
  const trimmed = text.trim();

  if (!trimmed) return null;

  const sizeClass =
    size === 'xs'
      ? 'px-2 py-1 text-[11px]'
      : size === 'md'
        ? 'px-3.5 py-2 text-xs'
        : 'px-2.5 py-1.5 text-xs';

  return (
    <button
      type="button"
      disabled={!supported}
      aria-label={
        isThisPlaying ? 'Hentikan audio' : (accessibleLabel ?? `Dengarkan pelafalan: ${trimmed}`)
      }
      aria-pressed={isThisPlaying}
      title={
        !supported
          ? 'Browser ini tidak mendukung Text-to-Speech'
          : isThisPlaying
            ? 'Hentikan audio'
            : thisError
              ? thisError.message
              : !hasJapaneseVoice
                ? 'Suara bahasa Jepang tidak ditemukan di perangkat ini — pelafalan mungkin tidak akurat'
                : 'Putar pelafalan (Text-to-Speech)'
      }
      data-testid={`tts-btn-${speechId}`}
      onClick={(e) => {
        if (stopPropagation) {
          e.preventDefault();
          e.stopPropagation();
        }
        if (isThisPlaying) {
          stop();
        } else {
          speakText(speechId, trimmed);
        }
      }}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors shrink-0 disabled:opacity-45 disabled:cursor-not-allowed ${sizeClass} ${
        isThisPlaying
          ? 'border-[var(--color-primary)] bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
          : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-primary)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]'
      } ${className}`}
    >
      {isThisPlaying ? (
        <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
      ) : (
        <Volume2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      {label && <span>{isThisPlaying ? 'Hentikan' : label}</span>}
    </button>
  );
}

interface ListeningAudioPlayerProps {
  speechId: string;
  segments: SpeechSegment[];
  /** Pre-generated MP3 (public/audio/...). When present it is the primary
   * source and TTS below is only the fallback after a load error. */
  audioPath?: string | null;
  showScriptToggle?: boolean;
  scriptVisible?: boolean;
  onToggleScript?: () => void;
  compact?: boolean;
}

export function ListeningAudioPlayer({
  speechId,
  segments,
  audioPath,
  showScriptToggle = false,
  scriptVisible = false,
  onToggleScript,
  compact = false,
}: ListeningAudioPlayerProps) {
  const {
    status,
    activeId,
    activeSegmentIndex,
    totalSegments,
    rate,
    supported,
    hasJapaneseVoice,
    error,
    speakSegments,
    setRate,
    stop,
  } = useSpeechPlayer();

  const isThisPlaying = status === 'playing' && activeId === speechId;
  const thisError = error?.id === speechId ? error : null;
  const [audioError, setAudioError] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // MP3 speed is local per player instance (initialized from the shared
  // controller rate); the TTS branch below still uses the shared rate.
  const [mp3Rate, setMp3Rate] = useState(rate);

  useEffect(() => {
    if (audioRef.current) audioRef.current.playbackRate = mp3Rate;
  }, [mp3Rate]);

  useEffect(() => {
    return () => {
      const current = speechController.getState();
      if (current.status === 'playing' && current.activeId === speechId) {
        speechController.stop();
      }
    };
  }, [speechId]);

  // Pre-generated audio is primary: consistent neural voice on every
  // device and works in browsers without a Japanese TTS voice. TTS
  // remains the fallback below if the file fails to load.
  if (audioPath && !audioError) {
    return (
      <div
        className={`rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] ${
          compact ? 'p-3' : 'p-3.5'
        } space-y-2.5`}
        data-testid={`listening-player-${speechId}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-text)]">
            <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            Audio Rekaman
          </span>
          {showScriptToggle && onToggleScript && (
            <button
              type="button"
              onClick={onToggleScript}
              data-testid={`toggle-script-btn-${speechId}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 theme-btn-secondary text-xs font-medium whitespace-nowrap"
            >
              {scriptVisible ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sembunyikan Naskah</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tampilkan Naskah</span>
                </>
              )}
            </button>
          )}
        </div>
        <audio
          ref={audioRef}
          controls
          preload="metadata"
          src={audioPath}
          data-testid={`listening-audio-${speechId}`}
          onError={() => setAudioError(true)}
          onLoadedMetadata={(e) => {
            e.currentTarget.playbackRate = mp3Rate;
          }}
          className="w-full"
        />
        <div
          role="group"
          aria-label="Kecepatan audio rekaman"
          data-testid={`listening-speed-${speechId}`}
          className="inline-flex items-center gap-1"
        >
          <span className="text-[11px] font-medium text-[var(--color-muted)] mr-0.5">Kecepatan</span>
          {SPEECH_RATE_OPTIONS.map((opt) => {
            const active = Math.abs(mp3Rate - opt.value) < 0.01;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setMp3Rate(opt.value);
                  if (audioRef.current) audioRef.current.playbackRate = opt.value;
                }}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold tabular-nums border transition-colors ${
                  active
                    ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)] border-[var(--color-primary)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (!supported) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 theme-banner-warning text-xs">
        <span className="inline-flex items-center gap-2">
          <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Browser Anda tidak mendukung Text-to-Speech — gunakan naskah di bawah.</span>
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] ${
        compact ? 'p-3' : 'p-3.5'
      } space-y-2.5`}
      data-testid={`listening-player-${speechId}`}
    >
      {thisError && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 p-2.5 theme-banner-danger text-xs"
        >
          <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{thisError.message}</span>
        </div>
      )}
      {!hasJapaneseVoice && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 theme-banner-warning text-xs">
          <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            Suara bahasa Jepang tidak ditemukan di perangkat ini. Audio dapat terdengar dengan
            suara lain — gunakan naskah untuk teks persisnya.
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={segments.length === 0}
            onClick={() => {
              if (isThisPlaying) {
                stop();
              } else {
                speakSegments(speechId, segments);
              }
            }}
            data-testid={`listening-play-btn-${speechId}`}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap disabled:opacity-45 ${
              isThisPlaying
                ? 'theme-btn-danger'
                : 'theme-btn-primary'
            }`}
          >
            {isThisPlaying ? (
              <>
                <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
                <span>
                  Hentikan
                  {totalSegments > 1 && activeSegmentIndex >= 0
                    ? ` (${activeSegmentIndex + 1}/${totalSegments})`
                    : ''}
                </span>
              </>
            ) : (
              <>
                <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Putar Audio (TTS)</span>
              </>
            )}
          </button>

          {/* Speed selector */}
          <div
            role="group"
            aria-label="Kecepatan suara"
            className="inline-flex items-center p-0.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]"
          >
            {SPEECH_RATE_OPTIONS.map((opt) => {
              const active = Math.abs(rate - opt.value) < 0.01;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setRate(opt.value);
                    if (isThisPlaying) {
                      speechController.speakSegments(speechId, segments, opt.value);
                    }
                  }}
                  className={`px-2 py-1 rounded-md text-[11px] font-semibold tabular-nums transition-colors ${
                    active
                      ? 'bg-[var(--color-primary)] text-[var(--color-primary-contrast)]'
                      : 'text-[var(--color-text-secondary)] hover:text-[var(--color-text)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {showScriptToggle && onToggleScript && (
            <button
              type="button"
              onClick={onToggleScript}
              data-testid={`toggle-script-btn-${speechId}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 theme-btn-secondary text-xs font-medium whitespace-nowrap"
            >
              {scriptVisible ? (
                <>
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sembunyikan Naskah</span>
                </>
              ) : (
                <>
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tampilkan Naskah</span>
                </>
              )}
            </button>
          )}
          {!showScriptToggle && (
            <span className="text-[11px] font-medium text-[var(--color-muted)] whitespace-nowrap">
              Audio TTS Browser
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
