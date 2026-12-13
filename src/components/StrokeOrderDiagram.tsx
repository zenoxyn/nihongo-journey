import strokeOrderData from '@/src/data/datasets/writing-system/stroke-order.json';

interface StrokeGlyph {
  strokes: string[];
  numbers: Array<[number, number]>;
}

const GLYPHS = (strokeOrderData as unknown as { glyphs: Record<string, StrokeGlyph> }).glyphs;

export function hasStrokeOrder(char: string): boolean {
  return char in GLYPHS;
}

/**
 * Numbered stroke-order diagram for a single kana/kanji character.
 * Stroke paths and number positions come from KanjiVG (CC BY-SA 3.0),
 * extracted into datasets/writing-system/stroke-order.json.
 * Renders nothing when no diagram data exists for the character.
 */
export function StrokeOrderDiagram({
  char,
  className,
}: {
  char: string;
  className?: string;
}) {
  const glyph = GLYPHS[char];
  if (!glyph) return null;

  return (
    <svg
      viewBox="0 0 109 109"
      className={className}
      role="img"
      aria-label={`Diagram urutan goresan ${char}: ${glyph.strokes.length} goresan`}
    >
      {glyph.strokes.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      {glyph.numbers.map(([x, y], i) => (
        <text
          key={i}
          x={x}
          y={y}
          fontSize={12.5}
          fontWeight={700}
          stroke="var(--color-surface, #FFFFFF)"
          strokeWidth={3.5}
          strokeLinejoin="round"
          paintOrder="stroke"
          style={{ fill: 'var(--color-danger, #DC2626)' }}
        >
          {i + 1}
        </text>
      ))}
    </svg>
  );
}

export function StrokeOrderAttribution({ className }: { className?: string }) {
  return (
    <p className={className}>
      Diagram urutan goresan:{' '}
      <a
        href="https://kanjivg.tagaini.net/licenses/license.html"
        target="_blank"
        rel="noreferrer"
        className="underline hover:text-[var(--color-primary)]"
      >
        KanjiVG
      </a>{' '}
      (CC BY-SA 3.0)
    </p>
  );
}
