import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  buildMasteryMap,
  parseQuestionCategory,
  pickWeakSkills,
  selectDrillQuestions,
  type MasteryResponseLike,
} from '@/src/services/MasteryMap';

const reverse = <T>(arr: readonly T[]): T[] => [...arr].reverse();

function resp(questionId: string, isCorrect: boolean | null, questionType?: string): MasteryResponseLike {
  return { questionId, isCorrect, questionType };
}

describe('parseQuestionCategory', () => {
  test('memetakan konvensi kategori dataset', () => {
    assert.deepEqual(parseQuestionCategory('Grammar - 〜たいです'), {
      group: 'Grammar',
      skill: '〜たいです',
    });
    assert.deepEqual(parseQuestionCategory('Vocabulary - Makanan dan minuman'), {
      group: 'Kosakata',
      skill: 'Makanan dan minuman',
    });
    assert.deepEqual(parseQuestionCategory('Kanji - Angka dan satuan'), {
      group: 'Kanji',
      skill: 'Angka dan satuan',
    });
    assert.deepEqual(parseQuestionCategory('JLPT - 文法'), { group: 'Simulasi', skill: '文法' });
    assert.deepEqual(parseQuestionCategory('Listening (Naskah)'), {
      group: 'Listening',
      skill: 'Listening',
    });
    assert.deepEqual(parseQuestionCategory('Sistem Tulisan'), {
      group: 'Sistem Tulisan',
      skill: 'Sistem Tulisan',
    });
    assert.deepEqual(parseQuestionCategory(undefined), { group: 'Lainnya', skill: 'Lainnya' });
    assert.deepEqual(parseQuestionCategory('  '), { group: 'Lainnya', skill: 'Lainnya' });
  });
});

describe('buildMasteryMap', () => {
  const cats = new Map<string, string>([
    ['Q1', 'Grammar - 〜たいです'],
    ['Q2', 'Grammar - 〜たいです'],
    ['Q3', 'Grammar - Partikel は'],
    ['Q4', 'Vocabulary - Makanan dan minuman'],
    ['Q5', 'Kanji - Angka dan satuan'],
  ]);

  test('mengagregasi per kelompok/keterampilan dan melewati yang tidak valid', () => {
    const map = buildMasteryMap(
      [
        resp('Q1', true),
        resp('Q1', false),
        resp('Q2', false),
        resp('Q3', true),
        resp('Q3', true),
        resp('Q4', null), // belum dijawab → lewati
        resp('Q5', false, 'flashcard'), // flashcard → lewati
        resp('UNKNOWN', true), // tidak ada di peta → lewati
      ],
      cats
    );
    const grammar = map.find((g) => g.group === 'Grammar')!;
    assert.equal(grammar.total, 5);
    assert.equal(grammar.correct, 3);
    const tai = grammar.skills.find((s) => s.skill === '〜たいです')!;
    assert.equal(tai.total, 3);
    assert.equal(tai.correct, 1);
    assert.equal(tai.errors, 2);
    // Kosakata hanya punya respons null → tidak muncul; Kanji hanya flashcard → tidak muncul.
    assert.equal(map.find((g) => g.group === 'Kosakata'), undefined);
    assert.equal(map.find((g) => g.group === 'Kanji'), undefined);
    // Terlemah dulu: Grammar (60%) satu-satunya grup.
    assert.equal(map[0]?.group, 'Grammar');
  });

  test('keterampilan terurut terlemah dulu', () => {
    const map = buildMasteryMap(
      [resp('Q1', false), resp('Q1', false), resp('Q3', true), resp('Q3', true)],
      cats
    );
    const skills = map[0]!.skills;
    assert.equal(skills[0]!.skill, '〜たいです');
    assert.equal(skills[1]!.skill, 'Partikel は');
  });

  test('input kosong menghasilkan peta kosong', () => {
    assert.deepEqual(buildMasteryMap([], cats), []);
  });
});

describe('pickWeakSkills', () => {
  test('hanya keterampilan dengan attempt minimum, terlemah dulu, dibatasi limit', () => {
    const cats = new Map<string, string>([
      ['A', 'Grammar - Lemah'],
      ['B', 'Grammar - Sedang'],
      ['C', 'Kanji - Angka dan satuan'],
    ]);
    const responses: MasteryResponseLike[] = [
      resp('A', false), resp('A', false), resp('A', true), // 1/3
      resp('B', true), resp('B', false), // 1/2 (< min 3 → tersaring default)
      resp('C', false), resp('C', false), resp('C', false), resp('C', false), // 0/4
    ];
    const map = buildMasteryMap(responses, cats);
    const weak = pickWeakSkills(map);
    assert.equal(weak.length, 2);
    assert.equal(weak[0]!.skill, 'Angka dan satuan');
    assert.equal(weak[1]!.skill, 'Lemah');
    assert.equal(pickWeakSkills(map, { limit: 1 }).length, 1);
    assert.equal(pickWeakSkills(map, { minAttempts: 2 }).length, 3);
  });
});

describe('selectDrillQuestions', () => {
  const pool = [
    { contentKey: 'G1', category: 'Grammar - Lemah', questionType: 'multiple_choice' },
    { contentKey: 'G2', category: 'Grammar - Lemah', questionType: 'multiple_choice' },
    { contentKey: 'K1', category: 'Kanji - Angka dan satuan', questionType: 'character_recognition' },
    { contentKey: 'K2', category: 'Kanji - Angka dan satuan', questionType: 'character_recognition' },
    { contentKey: 'V1', category: 'Vocabulary - Makanan dan minuman', questionType: 'flashcard' },
    { contentKey: 'V2', category: 'Vocabulary - Makanan dan minuman', questionType: 'multiple_choice' },
  ];
  const weak = [
    { group: 'Grammar', skill: 'Lemah', total: 3, correct: 1, errors: 2, accuracy: 1 / 3 },
    { group: 'Kanji', skill: 'Angka dan satuan', total: 4, correct: 0, errors: 4, accuracy: 0 },
  ];

  test('round-robin antar keterampilan terlemah, flashcard disaring', () => {
    const picked = selectDrillQuestions(pool, weak, 4, reverse);
    const keys = picked.map((q) => q.contentKey);
    assert.equal(picked.length, 4);
    assert.ok(!keys.includes('V1'), 'flashcard tidak boleh masuk drill');
    // 2 dari Grammar-Lemah + 2 dari Kanji lebih dulu (reverse shuffle per antrean)
    assert.deepEqual(new Set(keys), new Set(['G1', 'G2', 'K1', 'K2']));
    assert.equal(new Set(keys).size, 4);
  });

  test('mengisi dari pool lain bila pool lemah habis', () => {
    const picked = selectDrillQuestions(pool, weak, 5, reverse);
    assert.equal(picked.length, 5);
    assert.ok(picked.some((q) => q.contentKey === 'V2'));
  });

  test('count 0 atau pool kosong menghasilkan array kosong', () => {
    assert.deepEqual(selectDrillQuestions(pool, weak, 0, reverse), []);
    assert.deepEqual(selectDrillQuestions([], weak, 5, reverse), []);
  });
});
