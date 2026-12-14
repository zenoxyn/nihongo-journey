/**
 * Export kartu SRS aktif ke CSV untuk diimpor Anki apa adanya.
 *
 * `buildAnkiCsv` adalah fungsi murni: pemanggil (SettingsPage) menyediakan
 * resolver per targetType yang dibangun dari registry
 * (`createAnkiResolvers`). Kartu yang targetnya tidak ditemukan resolver
 * dilewati — tidak menghasilkan baris kosong.
 */

export interface AnkiCardLike {
  targetType: string;
  targetId: string;
}

export interface AnkiCardText {
  front: string;
  back: string;
}

export type AnkiCardResolver = (card: AnkiCardLike) => AnkiCardText | null | undefined;

export type AnkiCardResolvers = Partial<Record<string, AnkiCardResolver>>;

export interface AnkiCsvRow {
  front: string;
  back: string;
  tags: string;
}

// Bentuk struktural minimal entri registry/kartu pribadi yang dipakai
// resolver. Entri registry lengkap memenuhi bentuk ini apa adanya.
export interface AnkiVocabularyLike {
  word: string;
  kana: string;
  meaningId: string;
  romaji: string;
  exampleJp?: string | null;
  exampleTranslationId?: string | null;
}

export interface AnkiKanaLike {
  kanaChar: string;
  romaji: string;
  exampleWord?: string | null;
  exampleMeaningId?: string | null;
}

export interface AnkiKanjiLike {
  kanjiChar: string;
  meaningId: string;
  onyomi: string[];
  kunyomi: string[];
}

export interface AnkiPersonalVocabularyLike {
  word: string;
  meaningId: string;
  ownSentence?: string | null;
}

export interface AnkiGrammarLike {
  name: string;
  structure: string;
}

export interface AnkiGrammarExampleLike {
  japanese: string;
  translationId: string;
}

export interface AnkiResolverDeps {
  getVocabularyById?: (id: string) => AnkiVocabularyLike | undefined;
  getKanaById?: (id: string) => AnkiKanaLike | undefined;
  getKanjiById?: (id: string) => AnkiKanjiLike | undefined;
  getPersonalVocabularyById?: (id: string) => AnkiPersonalVocabularyLike | undefined;
  getGrammarById?: (id: string) => AnkiGrammarLike | undefined;
  getExamplesByGrammar?: (id: string) => AnkiGrammarExampleLike[];
}

function joinNonEmpty(parts: Array<string | null | undefined>, separator: string): string {
  return parts
    .map((part) => part?.trim() ?? '')
    .filter((part) => part !== '')
    .join(separator);
}

/**
 * Bangun resolver per targetType dari fungsi lookup (registry/kartu pribadi)
 * yang disediakan pemanggil. Semua Front/Back berupa teks polos tanpa HTML.
 */
export function createAnkiResolvers(deps: AnkiResolverDeps): AnkiCardResolvers {
  return {
    vocabulary: (card) => {
      const v = deps.getVocabularyById?.(card.targetId);
      if (!v) return null;
      const front = v.kana && v.kana !== v.word ? `${v.word}\n${v.kana}` : v.word;
      const example = v.exampleJp
        ? joinNonEmpty([v.exampleJp, v.exampleTranslationId], ' — ')
        : '';
      const back = joinNonEmpty([v.meaningId, v.romaji, example], '\n');
      return { front, back };
    },
    kana: (card) => {
      const k = deps.getKanaById?.(card.targetId);
      if (!k) return null;
      const example = joinNonEmpty(
        [
          k.exampleWord?.trim() ?? '',
          k.exampleMeaningId ? `(${k.exampleMeaningId})` : '',
        ],
        ' '
      );
      const back = joinNonEmpty([k.romaji, example], '\n');
      return { front: k.kanaChar, back };
    },
    kanji: (card) => {
      const kj = deps.getKanjiById?.(card.targetId);
      if (!kj) return null;
      const back = joinNonEmpty(
        [
          kj.meaningId,
          `On: ${kj.onyomi[0] ?? '-'}`,
          `Kun: ${kj.kunyomi[0] ?? '-'}`,
        ],
        '\n'
      );
      return { front: kj.kanjiChar, back };
    },
    personal: (card) => {
      const pv = deps.getPersonalVocabularyById?.(card.targetId);
      if (!pv) return null;
      return { front: pv.word, back: joinNonEmpty([pv.meaningId, pv.ownSentence], '\n') };
    },
    grammar: (card) => {
      const g = deps.getGrammarById?.(card.targetId);
      if (!g) return null;
      const firstExample = deps.getExamplesByGrammar?.(card.targetId)?.[0];
      const back = firstExample
        ? joinNonEmpty([firstExample.japanese, firstExample.translationId], ' — ')
        : g.structure;
      return { front: g.name, back };
    },
  };
}

