import assert from 'node:assert/strict';
import test from 'node:test';
import { createMemoryStorage, LocalStorageAdapter } from '@/src/persistence';
import { PersonalVocabService } from '@/src/services/PersonalVocabService';
import { STORAGE_KEYS } from '@/src/types/user';

const NOW = '2026-12-15T00:00:00.000Z';

function makeService() {
  return new PersonalVocabService(new LocalStorageAdapter(createMemoryStorage()));
}

test('[Kalimatku] create menyimpan ownSentence dan update bisa mengubah/menghapusnya', () => {
  const svc = makeService();
  const created = svc.create(
    {
      word: '桜',
      reading: 'さくら',
      meaningId: 'bunga sakura',
      ownSentence: '私は桜が好きです。',
      enrollInReview: false,
    },
    NOW
  );
  assert.equal(created.ownSentence, '私は桜が好きです。');
  assert.equal(svc.getById(created.id)?.ownSentence, '私は桜が好きです。');

  const updated = svc.update(created.id, { ownSentence: '桜は春に咲きます。' }, NOW);
  assert.equal(updated.ownSentence, '桜は春に咲きます。');

  const cleared = svc.update(created.id, { ownSentence: '  ' }, NOW);
  assert.equal(cleared.ownSentence, null);

  const untouched = svc.update(created.id, { notes: 'x' }, NOW);
  assert.equal(untouched.ownSentence, null);
});

test('[Kalimatku] entri lama tanpa ownSentence tetap terbaca sebagai null', () => {
  const backend = createMemoryStorage();
  backend.setItem(
    STORAGE_KEYS.PERSONAL_VOCAB,
    JSON.stringify([
      {
        id: 'pvoc-legacy',
        word: '猫',
        reading: 'ねこ',
        meaningId: 'kucing',
        notes: null,
        vocabularyEntryId: null,
        deletedAt: null,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ])
  );
  const svc = new PersonalVocabService(new LocalStorageAdapter(backend));
  assert.equal(svc.getById('pvoc-legacy')?.ownSentence, null);
});
