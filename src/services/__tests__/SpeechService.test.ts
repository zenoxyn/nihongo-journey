import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampSpeechRate,
  getSpeakerPitch,
  hasJapaneseText,
  parseListeningSegments,
  selectJapaneseVoice,
  speechController,
  speechErrorMessage,
  splitDialogueTurns,
} from '../SpeechService';

test('splitDialogueTurns separates inline A/B turns and strips speaker prefixes', () => {
  const turns = splitDialogueTurns(
    'A：今日いっしょに図書館へ行きませんか。B：すみません、今日は用事があります。'
  );
  assert.equal(turns.length, 2);
  assert.deepEqual(turns[0], {
    speaker: 'A',
    text: '今日いっしょに図書館へ行きませんか。',
  });
  assert.deepEqual(turns[1], {
    speaker: 'B',
    text: 'すみません、今日は用事があります。',
  });

  const plain = splitDialogueTurns('おばあさん', 'A');
  assert.deepEqual(plain, [{ speaker: 'A', text: 'おばあさん' }]);
});

test('parseListeningSegments prioritizes ttsScript, falls back to lines, and handles inline script strings', () => {
  const fromTts = parseListeningSegments({
    ttsScript: [{ speaker: 'A', text: 'A：おはようございます。 B：おはようございます。' }],
    lines: [{ speaker: 'A', japanese: 'ignored' }],
  });
  assert.equal(fromTts.length, 2);
  assert.equal(fromTts[0].text, 'おはようございます。');
  assert.equal(fromTts[1].speaker, 'B');

  const fromLines = parseListeningSegments({
    lines: [
      { speaker: 'A', japanese: '次の電車は東京行きです。' },
      { speaker: 'B', japanese: 'ありがとうございます。' },
    ],
  });
  assert.equal(fromLines.length, 2);
  assert.equal(fromLines[0].text, '次の電車は東京行きです。');
  assert.equal(fromLines[1].speaker, 'B');

  const fromContext = parseListeningSegments({
    script: 'きってを 買います。',
  });
  assert.deepEqual(fromContext, [{ speaker: null, text: 'きってを 買います。' }]);
});

test('selectJapaneseVoice prefers local ja-JP voices over remote or generic voices', () => {
  const voices = [
    { lang: 'en-US', name: 'Samantha', localService: true, default: true },
    { lang: 'ja', name: 'Generic JA', localService: false },
    { lang: 'ja-JP', name: 'Google 日本語', localService: false },
    { lang: 'ja-JP', name: 'Kyoko', localService: true },
  ];
  const chosen = selectJapaneseVoice(voices);
  assert.equal(chosen?.name, 'Kyoko');

  assert.equal(selectJapaneseVoice([{ lang: 'id-ID', name: 'Damayanti' }]), null);
});

test('clampSpeechRate, getSpeakerPitch, and hasJapaneseText behave predictably', () => {
  assert.equal(clampSpeechRate(0.2), 0.5);
  assert.equal(clampSpeechRate(2.5), 1.5);
  assert.equal(clampSpeechRate(0.75), 0.75);
  assert.equal(clampSpeechRate(Number.NaN), 1.0);

  assert.equal(getSpeakerPitch('A'), 1.0);
  assert.equal(getSpeakerPitch('B'), 1.12);
  assert.equal(getSpeakerPitch('C'), 0.94);

  assert.equal(hasJapaneseText('おはよう'), true);
  assert.equal(hasJapaneseText('東京'), true);
  assert.equal(hasJapaneseText('Selamat pagi'), false);
});

test('speechErrorMessage maps every error code to an actionable Indonesian message', () => {
  const notAllowed = speechErrorMessage('not-allowed');
  assert.match(notAllowed, /Ketuk lagi/);
  assert.match(notAllowed, /izin/);
  assert.match(notAllowed, /volume/);

  for (const code of ['synthesis-failed', 'network']) {
    const message = speechErrorMessage(code);
    assert.match(message, /Suara bahasa Jepang gagal dimuat/);
    assert.match(message, /koneksi/);
  }

  assert.match(speechErrorMessage('voice-unavailable'), /Suara bahasa Jepang tidak tersedia/);
  assert.match(speechErrorMessage('audio-busy'), /Audio sedang dipakai/);
  assert.match(speechErrorMessage('audio-busy'), /coba lagi/);

  // Canceled/interrupted never become user-facing messages (caller ignores them).
  assert.equal(speechErrorMessage('canceled'), '');
  assert.equal(speechErrorMessage('interrupted'), '');

  assert.match(speechErrorMessage('something-unknown'), /Audio gagal diputar/);
});

// --- Controller tests with a controllable fake speechSynthesis ----------------

interface FakeVoice {
  lang: string;
  name: string;
  localService: boolean;
  default: boolean;
}

class FakeUtterance {
  lang = '';
  voice: FakeVoice | null = null;
  rate = 1;
  pitch = 1;
  onend: (() => void) | null = null;
  onerror: ((event: { error: string }) => void) | null = null;

  constructor(public text: string) {}
}

const JP_VOICE: FakeVoice = {
  lang: 'ja-JP',
  name: 'Kyoko',
  localService: true,
  default: true,
};

