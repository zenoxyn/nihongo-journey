import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampSpeechRate,
  getSpeakerPitch,
  hasJapaneseText,
  parseListeningSegments,
  selectJapaneseVoice,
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
