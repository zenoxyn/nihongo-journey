import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describe, test } from 'node:test';
import {
  conjugateAdjective,
  type AdjectiveForm,
  type ConjugableAdjective,
} from '@/src/services/AdjectiveConjugation';

const FORMS: AdjectiveForm[] = ['dictionary', 'past', 'negative', 'pastNegative', 'te'];

function paradigms(
  adjective: ConjugableAdjective,
  expected: Partial<Record<AdjectiveForm, string | null>>
) {
  for (const form of FORMS) {
    if (!(form in expected)) continue;
    assert.equal(
      conjugateAdjective(adjective, form),
      expected[form],
      `${adjective.word} (${adjective.group}) bentuk ${form}`
    );
  }
}

describe('AdjectiveConjugation engine', () => {
  test('adj-i regular paradigm (新しい / 暑い / 忙しい)', () => {
    paradigms(
      { word: '新しい', reading: 'あたらしい', group: 'adj-i' },
      {
        dictionary: 'あたらしい',
        past: 'あたらしかった',
        negative: 'あたらしくない',
        pastNegative: 'あたらしくなかった',
        te: 'あたらしくて',
      }
    );
    paradigms(
      { word: '暑い', reading: 'あつい', group: 'adj-i' },
      { past: 'あつかった', negative: 'あつくない', te: 'あつくて' }
    );
    // 忙しい is regular: only いい is irregular among i-adjectives.
    paradigms(
      { word: '忙しい', reading: 'いそがしい', group: 'adj-i' },
      { past: 'いそがしかった', negative: 'いそがしくない', te: 'いそがしくて' }
    );
  });

  test('adj-i irregular いい / よい', () => {
    for (const reading of ['いい', 'よい']) {
      paradigms(
        { word: reading, reading, group: 'adj-i' },
        {
          dictionary: reading,
          past: 'よかった',
          negative: 'よくない',
          pastNegative: 'よくなかった',
          te: 'よくて',
        }
      );
    }
  });

  test('adj-na paradigm (静か)', () => {
    paradigms(
      { word: '静か', reading: 'しずか', group: 'adj-na' },
      {
        dictionary: 'しずか',
        past: 'しずかだった',
        negative: 'しずかじゃない',
        pastNegative: 'しずかじゃなかった',
        te: 'しずかで',
      }
    );
  });

  test('dispatch uses group, not final kana: adj-na ending in い', () => {
    // 有名 / きれい end in い but are na-adjectives: ゆうめいだった, not *ゆうめかった.
    paradigms(
      { word: '有名', reading: 'ゆうめい', group: 'adj-na' },
      { past: 'ゆうめいだった', negative: 'ゆうめいじゃない', te: 'ゆうめいで' }
    );
    paradigms(
      { word: 'きれい', reading: 'きれい', group: 'adj-na' },
      { past: 'きれいだった', negative: 'きれいじゃない', te: 'きれいで' }
    );
  });

  test('unknown shapes return null', () => {
    assert.equal(conjugateAdjective({ word: 'テスト', reading: 'テスト', group: 'adj-i' }, 'past'), null);
    assert.equal(conjugateAdjective({ word: '', reading: '', group: 'adj-na' }, 'te'), null);
  });
});

interface DatasetAdjective {
  contentKey: string;
  word: string;
  reading: string;
  meaningId: string;
  group: 'adj-i' | 'adj-na';
  status: string;
}

function loadJson(rel: string): unknown {
  const url = new URL(rel, import.meta.url);
  return JSON.parse(fs.readFileSync(url, 'utf8'));
}

test('adjectives-n5 dataset: engine-safe shapes and full vocab coverage', () => {
  const adjectives = loadJson('../../data/datasets/verbs/adjectives-n5.json') as DatasetAdjective[];
  assert.ok(adjectives.length >= 83, `expected at least 83 adjectives, got ${adjectives.length}`);

  const vocab = loadJson('../../data/datasets/vocabulary/vocabulary.json') as Array<{
    word: string;
    kana: string;
    posCode: string;
  }>;
  const vocabByWord = new Map(vocab.map((v) => [v.word, v]));
  const vocabAdjectiveWords = new Set(
    vocab.filter((v) => v.posCode === 'adj-i' || v.posCode === 'adj-na').map((v) => v.word)
  );

  const keys = new Set<string>();
  const words = new Set<string>();
  for (const adj of adjectives) {
    assert.match(adj.contentKey, /^ADJ-\d{3}$/);
    assert.equal(adj.status, 'published');
    assert.ok(adj.word.length > 0 && adj.reading.length > 0 && adj.meaningId.length > 0);
    assert.ok(!keys.has(adj.contentKey), `duplicate contentKey ${adj.contentKey}`);
    assert.ok(!words.has(adj.word), `duplicate word ${adj.word}`);
    keys.add(adj.contentKey);
    words.add(adj.word);

    const entry = vocabByWord.get(adj.word);
    assert.ok(entry, `${adj.word} harus ada di kamus kosakata`);
    assert.equal(entry.kana, adj.reading, `${adj.word}: reading harus sama dengan kana kamus`);
    assert.equal(entry.posCode, adj.group, `${adj.word}: group dataset harus sama dengan posCode kamus`);

    for (const form of FORMS) {
      assert.ok(
        conjugateAdjective(adj, form) !== null,
        `${adj.word} (${adj.group}) bentuk ${form}`
      );
    }
  }

  // Prenominal-only adjectives (小さな / 大きな) have no predicative
  // conjugation (なかった / だった forms do not exist for them), so they are
  // deliberately excluded from the trainer dataset.
  const prenominalOnly = new Set(['小さな', '大きな']);
  const missing = [...vocabAdjectiveWords].filter((w) => !words.has(w) && !prenominalOnly.has(w));
  assert.deepEqual(missing, [], `kata sifat vocab yang belum masuk dataset: ${missing.join(', ')}`);
});
