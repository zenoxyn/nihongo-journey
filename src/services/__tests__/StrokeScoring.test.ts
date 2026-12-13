import assert from 'node:assert/strict';
import test from 'node:test';
import strokeOrderData from '../../data/datasets/writing-system/stroke-order.json';
import {
  flattenStrokePath,
  resample,
  scoreStroke,
  scoreTrace,
  type Point,
} from '@/src/services/StrokeScoring';

interface StrokeGlyph {
  strokes: string[];
  numbers: Array<[number, number]>;
}

const GLYPHS = (strokeOrderData as unknown as { glyphs: Record<string, StrokeGlyph> }).glyphs;

function pointsNear(points: Point[], dx: number, dy: number): Point[] {
  return points.map((p) => ({ x: p.x + dx, y: p.y + dy }));
}

test('flattenStrokePath handles absolute/relative line, H/V, cubic and Z commands', () => {
  const line = flattenStrokePath('M10,10 L30,10 H40 V30');
  assert.deepEqual(line[line.length - 1], { x: 40, y: 30 });
  assert.deepEqual(line[0], { x: 10, y: 10 });

  const rel = flattenStrokePath('m10,10 l10,0 h5 v5 z');
  assert.deepEqual(rel[0], { x: 10, y: 10 });
  // closes back to the subpath start
  assert.deepEqual(rel[rel.length - 1], { x: 10, y: 10 });

  const cubic = flattenStrokePath('M0,0 C10,0 10,10 20,10');
  assert.equal(cubic.length, 1 + 12);
  assert.deepEqual(cubic[cubic.length - 1], { x: 20, y: 10 });

  const relCubic = flattenStrokePath('M31.01,33c0.88,0.88 2.75,1.82 5.25,1.75');
  assert.deepEqual(relCubic[0], { x: 31.01, y: 33 });
  const end = relCubic[relCubic.length - 1];
  assert.ok(Math.abs(end.x - 36.26) < 1e-9 && Math.abs(end.y - 34.75) < 1e-9);

  // Unknown commands are ignored safely, not thrown on.
  assert.doesNotThrow(() => flattenStrokePath('M0,0 A5,5 0 0 1 10,10 L20,20'));
  assert.deepEqual(flattenStrokePath(''), []);
});

test('flattenStrokePath handles S/Q/T smooth commands', () => {
  const s = flattenStrokePath('M0,0 C10,0 10,10 20,10 S30,20 40,20');
  assert.deepEqual(s[s.length - 1], { x: 40, y: 20 });
  const q = flattenStrokePath('M0,0 Q10,10 20,0 T40,0');
  assert.deepEqual(q[q.length - 1], { x: 40, y: 0 });
});

test('resample returns n arc-length-even points preserving endpoints', () => {
  const pts: Point[] = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ];
  const out = resample(pts, 5);
  assert.equal(out.length, 5);
  assert.deepEqual(out[0], { x: 0, y: 0 });
  assert.deepEqual(out[4], { x: 10, y: 10 });
  // total length 20, step 5: midpoint is the corner
  assert.deepEqual(out[2], { x: 10, y: 0 });
  assert.deepEqual(resample([], 5), []);
  assert.equal(resample([{ x: 3, y: 4 }], 3).length, 3);
});

test('perfect trace of real glyphs (あ and 駅) passes every stroke', () => {
  for (const char of ['あ', '駅']) {
    const glyph = GLYPHS[char];
    assert.ok(glyph, `glyph ${char} exists`);
    for (const d of glyph.strokes) {
      const target = flattenStrokePath(d);
      const score = scoreStroke(target, target);
      assert.equal(score.matched, true, `${char} stroke ${d} should match itself`);
      assert.ok(score.meanDistance < 1e-9);
      assert.ok(score.endpointDistance < 1e-9);
    }
    const trace = scoreTrace(
      glyph.strokes.map((d) => flattenStrokePath(d)),
      glyph,
    );
    assert.equal(trace.length, glyph.strokes.length);
    assert.ok(trace.every((r) => r.matched));
  }
});

test('sloppy trace within tolerance passes (loose thresholds, not calligraphy)', () => {
  const target = flattenStrokePath(GLYPHS['あ'].strokes[0]);
  // Deterministic jitter of up to ~7 viewBox units, tapering at the ends.
  const sloppy = target.map((p, i) => {
    const taper = i === 0 || i === target.length - 1 ? 0 : 1;
    return {
      x: p.x + taper * ((i % 3) - 1) * 5,
      y: p.y + taper * ((i % 2) * 2 - 1) * 5,
    };
  });
  const score = scoreStroke(sloppy, target);
  assert.equal(score.matched, true);
  assert.ok(score.meanDistance <= 16 && score.endpointDistance <= 22);
});

test('empty and single-point strokes fail', () => {
  const target = flattenStrokePath(GLYPHS['あ'].strokes[0]);
  assert.equal(scoreStroke([], target).matched, false);
  assert.equal(scoreStroke([{ x: target[0].x, y: target[0].y }], target).matched, false);
  const trace = scoreTrace([], GLYPHS['あ']);
  assert.equal(trace.length, GLYPHS['あ'].strokes.length);
  assert.ok(trace.every((r) => !r.matched));
});

test('reversed stroke direction fails for an asymmetric stroke', () => {
  const target = flattenStrokePath(GLYPHS['あ'].strokes[0]);
  const reversed = [...target].reverse();
  const score = scoreStroke(reversed, target);
  assert.equal(score.matched, false);
  // direction-sensitivity: sequential distances blow up when reversed
  assert.ok(score.meanDistance > 16);
});

test('stroke drawn far away from the target fails', () => {
  const target = flattenStrokePath(GLYPHS['あ'].strokes[0]);
  const far = pointsNear(target, 45, 40);
  const score = scoreStroke(far, target);
  assert.equal(score.matched, false);
  assert.ok(score.meanDistance > 16);
  assert.ok(score.endpointDistance > 22);
});

test('flattened points of all glyphs stay inside the 109 viewBox', () => {
  const chars = Object.keys(GLYPHS);
  // 160 glyphs at HEAD 6c95f0c; later data expansions only add glyphs,
  // so assert a floor here and loop over every glyph actually present.
  assert.ok(chars.length >= 160, `expected at least 160 glyphs, got ${chars.length}`);
  for (const char of chars) {
    for (const d of GLYPHS[char].strokes) {
      const pts = flattenStrokePath(d);
      assert.ok(pts.length >= 2, `${char} stroke flattens to at least 2 points`);
      for (const p of pts) {
        assert.ok(
          p.x >= 0 && p.x <= 109 && p.y >= 0 && p.y <= 109,
          `${char} point (${p.x},${p.y}) outside viewBox for ${d}`,
        );
      }
    }
  }
});
