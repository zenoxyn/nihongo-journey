/**
 * Pure stroke-trace scoring logic (WS4).
 *
 * No React / DOM dependencies: everything works in the 109x109 KanjiVG
 * viewBox coordinate space used by `stroke-order.json`.
 */

export interface Point {
  x: number;
  y: number;
}

export interface StrokeScore {
  matched: boolean;
  meanDistance: number;
  endpointDistance: number;
}

export interface TraceStrokeScore extends StrokeScore {
  index: number;
}

export type StrokeGlyphLike =
  | { strokes: readonly string[] }
  | readonly string[];

/** Points each stroke is resampled to before comparison. */
export const RESAMPLE_COUNT = 24;
/**
 * Thresholds in viewBox units (109x109 grid).
 *
 * They are deliberately loose (rough shape + order, not calligraphy):
 * mean sequential distance <= 16 (~15% of the grid) and both endpoints
 * within 22 of the target endpoints. A reversed asymmetric stroke fails
 * on both metrics because matching is sequential / direction-sensitive.
 */
export const MEAN_DISTANCE_THRESHOLD = 16;
export const ENDPOINT_DISTANCE_THRESHOLD = 22;

/** Segments used to flatten each cubic/quadratic curve (de Casteljau sampling). */
const CURVE_SEGMENTS = 12;

type Token = { type: 'cmd'; value: string } | { type: 'num'; value: number };

const NUMBER_RE = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/;

function tokenizePath(d: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < d.length) {
    const ch = d[i];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === ',') {
      i += 1;
      continue;
    }
    if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z')) {
      tokens.push({ type: 'cmd', value: ch });
      i += 1;
      continue;
    }
    const match = NUMBER_RE.exec(d.slice(i));
    if (match) {
      tokens.push({ type: 'num', value: Number(match[0]) });
      i += match[0].length;
      continue;
    }
    // Unknown character: skip it safely.
    i += 1;
  }
  return tokens;
}

function cubicPoint(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const e = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + e * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + e * p3.y,
  };
}

function quadPoint(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  const a = u * u;
  const b = 2 * u * t;
  const c = t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x,
    y: a * p0.y + b * p1.y + c * p2.y,
  };
}

function reflect(current: Point, prevControl: Point): Point {
  return { x: 2 * current.x - prevControl.x, y: 2 * current.y - prevControl.y };
}

/**
 * Flatten an SVG path `d` (subset: M/L/H/V/C/S/Q/T/Z, absolute & relative)
 * into a polyline of points. Curves are sampled with a fixed number of
 * segments via de Casteljau / Bernstein evaluation. Unknown commands are
 * ignored safely (their numeric arguments are skipped until the next
 * recognised command letter).
 */
