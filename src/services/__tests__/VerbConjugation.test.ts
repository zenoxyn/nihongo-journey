import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  conjugate,
  type ConjugableVerb,
  type VerbForm,
} from '@/src/services/VerbConjugation';

const FORMS: VerbForm[] = ['dictionary', 'te', 'nai', 'ta', 'tai', 'volitional', 'potential'];

function expectForms(
  verb: ConjugableVerb,
  expected: Partial<Record<VerbForm, string | null>>
): void {
  for (const form of FORMS) {
    if (!(form in expected)) continue;
    assert.equal(
      conjugate(verb, form),
      expected[form],
      `${verb.word} (${verb.group}) bentuk ${form}`
    );
  }
}

test('ichidan: drop る and add the ending', () => {
  expectForms(
    { word: '食べる', reading: 'たべる', group: 'ichidan' },
    {
      dictionary: '食べる',
      te: '食べて',
      nai: '食べない',
      ta: '食べた',
      tai: '食べたい',
      volitional: '食べよう',
      potential: '食べられる',
    }
  );
  expectForms(
    { word: '見る', reading: 'みる', group: 'ichidan' },
    {
      dictionary: '見る',
      te: '見て',
      nai: '見ない',
      ta: '見た',
      tai: '見たい',
      volitional: '見よう',
      potential: '見られる',
    }
  );
  expectForms(
    { word: '起きる', reading: 'おきる', group: 'ichidan' },
    { te: '起きて', nai: '起きない', ta: '起きた', potential: '起きられる' }
  );
});

test('godan: sound-change table per final kana row', () => {
  // う-row: わない / って / った
  expectForms(
    { word: '買う', reading: 'かう', group: 'godan' },
    {
      dictionary: '買う',
      te: '買って',
      nai: '買わない',
      ta: '買った',
      tai: '買いたい',
      volitional: '買おう',
      potential: '買える',
    }
  );
  // く-row: かない / いて / いた
  expectForms(
    { word: '書く', reading: 'かく', group: 'godan' },
    {
      te: '書いて',
      nai: '書かない',
      ta: '書いた',
      tai: '書きたい',
      volitional: '書こう',
      potential: '書ける',
    }
  );
  // ぐ-row: がない / いで / いだ
  expectForms(
    { word: '泳ぐ', reading: 'およぐ', group: 'godan' },
    {
      te: '泳いで',
      nai: '泳がない',
      ta: '泳いだ',
      tai: '泳ぎたい',
      volitional: '泳ごう',
      potential: '泳げる',
    }
  );
  // す-row: さない / して / した
  expectForms(
    { word: '話す', reading: 'はなす', group: 'godan' },
    {
      te: '話して',
      nai: '話さない',
      ta: '話した',
      tai: '話したい',
      volitional: '話そう',
      potential: '話せる',
    }
  );
  // つ-row: たない / って / った
  expectForms(
    { word: '立つ', reading: 'たつ', group: 'godan' },
    {
      te: '立って',
      nai: '立たない',
      ta: '立った',
      tai: '立ちたい',
      volitional: '立とう',
      potential: '立てる',
    }
  );
  // ぬ-row: なない / んで / んだ
  expectForms(
    { word: '死ぬ', reading: 'しぬ', group: 'godan' },
    {
      te: '死んで',
      nai: '死なない',
      ta: '死んだ',
      tai: '死にたい',
      volitional: '死のう',
      potential: '死ねる',
    }
  );
  // ぶ-row: ばない / んで / んだ
  expectForms(
    { word: '遊ぶ', reading: 'あそぶ', group: 'godan' },
    {
      te: '遊んで',
      nai: '遊ばない',
      ta: '遊んだ',
      tai: '遊びたい',
      volitional: '遊ぼう',
      potential: '遊べる',
    }
  );
  // む-row: まない / んで / んだ
  expectForms(
    { word: '読む', reading: 'よむ', group: 'godan' },
    {
      te: '読んで',
      nai: '読まない',
      ta: '読んだ',
      tai: '読みたい',
      volitional: '読もう',
      potential: '読める',
    }
  );
  expectForms(
    { word: '飲む', reading: 'のむ', group: 'godan' },
    { te: '飲んで', tai: '飲みたい', potential: '飲める' }
  );
  // る-row (godan): らない / って / った
  expectForms(
    { word: '帰る', reading: 'かえる', group: 'godan' },
    {
      te: '帰って',
      nai: '帰らない',
      ta: '帰った',
      tai: '帰りたい',
      volitional: '帰ろう',
      potential: '帰れる',
    }
  );
  expectForms(
    { word: '入る', reading: 'はいる', group: 'godan' },
    { te: '入って', nai: '入らない', ta: '入った', potential: '入れる' }
  );
});

test('行く is the one godan exception for te/ta (行って/行った)', () => {
  expectForms(
    { word: '行く', reading: 'いく', group: 'godan' },
    {
      dictionary: '行く',
      te: '行って',
      nai: '行かない',
      ta: '行った',
      tai: '行きたい',
      volitional: '行こう',
      potential: '行ける',
    }
  );
  // Kana spelling follows the same exception.
  expectForms(
    { word: 'いく', reading: 'いく', group: 'godan' },
    { te: 'いって', ta: 'いった', nai: 'いかない' }
  );
});

