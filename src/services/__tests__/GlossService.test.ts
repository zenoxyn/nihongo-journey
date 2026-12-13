import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildGlossIndex,
  segmentGloss,
  type GlossDictEntry,
} from '@/src/services/GlossService';

const DICT: GlossDictEntry[] = [
  { surface: '学校', reading: 'がっこう', meaningId: 'sekolah' },
  { surface: '学生', reading: 'がくせい', meaningId: 'pelajar / mahasiswa' },
  { surface: '学', reading: 'がく', meaningId: 'belajar / ilmu' },
  { surface: '私', reading: 'わたし', meaningId: 'saya' },
  { surface: '山', reading: 'やま', meaningId: 'gunung' },
  { surface: '今日', reading: 'きょう', meaningId: 'hari ini' },
];

test('longest match wins over a shorter overlapping match', () => {
  const index = buildGlossIndex(DICT);
  const segments = segmentGloss('学生です', index);

  assert.equal(segments[0].text, '学生');
  assert.deepEqual(segments[0].gloss, {
    word: '学生',
    reading: 'がくせい',
    meaningId: 'pelajar / mahasiswa',
  });
  // The remainder is plain text, untouched.
  assert.deepEqual(segments[1], { text: 'です' });

  // 学校 (compound) also beats the single kanji 学 at the same position.
  const school = segmentGloss('学校へ行きます', index);
  assert.equal(school[0].text, '学校');
  assert.equal(school[0].gloss?.meaningId, 'sekolah');
});

test('text with no dictionary match stays one plain segment', () => {
  const index = buildGlossIndex(DICT);
  assert.deepEqual(segmentGloss('xyzあいう', index), [{ text: 'xyzあいう' }]);
  assert.deepEqual(segmentGloss('', index), []);
});

test('a kanji entry is glossed with its own reading and meaning', () => {
  const index = buildGlossIndex(DICT);
  const segments = segmentGloss('山に登る', index);

  assert.deepEqual(segments[0], {
    text: '山',
    gloss: { word: '山', reading: 'やま', meaningId: 'gunung' },
  });
  assert.deepEqual(segments[1], { text: 'に登る' });
});

test('mixed text alternates plain and glossed segments and reconstructs the input', () => {
  const index = buildGlossIndex(DICT);
  const text = '今日は学校です';
  const segments = segmentGloss(text, index);

  assert.equal(
    segments.map((s) => s.text).join(''),
    text,
  );
  assert.deepEqual(
    segments.map((s) => (s.gloss ? `${s.text}:${s.gloss.meaningId}` : s.text)),
    ['今日:hari ini', 'は', '学校:sekolah', 'です'],
  );
});

test('segmentGloss also accepts a raw entry list and the {surface, reading, meaning} shape', () => {
  const segments = segmentGloss('私は学生', [
    { surface: '私', reading: 'わたし', meaning: 'saya' },
    { surface: '学生', reading: 'がくせい', meaning: 'pelajar / mahasiswa' },
  ]);

  assert.deepEqual(segments, [
    { text: '私', gloss: { word: '私', reading: 'わたし', meaningId: 'saya' } },
    { text: 'は' },
    {
      text: '学生',
      gloss: { word: '学生', reading: 'がくせい', meaningId: 'pelajar / mahasiswa' },
    },
  ]);
});