export function flattenStrokePath(d: string): Point[] {
  if (!d) return [];
  const tokens = tokenizePath(d);
  const points: Point[] = [];
  let current: Point = { x: 0, y: 0 };
  let start: Point = { x: 0, y: 0 };
  let hasCurrent = false;
  let command: string | null = null;
  let firstMoveOfCommand = false;
  let prevCubicControl2: Point | null = null;
  let prevQuadControl: Point | null = null;
  let prevWasCubic = false;
  let prevWasQuad = false;

  let i = 0;
  const readNum = (): number | null => {
    const tok = tokens[i];
    if (tok && tok.type === 'num') {
      i += 1;
      return tok.value;
    }
    return null;
  };
  const resetReflection = () => {
    prevCubicControl2 = null;
    prevQuadControl = null;
    prevWasCubic = false;
    prevWasQuad = false;
  };

  while (i < tokens.length) {
    const tok = tokens[i];
    if (tok.type === 'cmd') {
      i += 1;
      const letter = tok.value;
      const upper = letter.toUpperCase();
      if (upper === 'Z') {
        if (hasCurrent && (current.x !== start.x || current.y !== start.y)) {
          points.push({ ...start });
          current = { ...start };
        }
        resetReflection();
        command = null;
        firstMoveOfCommand = false;
        continue;
      }
      if ('MLHVCSQT'.includes(upper)) {
        command = letter;
        firstMoveOfCommand = upper === 'M';
        continue;
      }
      // Unknown command (e.g. A): ignore it and any following numbers
      // until the next command letter.
      command = null;
      firstMoveOfCommand = false;
      continue;
    }

    if (!command) {
      // Orphan number (e.g. arguments of an ignored command): skip.
      i += 1;
      continue;
    }

    const relative = command >= 'a' && command <= 'z';
    const upper = command.toUpperCase();
    const resolve = (x: number, y: number): Point =>
      relative ? { x: current.x + x, y: current.y + y } : { x, y };

    switch (upper) {
      case 'M': {
        const x = readNum();
        const y = x === null ? null : readNum();
        if (x === null || y === null) {
          command = null;
          break;
        }
        const p = resolve(x, y);
        points.push({ ...p });
        current = { ...p };
        start = { ...p };
        hasCurrent = true;
        firstMoveOfCommand = false;
        resetReflection();
        break;
      }
      case 'L': {
        const x = readNum();
        const y = x === null ? null : readNum();
        if (x === null || y === null) {
          command = null;
          break;
        }
        const p = resolve(x, y);
        points.push({ ...p });
        current = { ...p };
        hasCurrent = true;
        resetReflection();
        break;
      }
      case 'H': {
        const x = readNum();
        if (x === null) {
          command = null;
          break;
        }
        const p: Point = { x: relative ? current.x + x : x, y: current.y };
        points.push({ ...p });
        current = { ...p };
        hasCurrent = true;
        resetReflection();
        break;
      }
      case 'V': {
        const y = readNum();
        if (y === null) {
          command = null;
          break;
        }
        const p: Point = { x: current.x, y: relative ? current.y + y : y };
        points.push({ ...p });
        current = { ...p };
        hasCurrent = true;
        resetReflection();
        break;
      }
      case 'C': {
        const x1 = readNum();
        const y1 = x1 === null ? null : readNum();
        const x2 = y1 === null ? null : readNum();
        const y2 = x2 === null ? null : readNum();
        const x = y2 === null ? null : readNum();
        const y = x === null ? null : readNum();
        if (x1 === null || y1 === null || x2 === null || y2 === null || x === null || y === null) {
          command = null;
          break;
        }
        const cp1 = resolve(x1, y1);
        const cp2 = resolve(x2, y2);
        const end = resolve(x, y);
        for (let s = 1; s <= CURVE_SEGMENTS; s += 1) {
          points.push(cubicPoint(current, cp1, cp2, end, s / CURVE_SEGMENTS));
        }
        current = { ...end };
        hasCurrent = true;
        prevCubicControl2 = { ...cp2 };
        prevWasCubic = true;
        prevWasQuad = false;
        break;
      }
      case 'S': {
        const x2 = readNum();
        const y2 = x2 === null ? null : readNum();
        const x = y2 === null ? null : readNum();
        const y = x === null ? null : readNum();
        if (x2 === null || y2 === null || x === null || y === null) {
          command = null;
          break;
        }
        const cp1 =
          prevWasCubic && prevCubicControl2 ? reflect(current, prevCubicControl2) : { ...current };
        const cp2 = resolve(x2, y2);
        const end = resolve(x, y);
        for (let s = 1; s <= CURVE_SEGMENTS; s += 1) {
          points.push(cubicPoint(current, cp1, cp2, end, s / CURVE_SEGMENTS));
        }
        current = { ...end };
        hasCurrent = true;
        prevCubicControl2 = { ...cp2 };
        prevWasCubic = true;
        prevWasQuad = false;
        break;
      }
      case 'Q': {
        const x1 = readNum();
        const y1 = x1 === null ? null : readNum();
        const x = y1 === null ? null : readNum();
        const y = x === null ? null : readNum();
        if (x1 === null || y1 === null || x === null || y === null) {
          command = null;
          break;
        }
        const cp: Point = resolve(x1, y1);
        const end = resolve(x, y);
        for (let s = 1; s <= CURVE_SEGMENTS; s += 1) {
          points.push(quadPoint(current, cp, end, s / CURVE_SEGMENTS));
        }
        current = { ...end };
        hasCurrent = true;
        prevQuadControl = { ...cp };
        prevWasQuad = true;
        prevWasCubic = false;
        break;
      }
      case 'T': {
        const x = readNum();
        const y = x === null ? null : readNum();
        if (x === null || y === null) {
          command = null;
          break;
        }
        const cp: Point =
          prevWasQuad && prevQuadControl ? reflect(current, prevQuadControl) : { ...current };
        const end = resolve(x, y);
        for (let s = 1; s <= CURVE_SEGMENTS; s += 1) {
          points.push(quadPoint(current, cp, end, s / CURVE_SEGMENTS));
        }
        current = { ...end };
        hasCurrent = true;
        prevQuadControl = { ...cp };
        prevWasQuad = true;
        prevWasCubic = false;
        break;
      }
      default: {
        command = null;
        break;
      }
    }
    // `firstMoveOfCommand` is only consumed by the M branch above; subsequent
    // coordinate pairs of an M/m command are treated there as line segments
    // because firstMoveOfCommand is cleared after the first pair. To keep
    // that semantics for implicit repeats, normalise M -> L after first pair.
    if (command && command.toUpperCase() === 'M' && !firstMoveOfCommand) {
      command = relativeCommand(command);
    }
  }

  return points;
}

