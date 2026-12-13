/**
 * Pure longest-match gloss segmentation for Japanese reading text.
 *
 * A tiny in-house segmenter (no external tokenizer): at every position the
 * longest dictionary surface starting there wins, so a compound such as
 * 学校 beats the single kanji 学. Text that matches nothing stays a plain,
 * coalesced segment. The index is built once from caller-supplied entries;
 * this module never reads dataset files itself.
 */

export interface GlossDictEntry {
  surface: string;
  reading: string;
  meaningId?: string;
  /** Accepted alias for `meaningId` (task wording: {surface, reading, meaning}). */
  meaning?: string;
}

export interface GlossInfo {
  word: string;
  reading: string;
  meaningId: string;
}

export interface GlossSegment {
  text: string;
  gloss?: GlossInfo;
}

export interface GlossIndex {
  /** Entries grouped by their first character, longest surface first. */
  readonly byFirstChar: ReadonlyMap<string, readonly GlossDictEntry[]>;
  readonly size: number;
}

function normalizedMeaning(entry: GlossDictEntry): string {
  return entry.meaningId ?? entry.meaning ?? '';
}

/**
 * Build a segmenter index once from dictionary entries
 * ({surface, reading, meaning}). Duplicate surfaces keep the first entry
 * supplied, so callers can pass vocabulary entries before single-kanji
 * entries to give compounds priority.
 */
export function buildGlossIndex(
  entries: readonly GlossDictEntry[]
): GlossIndex {
  const bySurface = new Map<string, GlossDictEntry>();
  for (const entry of entries) {
    const surface = entry?.surface ?? '';
    if (surface === '' || bySurface.has(surface)) continue;
    bySurface.set(surface, {
      surface,
      reading: entry.reading ?? '',
      meaningId: normalizedMeaning(entry),
    });
  }

  const byFirstChar = new Map<string, GlossDictEntry[]>();
  for (const entry of bySurface.values()) {
    const first = entry.surface.charAt(0);
    const bucket = byFirstChar.get(first);
    if (bucket) {
      bucket.push(entry);
    } else {
      byFirstChar.set(first, [entry]);
    }
  }
  // Longest surface first so the scan below can take the first hit.
  for (const bucket of byFirstChar.values()) {
    bucket.sort((a, b) => b.surface.length - a.surface.length);
  }

  return { byFirstChar, size: bySurface.size };
}

/**
 * Segment `text` into plain and glossed runs using longest-match against
 * the dictionary index. Accepts a pre-built index from {@link buildGlossIndex}
 * (preferred) or a raw entry list, which is indexed on the fly.
 */
export function segmentGloss(
  text: string,
  dictIndex: GlossIndex | readonly GlossDictEntry[]
): GlossSegment[] {
  if (text === '') return [];
  const index: GlossIndex = Array.isArray(dictIndex)
    ? buildGlossIndex(dictIndex)
    : (dictIndex as GlossIndex);

  const segments: GlossSegment[] = [];
  let plain = '';
  const flushPlain = () => {
    if (plain !== '') {
      segments.push({ text: plain });
      plain = '';
    }
  };

  let i = 0;
  while (i < text.length) {
    const bucket = index.byFirstChar.get(text.charAt(i));
    let matched: GlossDictEntry | undefined;
    if (bucket) {
      // Bucket is longest-first, so the first hit is the longest match.
      for (const entry of bucket) {
        if (text.startsWith(entry.surface, i)) {
          matched = entry;
          break;
        }
      }
    }
    if (matched) {
      flushPlain();
      segments.push({
        text: matched.surface,
        gloss: {
          word: matched.surface,
          reading: matched.reading,
          meaningId: matched.meaningId ?? '',
        },
      });
      i += matched.surface.length;
    } else {
      plain += text.charAt(i);
      i += 1;
    }
  }
  flushPlain();
  return segments;
}
