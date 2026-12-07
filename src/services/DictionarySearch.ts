import {
  grammarPatterns,
  hiraganaList,
  kanjiList,
  katakanaList,
  vocabularyList,
} from '@/src/content/contentRegistry';
import type {
  GrammarPattern,
  KanaCharacter,
  KanjiEntry,
  VocabularyEntry,
} from '@/src/types/content';
import type { PersonalVocabulary } from '@/src/types/user';
import { stripMacrons } from './GradingService';

function normalizeQuery(q: string): string {
  return stripMacrons(q.normalize('NFKC').trim().toLowerCase());
}

function normalizeRomajiFuzzy(q: string): string {
  return normalizeQuery(q).replace(/ou/g, 'o').replace(/uu/g, 'u');
}

export function searchVocabulary(
  query: string,
  filters?: { category?: string; posCode?: string; levelCode?: string },
  list: VocabularyEntry[] = vocabularyList
): VocabularyEntry[] {
  const nq = normalizeQuery(query);
  const nqFuzzy = normalizeRomajiFuzzy(query);
  return list.filter((v) => {
    if (filters?.category && v.category !== filters.category) return false;
    if (filters?.posCode && v.posCode !== filters.posCode) return false;
    if (filters?.levelCode && v.levelCode !== filters.levelCode) return false;
    if (!nq) return true;
    const hay = normalizeQuery(v.searchText);
    return hay.includes(nq) || normalizeRomajiFuzzy(hay).includes(nqFuzzy);
  });
}

export function searchKanji(
  query: string,
  filters?: { groupName?: string; strokeCount?: number },
  list: KanjiEntry[] = kanjiList
): KanjiEntry[] {
  const nq = normalizeQuery(query);
  return list.filter((k) => {
    if (filters?.groupName && k.groupName !== filters.groupName) return false;
    if (filters?.strokeCount !== undefined && k.strokeCount !== filters.strokeCount) return false;
    if (!nq) return true;
    return normalizeQuery(k.searchText).includes(nq);
  });
}

export function searchGrammar(
  query: string,
  filters?: { levelCode?: string; particle?: string },
  list: GrammarPattern[] = grammarPatterns
): GrammarPattern[] {
  const nq = normalizeQuery(query);
  return list.filter((g) => {
    if (filters?.levelCode && g.levelCode !== filters.levelCode) return false;
    if (filters?.particle && g.focusParticle !== filters.particle) return false;
    if (!nq) return true;
    const hay = normalizeQuery(
      `${g.name} ${g.structure} ${g.functionText} ${g.explanation} ${g.focusParticle ?? ''}`
    );
    return hay.includes(nq);
  });
}

export function filterKana(
  script: 'hiragana' | 'katakana',
  groupType?: KanaCharacter['groupType'],
  query?: string
): KanaCharacter[] {
  const source = script === 'hiragana' ? hiraganaList : katakanaList;
  const nq = query ? normalizeQuery(query) : '';
  return source.filter((k) => {
    if (groupType && k.groupType !== groupType) return false;
    if (!nq) return true;
    return (
      k.kanaChar.includes(nq) ||
      normalizeQuery(k.romaji).includes(nq) ||
      (k.exampleWord ? k.exampleWord.includes(nq) : false) ||
      (k.exampleMeaningId ? normalizeQuery(k.exampleMeaningId).includes(nq) : false)
    );
  });
}

export function searchPersonalVocabulary(
  query: string,
  list: PersonalVocabulary[]
): PersonalVocabulary[] {
  const nq = normalizeQuery(query);
  return list
    .filter((p) => p.deletedAt === null)
    .filter((p) => {
      if (!nq) return true;
      const hay = normalizeQuery(`${p.word} ${p.reading ?? ''} ${p.meaningId} ${p.notes ?? ''}`);
      return hay.includes(nq);
    });
}
