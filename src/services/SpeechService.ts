export interface SpeechSegment {
  speaker: string | null;
  text: string;
}

export interface SpeechState {
  status: 'idle' | 'playing';
  activeId: string | null;
  activeSegmentIndex: number;
  totalSegments: number;
  rate: number;
  supported: boolean;
  hasJapaneseVoice: boolean;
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
  };

  private listeners = new Set<(state: SpeechState) => void>();
  private runToken = 0;
  private gapTimer: ReturnType<typeof setTimeout> | null = null;
  private voicesInitialized = false;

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

  stop(): void {
    this.runToken += 1;
    if (this.gapTimer !== null) {
      clearTimeout(this.gapTimer);
      this.gapTimer = null;
    }
    if (isSpeechSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore browser cancel edge errors
      }
    }
    if (this.state.status !== 'idle' || this.state.activeId !== null) {
      this.state = {
        ...this.state,
        status: 'idle',
        activeId: null,
        activeSegmentIndex: -1,
        totalSegments: 0,
      };
      this.emit();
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

    // Cancel prior speech first and assign a fresh cancellation token
    this.runToken += 1;
    const token = this.runToken;
    if (this.gapTimer !== null) {
      clearTimeout(this.gapTimer);
      this.gapTimer = null;
    }
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancel errors
    }

    const voices = window.speechSynthesis.getVoices();
    const jpVoice = selectJapaneseVoice(voices);

    this.state = {
      ...this.state,
      status: 'playing',
      activeId: id,
      activeSegmentIndex: 0,
      totalSegments: segments.length,
      rate,
      hasJapaneseVoice: jpVoice !== null || this.state.hasJapaneseVoice,
    };
    this.emit();

    const speakIndex = (idx: number) => {
      if (this.runToken !== token) return;
      if (idx >= segments.length) {
        this.state = {
          ...this.state,
          status: 'idle',
          activeId: null,
          activeSegmentIndex: -1,
          totalSegments: 0,
        };
        this.emit();
        return;
      }

      const seg = segments[idx];
      this.state = {
        ...this.state,
        activeSegmentIndex: idx,
      };
      this.emit();

      const utterance = new SpeechSynthesisUtterance(seg.text);
      utterance.lang = jpVoice?.lang ?? 'ja-JP';
      if (jpVoice) {
        utterance.voice = jpVoice;
      }
      utterance.rate = rate;
      utterance.pitch = getSpeakerPitch(seg.speaker);

      const advance = () => {
        if (this.runToken !== token) return;
        if (idx + 1 < segments.length) {
          this.gapTimer = setTimeout(() => {
            this.gapTimer = null;
            speakIndex(idx + 1);
          }, 220);
        } else {
          speakIndex(idx + 1);
        }
      };

      utterance.onend = advance;
      utterance.onerror = () => {
        if (this.runToken !== token) return;
        this.stop();
      };

      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        this.stop();
      }
    };

    speakIndex(0);
    return true;
  }
}

export const speechController = new BrowserSpeechController();
