/**
 * Pure verb-conjugation engine for the N5 trainer (`/conjugation`).
 *
 * The engine only needs the dictionary form (`word`) plus its group:
 *
 * - ichidan (Group 2): drop final る, add the ending
 *   (食べる → 食べて / 食べない / 食べた / 食べたい / 食べよう / 食べられる).
 * - godan (Group 1): the ending depends on the final kana row (u-dan sound
 *   changes). The stem is `word` without its final kana, then:
 *     う: わない / って / った, masu-stem い, volitional おう, potential える
 *     く: かない / いて / いた, masu-stem き, volitional こう, potential ける
 *     ぐ: がない / いで / いだ, masu-stem ぎ, volitional ごう, potential げる
 *     す: さない / して / した, masu-stem し, volitional そう, potential せる
 *     つ: たない / って / った, masu-stem ち, volitional とう, potential てる
 *     ぬ: なない / んで / んだ, masu-stem に, volitional のう, potential ねる
 *     ぶ: ばない / んで / んだ, masu-stem び, volitional ぼう, potential べる
 *     む: まない / んで / んだ, masu-stem み, volitional もう, potential める
 *     る: らない / って / った, masu-stem り, volitional ろう, potential れる
 *   (e.g. 買う→買って, 書く→書いて, 泳ぐ→泳いで, 話す→話して,
 *    立つ→立って, 死ぬ→死んで, 遊ぶ→遊んで, 読む→読んで, 帰る→帰って).
 * - irregular (Group 3): only する / くる / ある are handled, by identity
 *   (`word`/`reading`), so 勉強する-style suru-verbs also work:
 *     する → して / しない / した / したい / しよう / できる
 *     くる → 来て / 来ない / 来た / 来たい / 来よう / 来られる
 *     ある → あって / ない / あった (tai / volitional / potential return
 *       null: existential ある has no productive tai/potential form at N5
 *       level and its literary volitional あろう is not worth drilling —
 *       callers must skip words whose conjugation is null).
 * - The one other exception is 行く: te/ta are 行って / 行った, not
 *   行いて / 行いた. All other forms of 行く are regular godan.
 *
 * Unknown shapes (e.g. an ichidan word not ending in る, a godan word whose
 * final kana is outside the table, or an unrecognised irregular verb)
 * return null so callers can skip the word instead of showing a wrong form.
 */

export type VerbGroup = 'ichidan' | 'godan' | 'irregular';

export type VerbForm =
  | 'dictionary'
  | 'te'
  | 'nai'
  | 'ta'
  | 'tai'
  | 'volitional'
  | 'potential';

export interface ConjugableVerb {
  /** Dictionary form, e.g. 食べる / 買う / する / 来る. */
  word: string;
  /** Kana reading, e.g. たべる / かう / する / くる. Used to recognise kana spellings of the irregular verbs. */
  reading?: string;
  group: VerbGroup;
}

interface GodanRow {
  nai: string;
  te: string;
  ta: string;
  /** Masu-stem ending (before たい). */
  masuStem: string;
  volitional: string;
  potential: string;
}

const GODAN_TABLE: Record<string, GodanRow> = {
  う: { nai: 'わない', te: 'って', ta: 'った', masuStem: 'い', volitional: 'おう', potential: 'える' },
  く: { nai: 'かない', te: 'いて', ta: 'いた', masuStem: 'き', volitional: 'こう', potential: 'ける' },
  ぐ: { nai: 'がない', te: 'いで', ta: 'いだ', masuStem: 'ぎ', volitional: 'ごう', potential: 'げる' },
  す: { nai: 'さない', te: 'して', ta: 'した', masuStem: 'し', volitional: 'そう', potential: 'せる' },
  つ: { nai: 'たない', te: 'って', ta: 'った', masuStem: 'ち', volitional: 'とう', potential: 'てる' },
  ぬ: { nai: 'なない', te: 'んで', ta: 'んだ', masuStem: 'に', volitional: 'のう', potential: 'ねる' },
  ぶ: { nai: 'ばない', te: 'んで', ta: 'んだ', masuStem: 'び', volitional: 'ぼう', potential: 'べる' },
  む: { nai: 'まない', te: 'んで', ta: 'んだ', masuStem: 'み', volitional: 'もう', potential: 'める' },
  る: { nai: 'らない', te: 'って', ta: 'った', masuStem: 'り', volitional: 'ろう', potential: 'れる' },
};

