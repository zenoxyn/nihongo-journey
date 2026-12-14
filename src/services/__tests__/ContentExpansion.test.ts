import assert from 'node:assert/strict';
import test, { before } from 'node:test';
import { loadAllDatasets, vocabularyList } from '@/src/content/contentRegistry';
import verbsJson from '../../data/datasets/verbs/verbs-n5.json';

interface VerbDatasetEntry {
  contentKey: string;
  word: string;
  reading: string;
  meaningId: string;
  group: string;
}

const verbs = verbsJson as unknown as VerbDatasetEntry[];

before(async () => {
  await loadAllDatasets();
});

test('[Ekspansi kata kerja] setiap kata di dataset konjugasi verbs-n5 ada di kamus kosakata', () => {
  const vocabWords = new Set(vocabularyList.map((v) => v.word));
  const missing = verbs.filter((verb) => !vocabWords.has(verb.word));
  assert.deepEqual(
    missing.map((verb) => verb.contentKey),
    [],
    `kata kerja konjugasi yang belum ada di kamus: ${missing.map((v) => `${v.contentKey} ${v.word}`).join(', ')}`,
  );
});

test('[Ekspansi kata kerja] entri hasil ekspansi membawa contoh kalimat yang terisi penuh', () => {
  const byWord = new Map(vocabularyList.map((v) => [v.word, v]));
  for (const verb of verbs) {
    const entry = byWord.get(verb.word);
    assert.ok(entry, `${verb.word} harus ada di kamus`);
    assert.equal(entry.kana, verb.reading, `${verb.word}: kana kamus harus sama dengan dataset kata kerja`);
    // Meaning wording is only locked for the expansion batch (VOC-221+);
    // a few pre-existing entries (e.g. 起きる) intentionally keep their
    // own shorter phrasing in the dictionary.
    if (Number(entry.contentKey.split('-')[1]) >= 221) {
      assert.equal(entry.meaningId, verb.meaningId, `${verb.word}: arti kamus harus sama dengan dataset kata kerja`);
    }
    assert.ok(entry.exampleJp.length > 0, `${verb.word}: exampleJp kosong`);
    assert.ok(entry.exampleReading.length > 0, `${verb.word}: exampleReading kosong`);
    assert.ok(entry.exampleRomaji.length > 0, `${verb.word}: exampleRomaji kosong`);
    assert.ok(entry.exampleTranslationId.length > 0, `${verb.word}: exampleTranslationId kosong`);
  }
});
