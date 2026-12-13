/**
 * Pure grading helpers for dictation (WS7).
 *
 * Grading decision (deliberate, see Dictation.test.ts):
 * - Both answer and target are normalized with `normalizeDictationAnswer`:
 *   Unicode NFKC (fullwidth Latin/punctuation/space become their standard
 *   forms, halfwidth kana are composed, etc.), then ALL whitespace is
 *   removed, then the punctuation set `、。・,.!?` (Japanese and ASCII forms)
 *   is removed wherever it appears — so trailing sentence punctuation and
 *   medial commas never affect the grade.
 * - No case folding, no macron stripping, and no romaji<->kana conversion.
 *   The target is Japanese (kana/kanji), so a romaji answer can only match
 *   when the target segment itself is romaji/Latin text — and then it must
 *   still match exactly (case included) after the normalization above.
 * - An answer that normalizes to the empty string is never correct.
 */

const DICTATION_WHITESPACE_RE = /\s+/g;
const DICTATION_PUNCTUATION_RE = /[。、・,.!?？！]/g;

export function normalizeDictationAnswer(value: string): string {
  return value
    .normalize('NFKC')
    .replace(DICTATION_WHITESPACE_RE, '')
    .replace(DICTATION_PUNCTUATION_RE, '');
}

export function gradeDictationAnswer(input: string, target: string): boolean {
  const normalizedInput = normalizeDictationAnswer(input);
  if (normalizedInput.length === 0) return false;
  return normalizedInput === normalizeDictationAnswer(target);
}

export interface DictationSessionResult {
  correct: number;
  total: number;
  results: boolean[];
}

/**
 * Grade a whole dictation session.
 *
 * `total` and `results` follow `targets`: result i grades inputs[i]
 * against targets[i]. A missing input (inputs shorter than targets) is
 * graded as empty (incorrect); surplus inputs are ignored.
 */
export function gradeDictationSession(
  inputs: string[],
  targets: string[]
): DictationSessionResult {
  const results = targets.map((target, index) =>
    gradeDictationAnswer(inputs[index] ?? '', target)
  );
  return {
    correct: results.filter(Boolean).length,
    total: targets.length,
    results,
  };
}