/**
 * Escaping RFC4180: kutip bila mengandung koma, kutip, atau newline; kutip digandakan.
 * Formula-injection guard: field yang (setelah spasi awal) diawali =, +, -, @,
 * tab, atau CR dinetralkan dengan prefix ' agar tidak dievaluasi sebagai
 * formula saat CSV dibuka di spreadsheet.
 */
export function escapeCsvField(field: string): string {
  const guarded = /^[=+\-@\t\r]/.test(field) || /^\s+[=+\-@]/.test(field) ? `'${field}` : field;
  if (/[",\n\r]/.test(guarded)) {
    return `"${guarded.replace(/"/g, '""')}"`;
  }
  return guarded;
}

const ANKI_CSV_HEADER = 'Front,Back,Tags';

/**
 * Serialisasi baris Anki menjadi teks CSV (header + satu baris per kartu).
 * Selalu diakhiri newline, termasuk bila hanya berisi header.
 */
export function serializeAnkiCsv(rows: readonly AnkiCsvRow[]): string {
  const lines = rows.map(
    (row) => `${escapeCsvField(row.front)},${escapeCsvField(row.back)},${escapeCsvField(row.tags)}`
  );
  return [ANKI_CSV_HEADER, ...lines].join('\n') + '\n';
}

/**
 * Resolusi kartu menjadi baris CSV. Kartu tanpa resolver, resolver yang
 * mengembalikan null/kosong, atau Front/Back kosong dilewati.
 */
export function buildAnkiRows(
  cards: readonly AnkiCardLike[],
  resolvers: AnkiCardResolvers
): AnkiCsvRow[] {
  const rows: AnkiCsvRow[] = [];
  for (const card of cards) {
    const resolver = resolvers[card.targetType];
    if (!resolver) continue;
    const text = resolver(card);
    if (!text) continue;
    const front = text.front.trim();
    const back = text.back.trim();
    if (front === '' || back === '') continue;
    rows.push({
      front,
      back,
      tags: `nihongo::${card.targetType.toLowerCase()}`,
    });
  }
  return rows;
}

/** Bangun teks CSV Anki lengkap (header `Front,Back,Tags` + baris per kartu). */
export function buildAnkiCsv(
  cards: readonly AnkiCardLike[],
  resolvers: AnkiCardResolvers
): string {
  return serializeAnkiCsv(buildAnkiRows(cards, resolvers));
}

/**
 * Kartu cloze-deletion Anki dari kalimat contoh kosakata (F7): kemunculan
 * pertama bentuk kata (kanji, lalu kana) di `exampleJp` diganti
 * `{{c1::<bentuk>}}` agar Anki menampilkan rumpang untuk diisi. Entri yang
 * kalimat contohnya tidak memuat kata/kana-nya dilewati.
 */
export function buildClozeRows(entries: readonly AnkiVocabularyLike[]): AnkiCsvRow[] {
  const rows: AnkiCsvRow[] = [];
  for (const e of entries) {
    const sentence = e.exampleJp?.trim() ?? '';
    if (!sentence) continue;
    const target = sentence.includes(e.word)
      ? e.word
      : e.kana && sentence.includes(e.kana)
        ? e.kana
        : null;
    if (!target) continue;
    const front = sentence.replace(target, `{{c1::${target}}}`);
    const head = e.kana && e.kana !== e.word ? `${e.word} (${e.kana})` : e.word;
    const back = joinNonEmpty([head, e.meaningId, e.exampleTranslationId], '\n');
    if (!back) continue;
    rows.push({ front, back, tags: 'nihongo::cloze' });
  }
  return rows;
}

/** Bangun teks CSV Anki cloze lengkap (header `Front,Back,Tags` + baris). */
export function buildClozeCsv(entries: readonly AnkiVocabularyLike[]): string {
  return serializeAnkiCsv(buildClozeRows(entries));
}
