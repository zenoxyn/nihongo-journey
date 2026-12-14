import assert from 'node:assert/strict';
import test from 'node:test';
import { createMemoryStorage, StorageWriteError, type StorageBackend } from '@/src/persistence';
import {
  buildAnkiCsv,
  buildAnkiRows,
  buildClozeCsv,
  buildClozeRows,
  createAnkiResolvers,
  escapeCsvField,
  type AnkiCardLike,
  type AnkiResolverDeps,
} from '@/src/services/AnkiExportService';
import {
  getTargetExamDate,
  isValidTargetExamDate,
  setTargetExamDate,
  TARGET_EXAM_DATE_STORAGE_KEY,
} from '@/src/services/GoalStorage';

function makeCard(targetType: string, targetId: string): AnkiCardLike {
  return { targetType, targetId };
}

test('GoalStorage round-trips a target date on a memory backend and clears it', () => {
  const backend = createMemoryStorage();
  assert.equal(getTargetExamDate(backend), null);

  assert.equal(setTargetExamDate('2027-01-15', backend), '2027-01-15');
  assert.equal(backend.getItem(TARGET_EXAM_DATE_STORAGE_KEY), '2027-01-15');
  assert.equal(getTargetExamDate(backend), '2027-01-15');

  // Whitespace around a valid value is normalized away.
  assert.equal(setTargetExamDate('  2027-02-20  ', backend), '2027-02-20');
  assert.equal(getTargetExamDate(backend), '2027-02-20');

  // null and empty string both clear the stored date.
  assert.equal(setTargetExamDate(null, backend), null);
  assert.equal(backend.getItem(TARGET_EXAM_DATE_STORAGE_KEY), null);
  assert.equal(getTargetExamDate(backend), null);

  setTargetExamDate('2027-03-01', backend);
  assert.equal(setTargetExamDate('', backend), null);
  assert.equal(getTargetExamDate(backend), null);
});

test('GoalStorage validates yyyy-mm-dd format and real calendar dates', () => {
  assert.equal(isValidTargetExamDate('2027-01-15'), true);
  assert.equal(isValidTargetExamDate('2028-02-29'), true); // leap year
  assert.equal(isValidTargetExamDate('2026-02-29'), false); // not a leap year
  assert.equal(isValidTargetExamDate('2026-02-30'), false);
  assert.equal(isValidTargetExamDate('2026-13-01'), false);
  assert.equal(isValidTargetExamDate('15-01-2027'), false);
  assert.equal(isValidTargetExamDate('2027/01/15'), false);
  assert.equal(isValidTargetExamDate(''), false);

  const backend = createMemoryStorage();
  assert.throws(() => setTargetExamDate('bukan-tanggal', backend), /tidak valid/);
  assert.throws(() => setTargetExamDate('2026-02-30', backend), /tidak valid/);
  // Failed validation must not store anything.
  assert.equal(getTargetExamDate(backend), null);

  // Corrupt stored values read back as "no date" instead of throwing.
  backend.setItem(TARGET_EXAM_DATE_STORAGE_KEY, '2026-13-01');
  assert.equal(getTargetExamDate(backend), null);
  backend.setItem(TARGET_EXAM_DATE_STORAGE_KEY, 'kemarin');
  assert.equal(getTargetExamDate(backend), null);
});

test('GoalStorage surfaces storage failures and tolerates unreadable storage', () => {
  const failingOnWrite: StorageBackend = {
    getItem: () => null,
    setItem: () => {
      throw new Error('QuotaExceeded');
    },
    removeItem: () => {
      throw new Error('QuotaExceeded');
    },
  };
  assert.throws(() => setTargetExamDate('2027-01-15', failingOnWrite), StorageWriteError);
  assert.throws(() => setTargetExamDate(null, failingOnWrite), StorageWriteError);

  const failingOnRead: StorageBackend = {
    getItem: () => {
      throw new Error('Tidak tersedia');
    },
    setItem: () => {},
    removeItem: () => {},
  };
  assert.equal(getTargetExamDate(failingOnRead), null);
});

test('GoalStorage uses globalThis.localStorage by default (stubbed like theme tests)', () => {
  const backend = createMemoryStorage();
  const globalRecord = globalThis as unknown as { localStorage?: unknown };
  const previousLocalStorage = globalRecord.localStorage;
  globalRecord.localStorage = backend;
  try {
    assert.equal(setTargetExamDate('2027-04-01'), '2027-04-01');
    assert.equal(backend.getItem(TARGET_EXAM_DATE_STORAGE_KEY), '2027-04-01');
    assert.equal(getTargetExamDate(), '2027-04-01');
  } finally {
    if (previousLocalStorage === undefined) {
      delete globalRecord.localStorage;
    } else {
      globalRecord.localStorage = previousLocalStorage;
    }
  }
});