function conjugateSuru(prefix: string, form: VerbForm): string {
  switch (form) {
    case 'dictionary':
      return `${prefix}する`;
    case 'te':
      return `${prefix}して`;
    case 'nai':
      return `${prefix}しない`;
    case 'ta':
      return `${prefix}した`;
    case 'tai':
      return `${prefix}したい`;
    case 'volitional':
      return `${prefix}しよう`;
    case 'potential':
      return `${prefix}できる`;
  }
}

function conjugateKuru(kanjiScript: boolean, form: VerbForm): string {
  if (kanjiScript) {
    switch (form) {
      case 'dictionary':
        return '来る';
      case 'te':
        return '来て';
      case 'nai':
        return '来ない';
      case 'ta':
        return '来た';
      case 'tai':
        return '来たい';
      case 'volitional':
        return '来よう';
      case 'potential':
        return '来られる';
    }
  }
  switch (form) {
    case 'dictionary':
      return 'くる';
    case 'te':
      return 'きて';
    case 'nai':
      return 'こない';
    case 'ta':
      return 'きた';
    case 'tai':
      return 'きたい';
    case 'volitional':
      return 'こよう';
    case 'potential':
      return 'こられる';
  }
}

/** ある: tai / volitional / potential are deliberately null (see header). */
function conjugateAru(form: VerbForm): string | null {
  switch (form) {
    case 'dictionary':
      return 'ある';
    case 'te':
      return 'あって';
    case 'nai':
      return 'ない';
    case 'ta':
      return 'あった';
    case 'tai':
    case 'volitional':
    case 'potential':
      return null;
  }
}

/**
 * Conjugate `verb` into `form`, or return null when the word/form pair has
 * no form in this N5 engine (callers should skip such words).
 */
export function conjugate(verb: ConjugableVerb, form: VerbForm): string | null {
  const word = verb.word?.trim() ?? '';
  const reading = verb.reading?.trim() ?? '';
  if (!word) return null;

  const isSuru = word === 'する' || word.endsWith('する') || reading === 'する' || reading.endsWith('する');
  if (isSuru) {
    // Prefix is whatever precedes する in the written form ('' for する
    // itself, 勉強 for 勉強する). Fall back to the reading when the written
    // form is the bare word but the reading carries a prefix.
    const base = word.endsWith('する') ? word.slice(0, -2) : reading.endsWith('する') ? reading.slice(0, -2) : '';
    return conjugateSuru(base, form);
  }

  const isKuru = word === '来る' || word === 'くる' || reading === 'くる';
  if (isKuru) {
    return conjugateKuru(word.includes('来'), form);
  }

  const isAru = word === 'ある' || reading === 'ある';
  if (isAru) {
    return conjugateAru(form);
  }

  if (verb.group === 'irregular') {
    // Only する / くる / ある are supported irregulars in this dataset.
    return null;
  }

  if (verb.group === 'ichidan') {
    if (!word.endsWith('る') || word.length < 2) return null;
    const stem = word.slice(0, -1);
    switch (form) {
      case 'dictionary':
        return word;
      case 'te':
        return `${stem}て`;
      case 'nai':
        return `${stem}ない`;
      case 'ta':
        return `${stem}た`;
      case 'tai':
        return `${stem}たい`;
      case 'volitional':
        return `${stem}よう`;
      case 'potential':
        return `${stem}られる`;
    }
  }

  // godan
  if (word.length < 2) return null;
  const lastChar = word.slice(-1);
  const row = GODAN_TABLE[lastChar];
  if (!row) return null;
  const stem = word.slice(0, -1);

  // 行く is the one godan exception: 行って / 行った, not 行いて / 行いた.
  const isIku = word === '行く' || word === 'いく' || reading === 'いく';
  if (isIku && (form === 'te' || form === 'ta')) {
    return form === 'te' ? `${stem}って` : `${stem}った`;
  }

  switch (form) {
    case 'dictionary':
      return word;
    case 'te':
      return `${stem}${row.te}`;
    case 'nai':
      return `${stem}${row.nai}`;
    case 'ta':
      return `${stem}${row.ta}`;
    case 'tai':
      return `${stem}${row.masuStem}たい`;
    case 'volitional':
      return `${stem}${row.volitional}`;
    case 'potential':
      return `${stem}${row.potential}`;
  }
}
