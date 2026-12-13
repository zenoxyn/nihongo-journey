import { useEffect, useMemo, useRef, useState } from 'react';
import strokeOrderData from '@/src/data/datasets/writing-system/stroke-order.json';
import {
  flattenStrokePath,
  scoreStroke,
  type Point,
} from '@/src/services/StrokeScoring';

interface StrokeGlyph {
  strokes: string[];
  numbers: Array<[number, number]>;
}

const GLYPHS = (strokeOrderData as unknown as { glyphs: Record<string, StrokeGlyph> }).glyphs;

type StrokeStatus = 'matched' | 'skipped';

/**
 * Interactive per-stroke tracing practice for one kana/kanji character.
 *
 * Completed strokes render solid, the active stroke renders faint as a
 * guide, and the user's in-progress stroke follows the pointer. On
 * pointer-up the stroke is scored (see StrokeScoring); a fail clears the
 * drawn line and asks for a redraw. Keyboard users can always skip a
 * stroke with the real <button> controls — drawing is never required.
 * Renders nothing when no stroke data exists for `char`.
 *
 * Progressive levels (WS11), clamped to 1..4:
 *   1 full trace guide (faint active path, as before)
 *   2 start dot per pending stroke + small stroke numbers, no guide path
 *   3 small stroke numbers only (no dot, no guide path)
 *   4 blank (no guide path/dot/numbers; only progress text)
 * Completed and in-progress user strokes render the same at every level.
 * `onComplete` fires exactly once when every stroke is matched or skipped.
 */
