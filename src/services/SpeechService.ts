export interface SpeechSegment {
  speaker: string | null;
  text: string;
}

export interface SpeechErrorState {
  id: string;
  message: string;
}

export interface SpeechState {
  status: 'idle' | 'playing';
  activeId: string | null;
  activeSegmentIndex: number;
  totalSegments: number;
  rate: number;
  supported: boolean;
  hasJapaneseVoice: boolean;
  error: SpeechErrorState | null;
}

export interface VoiceLike {
  lang: string;
  name?: string;
  localService?: boolean;
  default?: boolean;
}

export const SPEECH_RATE_OPTIONS = [
  { value: 0.75, label: '0.75×' },
  { value: 1.0, label: '1.0×' },
  { value: 1.15, label: '1.15×' },
] as const;

const JAPANESE_CHAR_RE = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FAF\u3400-\u4DBF]/;

export function hasJapaneseText(text: string): boolean {
  return JAPANESE_CHAR_RE.test(text);
}

export function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

/**
 * Maps a SpeechSynthesisUtterance error code to an actionable Indonesian message.
 * 'canceled'/'interrupted' intentionally return '' — callers must ignore those
 * codes entirely (the utterance was replaced/stopped on purpose) and never
 * surface them to the user.
 */
export function speechErrorMessage(code: string): string {
  switch (String(code ?? '').trim().toLowerCase()) {
    case 'not-allowed':
      return 'Audio tidak dapat diputar karena izin atau kebijakan browser. Ketuk lagi untuk mencoba, lalu periksa izin suara dan volume perangkat Anda.';
    case 'synthesis-failed':
    case 'network':
      return 'Suara bahasa Jepang gagal dimuat. Periksa koneksi internet Anda, lalu coba lagi.';
    case 'voice-unavailable':
      return 'Suara bahasa Jepang tidak tersedia di perangkat ini. Coba gunakan browser lain atau periksa pengaturan suara perangkat.';
    case 'audio-busy':
      return 'Audio sedang dipakai aplikasi lain. Tunggu sebentar, lalu coba lagi.';
    case 'canceled':
    case 'interrupted':
      return '';
    default:
      return 'Audio gagal diputar. Coba ketuk lagi untuk memutar ulang.';
  }
}

export function clampSpeechRate(rate: number): number {
  if (!Number.isFinite(rate)) return 1.0;
  return Math.min(1.5, Math.max(0.5, Math.round(rate * 100) / 100));
}

export function getSpeakerPitch(speaker: string | null | undefined): number {
  if (!speaker) return 1.0;
  const normalized = speaker.trim().toUpperCase();
  if (normalized === 'B' || normalized === 'FEMALE' || normalized === 'W') return 1.12;
  if (normalized === 'C' || normalized === 'ANNOUNCER') return 0.94;
  return 1.0;
}

export function selectJapaneseVoice<T extends VoiceLike>(voices: readonly T[]): T | null {
  if (!voices || voices.length === 0) return null;
  const japanese = voices.filter((v) => v.lang.toLowerCase().startsWith('ja'));
  if (japanese.length === 0) return null;

  const score = (v: T): number => {
    const lang = v.lang.toLowerCase();
    let s = 0;
    if (lang === 'ja-jp' || lang === 'ja_jp') s += 100;
    else if (lang.startsWith('ja')) s += 50;
    if (v.localService) s += 20;
    if (/natural|google|kyoko|otoya|haruka|nanami|keita|ayumi|ichiro/i.test(v.name ?? '')) {
      s += 15;
    }
    if (v.default) s += 5;
    return s;
  };

  return [...japanese].sort((a, b) => score(b) - score(a))[0] ?? null;
}

/**
 * Strips leading speaker markers like "A：" or "B:" and splits inline multi-turn
 * dialogue strings (e.g. "A：今日... B：すみません...") into separate speaker turns
 * so Web Speech reads the Japanese lines naturally without spelling "A" / "B".
 */