test('escapeCsvField applies RFC4180 quoting only when needed', () => {
  assert.equal(escapeCsvField('polos'), 'polos');
  assert.equal(escapeCsvField('satu, dua'), '"satu, dua"');
  assert.equal(escapeCsvField('kata "spesial"'), '"kata ""spesial"""');
  assert.equal(escapeCsvField('baris\nbaru'), '"baris\nbaru"');
  assert.equal(escapeCsvField('baris\rlama'), '"baris\rlama"');
  assert.equal(escapeCsvField(''), '');
  // Formula-injection guard: spreadsheet-leading characters are neutralized.
  assert.equal(escapeCsvField('=2+5+cmd'), "'=2+5+cmd");
  assert.equal(escapeCsvField('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(escapeCsvField('+62-812'), "'+62-812");
  assert.equal(escapeCsvField('=1,"2'), '"\'=1,""2"');
});

test('buildClozeRows turns the first word occurrence in the example into a cloze', () => {
  const rows = buildClozeRows([
    {
      word: '先生',
      kana: 'せんせい',
      meaningId: 'guru',
      romaji: 'sensei',
      exampleJp: '先生は学校にいます。先生です。',
      exampleTranslationId: 'Guru ada di sekolah.',
    },
    {
      word: 'ごはん',
      kana: 'ごはん',
      meaningId: 'nasi',
      romaji: 'gohan',
      exampleJp: 'ごはんを食べます。',
      exampleTranslationId: 'Makan nasi.',
    },
    {
      // Example does not contain the word or its kana -> skipped.
      word: '猫',
      kana: 'ねこ',
      meaningId: 'kucing',
      romaji: 'neko',
      exampleJp: '犬がいます。',
      exampleTranslationId: 'Ada anjing.',
    },
    {
      // No example at all -> skipped.
      word: '犬',
      kana: 'いぬ',
      meaningId: 'anjing',
      romaji: 'inu',
      exampleJp: null,
      exampleTranslationId: null,
    },
  ]);
  assert.equal(rows.length, 2);
  // Only the FIRST occurrence is cloze-deleted.
  assert.equal(rows[0]?.front, '{{c1::先生}}は学校にいます。先生です。');
  assert.equal(rows[0]?.back, '先生 (せんせい)\nguru\nGuru ada di sekolah.');
  assert.equal(rows[0]?.tags, 'nihongo::cloze');
  assert.equal(rows[1]?.front, '{{c1::ごはん}}を食べます。');
  assert.equal(buildClozeCsv([]), 'Front,Back,Tags\n');
});

test('buildAnkiCsv emits header only for an empty card list', () => {
  assert.equal(buildAnkiCsv([], {}), 'Front,Back,Tags\n');
  assert.deepEqual(buildAnkiRows([], {}), []);
});

test('buildAnkiCsv escapes resolver output and tags rows by targetType', () => {
  const csv = buildAnkiCsv([makeCard('vocabulary', 'VOC-1')], {
    vocabulary: () => ({ front: 'a,b', back: 'x "y"\nz' }),
  });
  assert.equal(csv, 'Front,Back,Tags\n"a,b","x ""y""\nz",nihongo::vocabulary\n');
});

test('buildAnkiCsv skips unknown types, null resolvers, and empty Front/Back', () => {
  const cards = [
    makeCard('vocabulary', 'VOC-OK'),
    makeCard('grammar', 'GRA-UNKNOWN-TYPE'),
    makeCard('kanji', 'KAN-NULL'),
    makeCard('kana', 'CHR-EMPTY'),
  ];
  const rows = buildAnkiRows(cards, {
    vocabulary: () => ({ front: '先生', back: 'guru' }),
    kanji: () => null,
    kana: () => ({ front: '  ', back: 'a' }),
    // No grammar resolver provided: the grammar card is skipped.
  });
  assert.deepEqual(rows, [{ front: '先生', back: 'guru', tags: 'nihongo::vocabulary' }]);

  const csv = buildAnkiCsv(cards, {
    vocabulary: () => ({ front: '先生', back: 'guru' }),
    kanji: () => null,
    kana: () => ({ front: '', back: 'a' }),
  });
  assert.equal(csv, 'Front,Back,Tags\n先生,guru,nihongo::vocabulary\n');
});

function fixtureDeps(): AnkiResolverDeps {
  const vocabById = new Map([
    [
      'VOC-1',
      {
        word: '先生',
        kana: 'せんせい',
        meaningId: 'guru, pengajar',
        romaji: 'sensei',
        exampleJp: '先生です。',
        exampleTranslationId: 'Dia guru.',
      },
    ],
    [
      'VOC-2',
      {
        word: 'おはよう',
        kana: 'おはよう',
        meaningId: 'selamat pagi (akrab)',
        romaji: 'ohayō',
        exampleJp: '',
        exampleTranslationId: '',
      },
    ],
  ]);
  const kanaById = new Map([
    ['CHR-HIR-1', { kanaChar: 'あ', romaji: 'a', exampleWord: 'あめ', exampleMeaningId: 'hujan' }],
    ['CHR-HIR-2', { kanaChar: 'い', romaji: 'i', exampleWord: null, exampleMeaningId: null }],
  ]);
  const kanjiById = new Map([
    [
      'KAN-1',
      {
        kanjiChar: '一',
        meaningId: 'satu',
        onyomi: ['イチ', 'イツ'],
        kunyomi: ['ひと.つ'],
      },
    ],
  ]);
  const personalById = new Map([
    ['PV-1', { word: '桜', meaningId: 'bunga sakura' }],
  ]);
  const grammarById = new Map([
    ['GRA-2', { name: 'Kalimat nomina sopan: N1 は N2 です', structure: 'N1 は N2 です' }],
    ['GRA-X', { name: 'Pola tanpa contoh', structure: 'N1 は N2 です' }],
  ]);
  const examplesByGrammar = new Map([
    ['GRA-2', [{ japanese: '私は学生です。', translationId: 'Saya adalah pelajar.' }]],
    ['GRA-X', []],
  ]);
  return {
    getVocabularyById: (id) => vocabById.get(id),
    getKanaById: (id) => kanaById.get(id),
    getKanjiById: (id) => kanjiById.get(id),
    getPersonalVocabularyById: (id) => personalById.get(id),
    getGrammarById: (id) => grammarById.get(id),
    getExamplesByGrammar: (id) => examplesByGrammar.get(id) ?? [],
  };
}

test('registry resolvers render every card type as plain Front/Back text', () => {
  const resolvers = createAnkiResolvers(fixtureDeps());

  assert.deepEqual(resolvers.vocabulary?.(makeCard('vocabulary', 'VOC-1')), {
    front: '先生\nせんせい',
    back: 'guru, pengajar\nsensei\n先生です。 — Dia guru.',
  });
  // Word identical to its reading: no duplicated kana line, no example block.
  assert.deepEqual(resolvers.vocabulary?.(makeCard('vocabulary', 'VOC-2')), {
    front: 'おはよう',
    back: 'selamat pagi (akrab)\nohayō',
  });

  assert.deepEqual(resolvers.kana?.(makeCard('kana', 'CHR-HIR-1')), {
    front: 'あ',
    back: 'a\nあめ (hujan)',
  });
  assert.deepEqual(resolvers.kana?.(makeCard('kana', 'CHR-HIR-2')), {
    front: 'い',
    back: 'i',
  });

  const kanji = resolvers.kanji?.(makeCard('kanji', 'KAN-1'));
  assert.deepEqual(kanji, { front: '一', back: 'satu\nOn: イチ\nKun: ひと.つ' });
  // Only the primary on/kun reading is exported.
  assert.ok(kanji && !kanji.back.includes('イツ'));

  assert.deepEqual(resolvers.personal?.(makeCard('personal', 'PV-1')), {
    front: '桜',
    back: 'bunga sakura',
  });

  assert.deepEqual(resolvers.grammar?.(makeCard('grammar', 'GRA-2')), {
    front: 'Kalimat nomina sopan: N1 は N2 です',
    back: '私は学生です。 — Saya adalah pelajar.',
  });
  // Pattern without examples falls back to its structure instead of vanishing.
  assert.deepEqual(resolvers.grammar?.(makeCard('grammar', 'GRA-X')), {
    front: 'Pola tanpa contoh',
    back: 'N1 は N2 です',
  });
});

test('registry resolvers return null for targets absent from the registry', () => {
  const resolvers = createAnkiResolvers(fixtureDeps());
  assert.equal(resolvers.vocabulary?.(makeCard('vocabulary', 'VOC-MISSING')), null);
  assert.equal(resolvers.kana?.(makeCard('kana', 'CHR-MISSING')), null);
  assert.equal(resolvers.kanji?.(makeCard('kanji', 'KAN-MISSING')), null);
  assert.equal(resolvers.personal?.(makeCard('personal', 'PV-MISSING')), null);
  assert.equal(resolvers.grammar?.(makeCard('grammar', 'GRA-MISSING')), null);

  const rows = buildAnkiRows(
    [
      makeCard('vocabulary', 'VOC-MISSING'),
      makeCard('kanji', 'KAN-1'),
      makeCard('personal', 'PV-1'),
    ],
    resolvers
  );
  assert.deepEqual(
    rows.map((r) => r.tags),
    ['nihongo::kanji', 'nihongo::personal']
  );
});

test('buildAnkiCsv composes a multi-type deck with quoting where needed', () => {
  const resolvers = createAnkiResolvers(fixtureDeps());
  const csv = buildAnkiCsv(
    [
      makeCard('vocabulary', 'VOC-1'),
      makeCard('kana', 'CHR-HIR-1'),
      makeCard('kanji', 'KAN-1'),
      makeCard('personal', 'PV-1'),
      makeCard('grammar', 'GRA-2'),
    ],
    resolvers
  );
  const lines = csv.split('\n');
  assert.equal(lines[0], 'Front,Back,Tags');
  // Vocabulary back contains a comma and newlines, so it must be quoted.
  assert.ok(lines[1].startsWith('"先生'));
  assert.ok(csv.includes('nihongo::vocabulary'));
  assert.ok(csv.includes('nihongo::kana'));
  assert.ok(csv.includes('nihongo::kanji'));
  assert.ok(csv.includes('nihongo::personal'));
  assert.ok(csv.includes('nihongo::grammar'));
  assert.ok(csv.endsWith('\n'));
});
