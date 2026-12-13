import assert from 'node:assert/strict';
import test from 'node:test';
import {
  gradeDictationAnswer,
  gradeDictationSession,
  normalizeDictationAnswer,
} from '../Dictation';

test('normalizeDictationAnswer applies NFKC to fullwidth and halfwidth input', () => {
  // Fullwidth Latin (incl. fullwidth macron form) becomes ASCII/standard form.
  assert.equal(normalizeDictationAnswer('ＴＯＫＹＯ'), 'TOKYO');
  assert.equal(normalizeDictationAnswer('ｔｏｋｙｏ'), 'tokyo');
  // Halfwidth katakana is composed to fullwidth katakana.
  assert.equal(normalizeDictationAnswer('ﾄｳｷｮｳ'), 'トウキョウ');
  assert.equal(normalizeDictationAnswer('ﾊﾟﾝ'), 'パン');
  // Fullwidth punctuation becomes its ASCII counterpart, then is removed.
  assert.equal(normalizeDictationAnswer('こんにちは！'), 'こんにちは');
  assert.equal(normalizeDictationAnswer('こんにちは？'), 'こんにちは');
});

test('normalizeDictationAnswer removes all whitespace', () => {
  assert.equal(normalizeDictationAnswer(' おばあさん '), 'おばあさん');
  assert.equal(normalizeDictationAnswer('おはよう ございます'), 'おはようございます');
  assert.equal(normalizeDictationAnswer('おはよう　ございます'), 'おはようございます');
  assert.equal(normalizeDictationAnswer('\t東京\nです'), '東京です');
});

test('normalizeDictationAnswer removes trailing punctuation and medial commas', () => {
  assert.equal(normalizeDictationAnswer('おばあさん。'), 'おばあさん');
  assert.equal(normalizeDictationAnswer('おばあさん.'), 'おばあさん');
  assert.equal(normalizeDictationAnswer('ありがとうございます！'), 'ありがとうございます');
  assert.equal(normalizeDictationAnswer('ありがとうございます?'), 'ありがとうございます');
  // Medial commas (Japanese and ASCII) are removed wherever they appear.
  assert.equal(normalizeDictationAnswer('おはよう、ございます'), 'おはようございます');
  assert.equal(normalizeDictationAnswer('おはよう,ございます'), 'おはようございます');
  // '…' is folded by NFKC to '...' and then removed as punctuation.
  assert.equal(normalizeDictationAnswer('すみません、今日は…'), 'すみません今日は');
  // Katakana middle dot is part of the removed punctuation set.
  assert.equal(normalizeDictationAnswer('パン・です'), 'パンです');
});

test('gradeDictationAnswer accepts exact and normalization-equivalent answers', () => {
  assert.equal(gradeDictationAnswer('おばあさん', 'おばあさん'), true);
  assert.equal(gradeDictationAnswer(' おばあさん。 ', 'おばあさん'), true);
  assert.equal(gradeDictationAnswer('おばあさん', 'おばあさん。'), true);
  assert.equal(gradeDictationAnswer('おはよう、ございます', 'おはようございます。'), true);
  assert.equal(gradeDictationAnswer('ﾄｳｷｮｳ', 'トウキョウ'), true);
});

test('gradeDictationAnswer rejects wrong, empty, and romaji-for-kana answers', () => {
  assert.equal(gradeDictationAnswer('おじいさん', 'おばあさん'), false);
  assert.equal(gradeDictationAnswer('おばさん', 'おばあさん'), false);
  assert.equal(gradeDictationAnswer('', 'おばあさん'), false);
  assert.equal(gradeDictationAnswer('   ', 'おばあさん'), false);
  assert.equal(gradeDictationAnswer('。', 'おばあさん'), false);
  // Romaji is not accepted for a kana/kanji target (no transliteration).
  assert.equal(gradeDictationAnswer('obaasan', 'おばあさん'), false);
  assert.equal(gradeDictationAnswer('Obāsan', 'おばあさん'), false);
  assert.equal(gradeDictationAnswer('tokyo', '東京'), false);
});

test('gradeDictationAnswer is exact for romaji targets (no case folding)', () => {
  // When the target segment itself is romaji/Latin, romaji is the expected
  // answer — but it must match exactly after NFKC/whitespace/punctuation
  // normalization; case is not folded and macrons are not stripped.
  assert.equal(gradeDictationAnswer('tokyo', 'tokyo'), true);
  assert.equal(gradeDictationAnswer(' とうきょう ', 'tokyo'), false);
  assert.equal(gradeDictationAnswer('TOKYO', 'tokyo'), false);
  assert.equal(gradeDictationAnswer('ōsaka', 'osaka'), false);
  // Punctuation/space normalization still applies to Latin targets.
  assert.equal(gradeDictationAnswer('tokyo.', 'tokyo'), true);
});

test('gradeDictationSession scores per-target results', () => {
  const result = gradeDictationSession(
    ['おばあさん', 'おじいさん', 'ありがとう。'],
    ['おばあさん', 'おばあさん', 'ありがとう']
  );
  assert.deepEqual(result, { correct: 2, total: 3, results: [true, false, true] });
});

test('gradeDictationSession treats missing inputs as wrong and ignores surplus inputs', () => {
  assert.deepEqual(gradeDictationSession(['東京'], ['東京', '大阪']), {
    correct: 1,
    total: 2,
    results: [true, false],
  });
  assert.deepEqual(gradeDictationSession(['東京', '余分'], ['東京']), {
    correct: 1,
    total: 1,
    results: [true],
  });
  assert.deepEqual(gradeDictationSession([], []), {
    correct: 0,
    total: 0,
    results: [],
  });
  assert.deepEqual(gradeDictationSession([], ['おばあさん']), {
    correct: 0,
    total: 1,
    results: [false],
  });
});