export function splitDialogueTurns(rawText: string, fallbackSpeaker: string | null = null): SpeechSegment[] {
  const cleaned = rawText.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  // Detect patterns like "A：... B：..." or "ません。B：..." while ignoring times like "10:30"
  const turnPattern = /(?:^|(?<=[\s。？！!?]))([A-Za-z0-9]{1,3}|先生|店員|学生|男|女)[：:](?!\d)\s*/g;
  const matches = [...cleaned.matchAll(turnPattern)];

  if (matches.length === 0) {
    return [{ speaker: fallbackSpeaker, text: cleaned }];
  }

  const segments: SpeechSegment[] = [];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const speaker = match[1] ?? fallbackSpeaker;
    const contentStart = (match.index ?? 0) + match[0].length;
    const contentEnd = i + 1 < matches.length ? (matches[i + 1].index ?? cleaned.length) : cleaned.length;
    const text = cleaned.slice(contentStart, contentEnd).trim();
    if (text) {
      segments.push({ speaker, text });
    }
  }

  return segments.length > 0 ? segments : [{ speaker: fallbackSpeaker, text: cleaned }];
}

export interface ListeningPassageInput {
  ttsScript?: unknown;
  tts_script?: unknown;
  lines?: Array<{ speaker?: string | null; japanese?: string | null }>;
  script?: string | null;
  japanese?: string | null;
}

export function parseListeningSegments(input: ListeningPassageInput | string): SpeechSegment[] {
  if (typeof input === 'string') {
    return splitDialogueTurns(input, null);
  }

  const rawTts = input.ttsScript ?? input.tts_script;
  if (Array.isArray(rawTts) && rawTts.length > 0) {
    const out: SpeechSegment[] = [];
    for (const item of rawTts) {
      if (typeof item === 'string') {
        out.push(...splitDialogueTurns(item, null));
      } else if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const text = String(rec.text ?? rec.japanese ?? '').trim();
        const speaker = rec.speaker ? String(rec.speaker) : null;
        if (text) {
          out.push(...splitDialogueTurns(text, speaker));
        }
      }
    }
    if (out.length > 0) return out;
  }

  if (Array.isArray(input.lines) && input.lines.length > 0) {
    const out: SpeechSegment[] = [];
    for (const line of input.lines) {
      const text = String(line.japanese ?? '').trim();
      const speaker = line.speaker ? String(line.speaker) : null;
      if (text) {
        out.push(...splitDialogueTurns(text, speaker));
      }
    }
    if (out.length > 0) return out;
  }

  const fallback = String(input.script ?? input.japanese ?? '').trim();
  if (fallback) {
    return splitDialogueTurns(fallback, null);
  }

  return [];
}

class BrowserSpeechController {
  private state: SpeechState = {
    status: 'idle',
    activeId: null,
    activeSegmentIndex: -1,
    totalSegments: 0,
    rate: 1.0,
    supported: isSpeechSupported(),
    hasJapaneseVoice: false,
    error: null,
  };

  private listeners = new Set<(state: SpeechState) => void>();
  private runToken = 0;
  private gapTimer: ReturnType<typeof setTimeout> | null = null;
  private voicesInitialized = false;
  private voicesReadyPromise: Promise<SpeechSynthesisVoice | null> | null = null;