export function StrokeTracer({
  char,
  className,
  level = 1,
  onComplete,
  onReset,
}: {
  char: string;
  className?: string;
  level?: number;
  onComplete?: (stats: { skipped: number }) => void;
  /** Fires when the user explicitly restarts the exercise (redo button). */
  onReset?: () => void;
}) {
  const effectiveLevel = Math.min(4, Math.max(1, Math.trunc(level) || 1));
  const glyph = GLYPHS[char];
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [statuses, setStatuses] = useState<StrokeStatus[]>([]);
  const [drawing, setDrawing] = useState<Point[] | null>(null);
  // Synchronous mirror of `drawing` so the final pointer segment is never
  // lost between the last pointermove and pointerup.
  const drawingRef = useRef<Point[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const completedRef = useRef(false);
  const redoButtonRef = useRef<HTMLButtonElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const targetStrokes = useMemo(
    () => (glyph ? glyph.strokes.map((d) => flattenStrokePath(d)) : []),
    [glyph],
  );

  const total = glyph ? glyph.strokes.length : 0;
  const currentIndex = statuses.length;
  const done = total > 0 && currentIndex >= total;
  const skippedCount = statuses.filter((s) => s === 'skipped').length;

  const clearDrawing = () => {
    drawingRef.current = null;
    setDrawing(null);
  };

  // Reset the exercise whenever the character changes.
  useEffect(() => {
    setStatuses([]);
    drawingRef.current = null;
    setDrawing(null);
    setMessage(null);
    completedRef.current = false;
  }, [char]);

  // Fire onComplete exactly once when the last stroke resolves (matched or
  // skipped). The guard persists across parent re-renders (e.g. a level
  // change after recording the result) until redo or a character change.
  useEffect(() => {
    if (!done || completedRef.current) return;
    completedRef.current = true;
    onCompleteRef.current?.({ skipped: skippedCount });
  }, [done, skippedCount]);

  // The skip button unmounts when done, which would drop keyboard focus to
  // <body>; land focus on the redo button instead (still inside the tracer).
  useEffect(() => {
    if (done) {
      redoButtonRef.current?.focus({ preventScroll: true });
    }
  }, [done]);

  if (!glyph) return null;

  const toViewBoxPoint = (clientX: number, clientY: number): Point | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    return {
      x: ((clientX - rect.left) / rect.width) * 109,
      y: ((clientY - rect.top) / rect.height) * 109,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (done) return;
    const point = toViewBoxPoint(e.clientX, e.clientY);
    if (!point) return;
    e.preventDefault();
    drawingRef.current = [point];
    setDrawing(drawingRef.current);
    setMessage(null);
    // Capture is best-effort: a failed capture (e.g. an inactive pointer)
    // must not abort the stroke — moves on this element are still received.
    try {
      svgRef.current?.setPointerCapture?.(e.pointerId);
    } catch {
      // Continue drawing without capture.
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const current = drawingRef.current;
    if (!current) return;
    const point = toViewBoxPoint(e.clientX, e.clientY);
    if (!point) return;
    const last = current[current.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) < 0.5) return;
    drawingRef.current = [...current, point];
    setDrawing(drawingRef.current);
  };

  const finishStroke = () => {
    const userPoints = drawingRef.current;
    clearDrawing();
    if (!userPoints || done) {
      return;
    }
    const target = targetStrokes[currentIndex];
    const score = scoreStroke(userPoints, target);
    if (score.matched) {
      setStatuses((prev) => [...prev, 'matched']);
      setMessage(null);
    } else {
      setMessage(`Coba lagi goresan ke-${currentIndex + 1}`);
    }
  };

  const handlePointerUp = () => {
    finishStroke();
  };

  const handlePointerCancel = () => {
    // Score like pointerup when the interrupted stroke has enough points;
    // a too-short stroke is cleared silently. finishStroke clears
    // drawingRef before scoring, so a cancel/lost-capture event arriving
    // after pointerup is a no-op here and can never score twice.
    if (drawingRef.current && drawingRef.current.length >= 2) {
      finishStroke();
    } else {
      clearDrawing();
    }
  };

  const handleRedo = () => {
    onReset?.();
    if (done) {
      setStatuses([]);
      completedRef.current = false;
    } else if (drawingRef.current === null && statuses.length > 0) {
      // Not drawing and at least one stroke resolved: pop the last status
      // so that stroke becomes active again and can be redrawn. While a
      // stroke is in progress (drawingRef !== null) only the in-progress
      // drawing is discarded (clearDrawing below), no status is popped.
      setStatuses((prev) => prev.slice(0, -1));
    }
    clearDrawing();
    setMessage(null);
  };

  const handleSkip = () => {
    if (done) return;
    setStatuses((prev) => [...prev, 'skipped']);
    clearDrawing();
    setMessage(null);
  };

  const drawingPoints = drawing
    ? drawing.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')
    : null;

  return (
    <div
      className="space-y-2"
      role="group"
      aria-label={`Latihan menulis ${char}`}
    >
      <svg
        ref={svgRef}
        viewBox="0 0 109 109"
        className={['touch-none select-none', className].filter(Boolean).join(' ')}
        role="img"
        aria-label={`Area latihan menulis ${char}`}
        style={{ touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onLostPointerCapture={handlePointerCancel}
      >
        {glyph.strokes.map((d, i) => {
          const status = statuses[i];
          if (status === 'matched') {
            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            );
          }
          if (status === 'skipped') {
            return null;
          }
          if (i === currentIndex && !done && effectiveLevel === 1) {
            return (
              <path
                key={i}
                d={d}
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.25}
              />
            );
          }
          return null;
        })}
        {effectiveLevel === 2 &&
          glyph.strokes.map((_, i) => {
            if (statuses[i]) return null;
            const start = targetStrokes[i]?.[0];
            if (!start) return null;
            return (
              <circle
                key={`dot-${i}`}
                cx={start.x}
                cy={start.y}
                r={2.4}
                fill="currentColor"
                opacity={0.75}
              />
            );
          })}
        {effectiveLevel >= 2 &&
          effectiveLevel <= 3 &&
          glyph.numbers.map(([x, y], i) => {
            if (statuses[i]) return null;
            return (
              <text
                key={`num-${i}`}
                x={x}
                y={y}
                fontSize={10}
                fontWeight={700}
                stroke="var(--color-surface, #FFFFFF)"
                strokeWidth={3}
                strokeLinejoin="round"
                paintOrder="stroke"
                style={{ fill: 'var(--color-danger, #DC2626)' }}
              >
                {i + 1}
              </text>
            );
          })}
        {drawingPoints && (
          <polyline
            points={drawingPoints}
            fill="none"
            stroke="var(--color-danger, #DC2626)"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>

      <p className="text-xs text-[var(--color-text-secondary)]" aria-live="polite">
        {done
          ? `Goresan ${total} dari ${total} selesai`
          : `Goresan ${currentIndex + 1} dari ${total}`}
      </p>

      {message && (
        <p className="text-xs font-medium text-[var(--color-danger, #DC2626)]" role="alert">
          {message}
        </p>
      )}

      {done && (
        <p className="text-xs font-medium text-[var(--color-text)]">
          Berhasil! Semua goresan selesai.
          {skippedCount > 0 ? ` ${skippedCount} goresan dilewati.` : ''}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          ref={redoButtonRef}
          type="button"
          onClick={handleRedo}
          className="theme-btn-secondary px-3 py-1.5 text-xs font-medium"
        >
          Ulangi goresan
        </button>
        {!done && (
          <button
            type="button"
            onClick={handleSkip}
            className="theme-btn-secondary px-3 py-1.5 text-xs font-medium"
          >
            Lewati goresan ini
          </button>
        )}
      </div>
    </div>
  );
}
