/**
 * Pure adjective-conjugation engine for the N5 trainer (`/conjugation`,
 * mode "Kata Sifat"), companion to VerbConjugation.ts.
 *
 * Dispatch is on the explicit `group` field ONLY — never on the final kana:
 * several adj-na words end in い (有名， 丁寧， きれい, 嫌い) and would be
 * mis-conjugated by an ending heuristic.
 *
 * Forms are computed from the kana `reading` (the stem every learner sees in
 * the prompt):
 *
 * - adj-i (い-adjective), stem = reading without final い:
 *     新しい -> 新しくない / 新しくて / 新しかった / 新しくなかった
 *   The one irregular is いい (also written よい): よかった / よくない /
 *   よくなくて / よくなかった. (Neither spelling occurs in the current N5
 *   dataset; handled anyway so the engine is total for future entries.)
 * - adj-na (な-adjective), base = reading (dictionary stem, no な):
 *     静か -> 静かじゃない / 静かで / 静かだった / 静かじゃなかった
 *   (ではない-forms are fully equivalent and are accepted by the page via
 *   acceptedAnswers, not produced here.)
 *
 * Unknown shapes return null so callers can skip the word instead of
 * showing a wrong form — same contract as the verb engine.
 */

export type AdjectiveGroup = 'adj-i' | 'adj-na';

export type AdjectiveForm = 'dictionary' | 'past' | 'negative' | 'pastNegative' | 'te';

export interface ConjugableAdjective {
  /** Dictionary form, e.g. 新しい / 静か. */
  word: string;
  /** Kana reading, e.g. あたらしい / しずか. Conjugation is computed from this. */
  reading?: string;
  group: AdjectiveGroup;
}

/**
 * Conjugate `adjective` into `form`, or return null when the word/form pair
 * has no form in this N5 engine (callers should skip such words).
 */
export function conjugateAdjective(
  adjective: ConjugableAdjective,
  form: AdjectiveForm
): string | null {
  const reading = (adjective.reading?.trim() || adjective.word?.trim() || '');
  if (!reading) return null;

  if (adjective.group === 'adj-i') {
    if (reading === 'いい' || reading === 'よい') {
      switch (form) {
        case 'dictionary':
          return reading;
        case 'past':
          return 'よかった';
        case 'negative':
          return 'よくない';
        case 'pastNegative':
          return 'よくなかった';
        case 'te':
          return 'よくて';
      }
    }
    if (!reading.endsWith('い') || reading.length < 2) return null;
    const stem = reading.slice(0, -1);
    switch (form) {
      case 'dictionary':
        return reading;
      case 'past':
        return `${stem}かった`;
      case 'negative':
        return `${stem}くない`;
      case 'pastNegative':
        return `${stem}くなかった`;
      case 'te':
        return `${stem}くて`;
    }
  }

  if (adjective.group === 'adj-na') {
    switch (form) {
      case 'dictionary':
        return reading;
      case 'past':
        return `${reading}だった`;
      case 'negative':
        return `${reading}じゃない`;
      case 'pastNegative':
        return `${reading}じゃなかった`;
      case 'te':
        return `${reading}で`;
    }
  }

  return null;
}