function relativeCommand(command: string): string {
  return command >= 'a' && command <= 'z' ? 'l' : 'L';
}

/**
 * Resample a polyline to `n` points spaced by equal arc length.
 * Endpoints are preserved exactly.
 */
export function resample(points: readonly Point[], n: number): Point[] {
  if (n <= 0) return [];
  if (points.length === 0) return [];
  if (points.length === 1) {
    return Array.from({ length: n }, () => ({ ...points[0] }));
  }

  const dists: number[] = [0];
  for (let i = 1; i < points.length; i += 1) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    dists.push(dists[i - 1] + Math.hypot(dx, dy));
  }
  const total = dists[dists.length - 1];
  if (total === 0) {
    return Array.from({ length: n }, () => ({ ...points[0] }));
  }

  const result: Point[] = [];
  let seg = 1;
  for (let i = 0; i < n; i += 1) {
    if (i === n - 1) {
      result.push({ ...points[points.length - 1] });
      break;
    }
    const target = (total * i) / (n - 1);
    while (seg < dists.length - 1 && dists[seg] < target) {
      seg += 1;
    }
    const segStart = dists[seg - 1];
    const segLen = dists[seg] - segStart;
    const t = segLen === 0 ? 0 : (target - segStart) / segLen;
    const a = points[seg - 1];
    const b = points[seg];
    result.push({
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
    });
  }
  return result;
}

/**
 * Score one user-drawn stroke against a target stroke polyline.
 *
 * Both are resampled to {@link RESAMPLE_COUNT} arc-length-even points.
 * `meanDistance` is the mean sequential (direction-sensitive) paired
 * distance; `endpointDistance` is the larger of the start-point and
 * end-point distances. Matched iff mean <= 16 and endpoint <= 22.
 * Empty / single-point user strokes never match.
 */
export function scoreStroke(
  userPoints: readonly Point[],
  targetPoints: readonly Point[],
): StrokeScore {
  if (!userPoints || userPoints.length < 2 || !targetPoints || targetPoints.length < 2) {
    return { matched: false, meanDistance: Infinity, endpointDistance: Infinity };
  }
  const user = resample(userPoints, RESAMPLE_COUNT);
  const target = resample(targetPoints, RESAMPLE_COUNT);

  let sum = 0;
  for (let i = 0; i < RESAMPLE_COUNT; i += 1) {
    sum += Math.hypot(user[i].x - target[i].x, user[i].y - target[i].y);
  }
  const meanDistance = sum / RESAMPLE_COUNT;
  const startDistance = Math.hypot(user[0].x - target[0].x, user[0].y - target[0].y);
  const endDistance = Math.hypot(
    user[RESAMPLE_COUNT - 1].x - target[RESAMPLE_COUNT - 1].x,
    user[RESAMPLE_COUNT - 1].y - target[RESAMPLE_COUNT - 1].y,
  );
  const endpointDistance = Math.max(startDistance, endDistance);

  return {
    matched:
      meanDistance <= MEAN_DISTANCE_THRESHOLD && endpointDistance <= ENDPOINT_DISTANCE_THRESHOLD,
    meanDistance,
    endpointDistance,
  };
}

/**
 * Score a whole trace: one result per glyph stroke, in order.
 * Strokes the user never drew score as unmatched (Infinity distances).
 */
export function scoreTrace(
  userStrokes: readonly (readonly Point[])[],
  glyph: StrokeGlyphLike,
): TraceStrokeScore[] {
  if (!glyph) return [];
  const strokePaths: readonly string[] = 'strokes' in glyph ? glyph.strokes : glyph;
  return strokePaths.map((d, index) => {
    const target = flattenStrokePath(d);
    const user = userStrokes[index] ?? [];
    const score = scoreStroke(user, target);
    return { index, ...score };
  });
}