function makeMockSynthesis(initialVoices: FakeVoice[]) {
  const listeners = new Set<() => void>();
  const mock = {
    voices: [...initialVoices],
    spoken: [] as FakeUtterance[],
    speaking: false,
    pending: false,
    cancelCount: 0,
    getVoices(): FakeVoice[] {
      return this.voices;
    },
    addEventListener(_event: string, cb: () => void) {
      listeners.add(cb);
    },
    removeEventListener(_event: string, cb: () => void) {
      listeners.delete(cb);
    },
    fireVoicesChanged() {
      for (const cb of [...listeners]) cb();
    },
    speak(utterance: FakeUtterance) {
      this.spoken.push(utterance);
      this.speaking = true;
    },
    cancel() {
      this.cancelCount += 1;
      this.speaking = false;
      this.pending = false;
    },
  };
  return mock;
}

type MockSynthesis = ReturnType<typeof makeMockSynthesis>;

function installSpeechMock(mock: MockSynthesis): void {
  const g = globalThis as unknown as Record<string, unknown>;
  g.window = { speechSynthesis: mock };
  g.SpeechSynthesisUtterance = FakeUtterance;
}

async function flushSpeech(): Promise<void> {
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
  await Promise.resolve();
}

test('controller waits for voiceschanged when getVoices() starts empty, then speaks with the Japanese voice', async () => {
  const mock = makeMockSynthesis([]);
  installSpeechMock(mock);
  try {
    assert.equal(speechController.speakText('test-voices', 'あ'), true);
    await flushSpeech();
    // Still waiting for voices: nothing spoken yet, but the run was accepted.
    assert.equal(mock.spoken.length, 0);
    assert.equal(speechController.getState().activeId, 'test-voices');

    mock.voices.push(JP_VOICE);
    mock.fireVoicesChanged();
    await flushSpeech();

    assert.equal(mock.spoken.length, 1);
    assert.equal(mock.spoken[0]?.voice?.name, 'Kyoko');
    assert.equal(mock.spoken[0]?.lang, 'ja-JP');
    // Idle -> speak must not cancel.
    assert.equal(mock.cancelCount, 0);
  } finally {
    speechController.stop();
  }
});

test('a speak that replaces another while waiting for voices prevents the old run from ever speaking', async () => {
  const mock = makeMockSynthesis([]);
  installSpeechMock(mock);
  try {
    assert.equal(speechController.speakText('test-old', '古い文'), true);
    assert.equal(speechController.speakText('test-new', '新しい文'), true);
    await flushSpeech();
    assert.equal(mock.spoken.length, 0);

    mock.voices.push(JP_VOICE);
    mock.fireVoicesChanged();
    await flushSpeech();

    assert.equal(mock.spoken.length, 1);
    assert.equal(mock.spoken[0]?.text, '新しい文');
    assert.equal(speechController.getState().activeId, 'test-new');
  } finally {
    speechController.stop();
  }
});

test('synthesis-failed on the chosen voice retries once without a voice, then parks the error in state', async () => {
  const mock = makeMockSynthesis([JP_VOICE]);
  installSpeechMock(mock);
  try {
    assert.equal(speechController.speakText('test-retry', 'こんにちは'), true);
    await flushSpeech();
    assert.equal(mock.spoken.length, 1);
    assert.equal(mock.spoken[0]?.voice?.name, 'Kyoko');
    assert.equal(mock.cancelCount, 0);

    mock.spoken[0]?.onerror?.({ error: 'synthesis-failed' });
    await flushSpeech();

    // Exactly one retry of the same segment, without an explicit voice.
    assert.equal(mock.spoken.length, 2);
    assert.equal(mock.spoken[1]?.text, 'こんにちは');
    assert.equal(mock.spoken[1]?.voice, null);
    assert.equal(mock.spoken[1]?.lang, 'ja-JP');
    assert.equal(speechController.getState().error, null);

    mock.spoken[1]?.onerror?.({ error: 'synthesis-failed' });
    await flushSpeech();

    const state = speechController.getState();
    assert.equal(state.status, 'idle');
    assert.equal(state.activeId, null);
    assert.equal(state.error?.id, 'test-retry');
    assert.match(state.error?.message ?? '', /Suara bahasa Jepang gagal dimuat/);
    assert.match(state.error?.message ?? '', /koneksi/);
    // No second retry loop.
    assert.equal(mock.spoken.length, 2);
  } finally {
    speechController.stop();
  }
  // Manual stop clears the parked error.
  assert.equal(speechController.getState().error, null);
});

test('canceled errors never fill state.error', async () => {
  const mock = makeMockSynthesis([JP_VOICE]);
  installSpeechMock(mock);
  try {
    assert.equal(speechController.speakText('test-canceled', 'ありがとう'), true);
    await flushSpeech();
    assert.equal(mock.spoken.length, 1);

    mock.spoken[0]?.onerror?.({ error: 'canceled' });
    await flushSpeech();

    assert.equal(speechController.getState().error, null);
  } finally {
    speechController.stop();
  }
});

test('replacing speech while speaking cancels once and waits 60ms before the next speak', async () => {
  const mock = makeMockSynthesis([JP_VOICE]);
  installSpeechMock(mock);
  try {
    assert.equal(speechController.speakText('test-cancel-a', '最初'), true);
    await flushSpeech();
    assert.equal(mock.spoken.length, 1);
    assert.equal(mock.speaking, true);

    assert.equal(speechController.speakText('test-cancel-b', '次'), true);
    await flushSpeech();
    assert.equal(mock.cancelCount, 1);
    // Still inside the 60ms post-cancel delay.
    assert.equal(mock.spoken.length, 1);

    await new Promise((resolve) => setTimeout(resolve, 90));
    await flushSpeech();
    assert.equal(mock.spoken.length, 2);
    assert.equal(mock.spoken[1]?.text, '次');
  } finally {
    speechController.stop();
  }
});