test('irregular する / くる full paradigms', () => {
  expectForms(
    { word: 'する', reading: 'する', group: 'irregular' },
    {
      dictionary: 'する',
      te: 'して',
      nai: 'しない',
      ta: 'した',
      tai: 'したい',
      volitional: 'しよう',
      potential: 'できる',
    }
  );
  expectForms(
    { word: '来る', reading: 'くる', group: 'irregular' },
    {
      dictionary: '来る',
      te: '来て',
      nai: '来ない',
      ta: '来た',
      tai: '来たい',
      volitional: '来よう',
      potential: '来られる',
    }
  );
  // Kana spelling of くる conjugates in kana.
  expectForms(
    { word: 'くる', reading: 'くる', group: 'irregular' },
    { te: 'きて', nai: 'こない', ta: 'きた', potential: 'こられる' }
  );
  // A suru-compound keeps its prefix.
  expectForms(
    { word: '勉強する', reading: 'べんきょうする', group: 'irregular' },
    { te: '勉強して', nai: '勉強しない', potential: '勉強できる' }
  );
});

test('irregular ある: tai/volitional/potential are null by design', () => {
  expectForms(
    { word: 'ある', reading: 'ある', group: 'irregular' },
    {
      dictionary: 'ある',
      te: 'あって',
      nai: 'ない',
      ta: 'あった',
      tai: null,
      volitional: null,
      potential: null,
    }
  );
});

test('unknown shapes return null instead of a wrong form', () => {
  assert.equal(conjugate({ word: '', group: 'ichidan' }, 'te'), null);
  // Ichidan verb that does not end in る.
  assert.equal(conjugate({ word: '食べます', group: 'ichidan' }, 'te'), null);
  // Single-character godan "verb" has no stem.
  assert.equal(conjugate({ word: 'く', group: 'godan' }, 'te'), null);
  // Irregular verbs other than する/くる/ある are not supported.
  assert.equal(conjugate({ word: '行く', group: 'irregular' }, 'te'), null);
});

interface DatasetVerb {
  contentKey: string;
  word: string;
  reading: string;
  meaningId: string;
  group: 'ichidan' | 'godan' | 'irregular';
  status: string;
}

function loadVerbsDataset(): DatasetVerb[] {
  const url = new URL('../../data/datasets/verbs/verbs-n5.json', import.meta.url);
  return JSON.parse(fs.readFileSync(url, 'utf8')) as DatasetVerb[];
}

test('verbs-n5 dataset: 119+ published verbs, required test words, engine-safe shapes', () => {
  const verbs = loadVerbsDataset();
  assert.ok(verbs.length >= 119, `expected at least 119 verbs (full vocab verb coverage), got ${verbs.length}`);

  const keys = new Set<string>();
  const words = new Set<string>();
  for (const verb of verbs) {
    assert.match(verb.contentKey, /^VERB-\d{3}$/);
    assert.equal(verb.status, 'published');
    assert.ok(verb.word.length > 0 && verb.reading.length > 0 && verb.meaningId.length > 0);
    assert.ok(!keys.has(verb.contentKey), `duplicate contentKey ${verb.contentKey}`);
    assert.ok(!words.has(verb.word), `duplicate word ${verb.word}`);
    keys.add(verb.contentKey);
    words.add(verb.word);

    if (verb.group === 'ichidan') {
      assert.ok(verb.word.endsWith('る'), `ichidan ${verb.word} must end in る`);
    } else if (verb.group === 'godan') {
      assert.ok(
        'うくぐすつぬぶむる'.includes(verb.word.slice(-1)),
        `godan ${verb.word} must end in a godan row kana`
      );
    } else {
      assert.ok(
        ['する', '来る', 'ある'].includes(verb.word) || verb.word.endsWith('する'),
        `irregular ${verb.word} (only する / 来る / ある and suru-compounds are supported)`
      );
    }

    // Every dataset verb must conjugate in at least the core drill forms.
    for (const form of ['dictionary', 'te', 'nai', 'ta'] as VerbForm[]) {
      assert.ok(conjugate(verb, form) !== null, `${verb.word} (${verb.group}) bentuk ${form}`);
    }
  }

  const byWord = new Map(verbs.map((v) => [v.word, v]));
  const required: Array<[string, DatasetVerb['group']]> = [
    ['食べる', 'ichidan'],
    ['見る', 'ichidan'],
    ['買う', 'godan'],
    ['書く', 'godan'],
    ['読む', 'godan'],
    ['飲む', 'godan'],
    ['遊ぶ', 'godan'],
    ['話す', 'godan'],
    ['立つ', 'godan'],
    ['帰る', 'godan'],
    ['入る', 'godan'],
    ['行く', 'godan'],
    ['する', 'irregular'],
    ['来る', 'irregular'],
    ['ある', 'irregular'],
  ];
  for (const [word, group] of required) {
    assert.equal(byWord.get(word)?.group, group, `${word} harus ada sebagai ${group}`);
  }
});
