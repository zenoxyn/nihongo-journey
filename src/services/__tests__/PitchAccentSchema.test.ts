import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VocabularyEntrySchema } from '@/src/schemas/content';

const baseEntry = {
  contentKey: 'VOC-001',
  word: 'おはよう',
  kanjiForm: null,
  kana: 'おはよう',
  romaji: 'ohayō',
  meaningId: 'selamat pagi (akrab)',
  posCode: 'exp',
  posLabel: 'ungkapan',
  verbGroup: null,
  category: 'Salam dan ungkapan sehari-hari',
  levelCode: 'L1',
  exampleJp: 'おはよう、山田さん。',
  exampleReading: 'おはよう、 やまだ さん。',
  exampleRomaji: 'Ohayō, Yamada san.',
  exampleTranslationId: 'Selamat pagi, Yamada.',
  usageNote: null,
  reviewNote: null,
  searchText: 'おはよう  おはよう ohayō ohayo selamat pagi (akrab)',
  status: 'published',
  contentHash: 'x',
};

test('[PitchAccent] entri tanpa pitchAccent tetap valid (data existing)', () => {
  const parsed = VocabularyEntrySchema.parse(baseEntry);
  assert.equal(parsed.pitchAccent, undefined);
});

test('[PitchAccent] pitchAccent valid diterima, negatif ditolak', () => {
  assert.equal(VocabularyEntrySchema.parse({ ...baseEntry, pitchAccent: 0 }).pitchAccent, 0);
  assert.equal(VocabularyEntrySchema.parse({ ...baseEntry, pitchAccent: 2 }).pitchAccent, 2);
  assert.equal(VocabularyEntrySchema.parse({ ...baseEntry, pitchAccent: null }).pitchAccent, null);
  assert.throws(() => VocabularyEntrySchema.parse({ ...baseEntry, pitchAccent: -1 }));
  assert.throws(() => VocabularyEntrySchema.parse({ ...baseEntry, pitchAccent: 1.5 }));
});
