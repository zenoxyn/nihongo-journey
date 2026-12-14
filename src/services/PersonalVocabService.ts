import type { LocalStorageAdapter } from '@/src/persistence';
import { PersonalVocabularySchema } from '@/src/schemas/user';
import type { PersonalVocabulary } from '@/src/types/user';
import { generateId } from './ids';
import { ReviewScheduler } from './ReviewScheduler';

export interface CreatePersonalVocabInput {
  word: string;
  reading?: string | null;
  meaningId: string;
  notes?: string | null;
  ownSentence?: string | null;
  vocabularyEntryId?: string | null;
  enrollInReview?: boolean;
}

export class PersonalVocabService {
  private readonly scheduler: ReviewScheduler;

  constructor(private readonly storage: LocalStorageAdapter) {
    this.scheduler = new ReviewScheduler(storage);
  }

  listActive(): PersonalVocabulary[] {
    return this.storage
      .getPersonalVocab()
      .filter((p) => p.deletedAt === null)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getById(id: string): PersonalVocabulary | undefined {
    return this.storage.getPersonalVocab().find((p) => p.id === id && p.deletedAt === null);
  }

  create(input: CreatePersonalVocabInput, nowUtc: string): PersonalVocabulary {
    const item = PersonalVocabularySchema.parse({
      id: generateId('pvoc'),
      word: input.word.trim(),
      reading: input.reading?.trim() || null,
      meaningId: input.meaningId.trim(),
      notes: input.notes?.trim() || null,
      ownSentence: input.ownSentence?.trim() || null,
      vocabularyEntryId: input.vocabularyEntryId ?? null,
      deletedAt: null,
      createdAt: nowUtc,
      updatedAt: nowUtc,
    });
    const list = this.storage.getPersonalVocab();
    this.storage.savePersonalVocab([item, ...list]);

    if (input.enrollInReview !== false) {
      this.scheduler.enrollCard('personal', item.id, nowUtc);
    }
    return item;
  }

  update(
    id: string,
    patch: Partial<
      Pick<CreatePersonalVocabInput, 'word' | 'reading' | 'meaningId' | 'notes' | 'ownSentence'>
    >,
    nowUtc: string
  ): PersonalVocabulary {
    const list = this.storage.getPersonalVocab();
    const idx = list.findIndex((p) => p.id === id && p.deletedAt === null);
    if (idx === -1) {
      throw new Error(`Kosakata pribadi ${id} tidak ditemukan`);
    }
    const existing = list[idx];
    const updated = PersonalVocabularySchema.parse({
      ...existing,
      word: patch.word !== undefined ? patch.word.trim() : existing.word,
      reading: patch.reading !== undefined ? patch.reading?.trim() || null : existing.reading,
      meaningId: patch.meaningId !== undefined ? patch.meaningId.trim() : existing.meaningId,
      notes: patch.notes !== undefined ? patch.notes?.trim() || null : existing.notes,
      ownSentence:
        patch.ownSentence !== undefined ? patch.ownSentence?.trim() || null : existing.ownSentence,
      updatedAt: nowUtc,
    });
    this.storage.savePersonalVocab(list.map((p, i) => (i === idx ? updated : p)));
    return updated;
  }

  softDelete(id: string, nowUtc: string): void {
    const list = this.storage.getPersonalVocab();
    const idx = list.findIndex((p) => p.id === id && p.deletedAt === null);
    if (idx === -1) return;
    const updated: PersonalVocabulary = {
      ...list[idx],
      deletedAt: nowUtc,
      updatedAt: nowUtc,
    };
    this.storage.savePersonalVocab(list.map((p, i) => (i === idx ? updated : p)));
    this.scheduler.suspendByTarget('personal', id, nowUtc);
  }
}