  private ensureVoicesListener(): void {
    if (this.voicesInitialized || !isSpeechSupported()) return;
    this.voicesInitialized = true;
    const refreshVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      const hasJp = selectJapaneseVoice(voices) !== null;
      if (hasJp !== this.state.hasJapaneseVoice) {
        this.state = { ...this.state, hasJapaneseVoice: hasJp };
        this.emit();
      }
    };
    refreshVoices();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
    } else {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
  }

  /**
   * Resolves with the best Japanese voice once voices are known. When
   * getVoices() is still empty (common on the first click before the browser
   * finishes loading voices) this waits for 'voiceschanged' — or the legacy
   * onvoiceschanged handler — for at most ~1200ms, then resolves with
   * whatever is available (possibly null). Concurrent callers share one
   * cached pending promise; the cache is dropped as soon as it settles so a
   * later speak re-checks instead of pinning a stale empty result.
   */
  private ensureVoicesReady(): Promise<SpeechSynthesisVoice | null> {
    if (!isSpeechSupported()) return Promise.resolve(null);
    const synth = window.speechSynthesis;

    let voices: SpeechSynthesisVoice[] = [];
    try {
      voices = synth.getVoices();
    } catch {
      voices = [];
    }
    if (voices.length > 0) {
      return Promise.resolve(selectJapaneseVoice(voices));
    }
    if (this.voicesReadyPromise) return this.voicesReadyPromise;

    const promise = new Promise<SpeechSynthesisVoice | null>((resolve) => {
      let settled = false;
      let onChanged: () => void = () => {};
      let legacyWrapper: ((event: Event) => void) | null = null;
      let previousOnVoicesChanged: typeof synth.onvoiceschanged = null;

      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (typeof synth.removeEventListener === 'function') {
          try {
            synth.removeEventListener('voiceschanged', onChanged);
          } catch {
            // Ignore listener cleanup edge errors
          }
        } else if (legacyWrapper && synth.onvoiceschanged === legacyWrapper) {
          synth.onvoiceschanged = previousOnVoicesChanged;
        }
        this.voicesReadyPromise = null;
        let latest: SpeechSynthesisVoice[] = [];
        try {
          latest = synth.getVoices();
        } catch {
          latest = [];
        }
        resolve(selectJapaneseVoice(latest));
      };

      onChanged = () => finish();
      const timer = setTimeout(finish, 1200);

      if (typeof synth.addEventListener === 'function') {
        synth.addEventListener('voiceschanged', onChanged);
      } else {
        previousOnVoicesChanged = synth.onvoiceschanged;
        legacyWrapper = (event: Event) => {
          try {
            previousOnVoicesChanged?.call(synth, event);
          } catch {
            // Ignore previous handler errors during the voices-ready wait
          }
          onChanged();
        };
        synth.onvoiceschanged = legacyWrapper;
      }
    });

    this.voicesReadyPromise = promise;
    return promise;
  }

  getState(): SpeechState {
    this.ensureVoicesListener();
    const supported = isSpeechSupported();
    if (supported !== this.state.supported) {
      this.state = { ...this.state, supported };
    }
    return this.state;
  }

  subscribe(listener: (state: SpeechState) => void): () => void {
    this.ensureVoicesListener();
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      listener(this.state);
    }
  }

  setRate(rate: number): void {
    const next = clampSpeechRate(rate);
    if (next !== this.state.rate) {
      this.state = { ...this.state, rate: next };
      this.emit();
    }
  }

  private transitionToIdle(error: SpeechState['error']): void {
    this.state = {
      ...this.state,
      status: 'idle',
      activeId: null,
      activeSegmentIndex: -1,
      totalSegments: 0,
      error,
    };
    this.emit();
  }

  stop(): void {
    this.runToken += 1;
    if (this.gapTimer !== null) {
      clearTimeout(this.gapTimer);
      this.gapTimer = null;
    }
    if (isSpeechSupported()) {
      const synth = window.speechSynthesis;
      // Only cancel when actually speaking/pending: an unconditional
      // cancel()+speak() in the same tick makes Chrome/iOS drop utterances.
      if (synth.speaking || synth.pending) {
        try {
          synth.cancel();
        } catch {
          // Ignore browser cancel edge errors
        }
      }
    }
    // A manual stop always clears any parked error.
    if (
      this.state.status !== 'idle' ||
      this.state.activeId !== null ||
      this.state.error !== null
    ) {
      this.transitionToIdle(null);
    }
  }

  speakText(id: string, text: string, rateOverride?: number): boolean {
    const segments = splitDialogueTurns(text, null);
    return this.speakSegments(id, segments, rateOverride);
  }

  speakSegments(id: string, segments: SpeechSegment[], rateOverride?: number): boolean {
    this.ensureVoicesListener();
    if (!isSpeechSupported() || segments.length === 0) {
      return false;
    }

    const rate = rateOverride !== undefined ? clampSpeechRate(rateOverride) : this.state.rate;

    // Assign a fresh cancellation token; any previous run (including one
    // still waiting for voices or sitting in the 60ms cancel delay) is stale.
    this.runToken += 1;
    const token = this.runToken;
    if (this.gapTimer !== null) {
      clearTimeout(this.gapTimer);
      this.gapTimer = null;
    }

    // Cancel discipline: only cancel when the synthesizer is actually
    // speaking/pending. If we did cancel because it was speaking, the new
    // run waits 60ms before its first speak() — cancel()+speak() in the
    // same tick is known to make Chrome/iOS drop the new utterance.
    // Idle -> speak goes straight through with no delay.
    let cancelDelayMs = 0;
    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      cancelDelayMs = 60;
      try {
        synth.cancel();
      } catch {
        // Ignore cancel errors
      }
    }

    this.state = {
      ...this.state,
      status: 'playing',
      activeId: id,
      activeSegmentIndex: 0,
      totalSegments: segments.length,
      rate,
      // A new speak always clears a previously parked error.
      error: null,
    };
    this.emit();

    // Fire-and-forget: the boolean return stays synchronous ("accepted for
    // speech") while voice selection completes asynchronously.
    void this.runSegments(token, id, segments, rate, cancelDelayMs);
    return true;
  }

  private async runSegments(
    token: number,
    id: string,
    segments: SpeechSegment[],
    rate: number,
    cancelDelayMs: number,
  ): Promise<void> {
    if (cancelDelayMs > 0) {
      await new Promise<void>((resolve) => setTimeout(resolve, cancelDelayMs));
      if (this.runToken !== token) return;
    }

    const jpVoice = await this.ensureVoicesReady();
    // Token check after every await: if a newer speak/stop replaced this
    // run while waiting for voices, this run must never speak.
    if (this.runToken !== token) return;

    if (jpVoice && !this.state.hasJapaneseVoice) {
      this.state = { ...this.state, hasJapaneseVoice: true };
      this.emit();
    }

    const speakIndex = (
      idx: number,
      voiceForSegment: SpeechSynthesisVoice | null,
      alreadyRetried: boolean,
    ): void => {
      if (this.runToken !== token) return;
      if (idx >= segments.length) {
        this.transitionToIdle(null);
        return;
      }

      const seg = segments[idx];
      if (!seg) return;
      this.state = {
        ...this.state,
        activeSegmentIndex: idx,
      };
      this.emit();

      const utterance = new SpeechSynthesisUtterance(seg.text);
      utterance.lang = voiceForSegment?.lang ?? 'ja-JP';
      if (voiceForSegment) {
        utterance.voice = voiceForSegment;
      }
      utterance.rate = rate;
      utterance.pitch = getSpeakerPitch(seg.speaker);

      const handleError = (code: string) => {
        if (this.runToken !== token) return;
        // Deliberately replaced/stopped utterances: never surface these.
        if (code === 'canceled' || code === 'interrupted') return;
        // One retry of the same segment without an explicit voice (lang
        // only) when the chosen voice itself is the likely failure. The
        // per-segment `alreadyRetried` flag prevents a retry loop.
        if (
          !alreadyRetried &&
          voiceForSegment !== null &&
          (code === 'voice-unavailable' || code === 'synthesis-failed')
        ) {
          speakIndex(idx, null, true);
          return;
        }
        if (this.gapTimer !== null) {
          clearTimeout(this.gapTimer);
          this.gapTimer = null;
        }
        // Invalidate any late onend/onerror from this utterance, then park
        // the error for the UI instead of swallowing it silently.
        this.runToken += 1;
        this.transitionToIdle({ id, message: speechErrorMessage(code) });
      };

      utterance.onend = () => {
        if (this.runToken !== token) return;
        if (idx + 1 < segments.length) {
          this.gapTimer = setTimeout(() => {
            this.gapTimer = null;
            speakIndex(idx + 1, jpVoice, false);
          }, 220);
        } else {
          speakIndex(idx + 1, jpVoice, false);
        }
      };
      utterance.onerror = (event) => {
        handleError(event?.error ?? 'synthesis-failed');
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        handleError('synthesis-failed');
      }
    };

    speakIndex(0, jpVoice, false);
  }
}

export const speechController = new BrowserSpeechController();
