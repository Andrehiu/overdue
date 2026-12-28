// The pieces of water that get copied (src/wet-blocks.js) and when the picture of floor and still water may be shown again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';
import { BLOCK, newMask, markBox, markLines, markArea, join, touched, rects, stillHeld } from '../src/wet-blocks.js';
stubCanvas();
const S = await import('../src/art/sunken.js');

const count = (m) => m.on.reduce((n, v) => n + v, 0), at = (m, x, y) => m.on[Math.floor(y / BLOCK) * m.cols + Math.floor(x / BLOCK)];
const SQUARE = [[[100, 100], [200, 100], [200, 180], [100, 180]]];

test('a mask covers the outline, what it encloses, and nothing far away', () => {
  const m = markArea(newMask(400, 300), SQUARE, 4);
  for (const [x, y] of [[100, 100], [199, 179], [150, 140], [97, 97]]) assert.equal(at(m, x, y), 1, `${x},${y}`);
  for (const [x, y] of [[60, 140], [250, 140], [150, 30], [150, 260]]) assert.equal(at(m, x, y), 0, `${x},${y}`);
  assert.equal(at(markLines(newMask(400, 300), SQUARE, 4), 150, 140), 0, 'lines alone leave the middle out');
  const ring = markArea(newMask(900, 700), [[[100, 100], [700, 100], [700, 600], [100, 600]], [[300, 250], [300, 450], [500, 450], [500, 250]]], 4);
  for (const [x, on] of [[50, 0], [200, 1], [400, 0], [600, 1], [800, 0]]) assert.equal(at(ring, x, 350), on, `a hole in the water stays dry, x ${x}`);
});

test('pieces hold the whole mask, never overlap, and leave out every large hole', () => {
  let v = 7; const rnd = () => (v = (v * 16807) % 2147483647) / 2147483647;
  for (const share of [0, 0.02, 0.1, 0.5, 1]) for (const spare of [1, 20, 60]) {
    const m = newMask(500, 310); m.on.forEach((_, i) => { m.on[i] = rnd() < share ? 1 : 0; });
    const seen = new Uint8Array(m.on.length); for (const [a, b, c, d] of rects(m, spare)) for (let y = b; y < d; y++) for (let x = a; x < c; x++) seen[y * m.cols + x]++;
    assert.ok(seen.every((n, i) => n <= 1 && n >= m.on[i]), `share ${share}, spare ${spare}`);
    if (spare === 1) assert.deepEqual([...seen], [...m.on], 'with nothing to spare: the mask itself');
  }
  const m = newMask(480, 360); for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) if (x < 3 || y < 3 || x >= m.cols - 3 || y >= m.rows - 3) m.on[y * m.cols + x] = 1;
  const ring = rects(m); assert.equal(ring.length, 4, 'water round a dry middle: four pieces'); assert.equal(ring.reduce((n, [a, b, c, d]) => n + (c - a) * (d - b), 0), count(m));
});

test('join has both, touched only what a box and the mask share, boxes off the room are fine', () => {
  const a = markBox(newMask(400, 300), 0, 0, 50, 50), b = markBox(newMask(400, 300), 200, 200, 260, 260), j = join(a, b);
  assert.equal(count(j), count(a) + count(b)); assert.equal(at(a, 230, 230), 0, 'the first mask is left as it was');
  const t = touched(j, [[40, 40, 230, 45], [-90, -90, -50, -50], [900, 900, 950, 950]]);
  assert.equal(at(t, 45, 42), 1); assert.equal(at(t, 100, 42), 0); assert.equal(at(t, 10, 10), 0); assert.ok(count(t) > 0 && count(t) < count(a));
});

test('the held picture is rebuilt when the level, the floor, the scale or the motion setting changes, and never shown while the water moves', () => {
  const floor = {}, was = { level: 2, floor, scale: 1.7, motion: true }, now = { ...was, dir: 0 };
  assert.equal(stillHeld(was, now), true); assert.equal(stillHeld(null, now), false);
  for (const change of [{ level: 1 }, { floor: {} }, { scale: 1.5 }, { motion: false }, { dir: 1 }, { dir: -1 }]) assert.equal(stillHeld(was, { ...now, ...change }), false, JSON.stringify(change));
  assert.equal(stillHeld({ ...was, level: 0 }, { ...now, level: 0 }), false, 'dry floor needs no picture');
});

// ---- the same through the art, on a canvas that has a scale
function screen(s) {
  const drawn = [], c = { canvas: { width: 900, height: 500 }, globalAlpha: 1, drawn, getTransform: () => ({ a: s.v, b: 0, c: 0, d: s.v, e: 0, f: 0 }), drawImage: (img, ...n) => drawn.push([img, ...n]) };
  return new Proxy(c, { get: (o, k) => (k in o ? o[k] : () => {}) });
}
const room = () => { const cols = 20, rows = 12, depth = new Uint8Array(cols * rows); for (let y = 0; y < rows; y++) for (let x = 0; x < 9; x++) depth[y * cols + x] = x < 3 ? 1 : x < 6 ? 2 : 3; return S.makeTide({ w: 600, h: 360, cell: 30, cols, rows, depth, solid: new Uint8Array(cols * rows) }); };
const frame = (ctx, tide, st, env, floor, id, boxes = []) => { ctx.drawn.length = 0; const held = S.drawHeldFloor(ctx, tide, st, env, floor, id, boxes); S.drawTide(ctx, tide, st, env); S.drawTideTell(ctx, tide, st, env); return held; };

test('in play: the picture is baked last, kept while nothing changes, and dropped when the water moves or the room is left', () => {
  const s = { v: 1.4 }, ctx = screen(s), tide = room(), env = { time: 0.4, motion: true }, floor = { width: 840, height: 504, getContext: 1 }, id = {}, hold = { level: 2, dir: 0 };
  let n = 0; while (!frame(ctx, tide, hold, env, floor, id) && n++ < 20); assert.ok(n >= 3 && n < 8, `ready after ${n} frames, one sheet a frame`);
  const first = tide.held; assert.equal(first.level, 2);
  for (let i = 0; i < 5; i++) { assert.equal(frame(ctx, tide, hold, env, floor, id), true); assert.equal(tide.held, first, 'not baked again'); }
  const full = ctx.drawn.length; assert.equal(ctx.drawn.filter(([img]) => img === tide.baked['2|floor'].canvas).length, 0, 'the water is in the picture');
  frame(ctx, tide, hold, env, floor, id, [[60, 60, 100, 100]]); const under = ctx.drawn.filter(([img]) => img === floor), over = ctx.drawn.filter(([img]) => img === tide.baked['2|floor'].canvas);
  assert.ok(under.length && under.length === over.length && ctx.drawn.length > full, 'where something lies on the floor, bare floor goes back and the water over it');
  assert.equal(frame(ctx, tide, hold, env, floor, id, null), false); assert.ok(ctx.drawn.some(([img]) => img === tide.baked['2|floor'].canvas), 'anywhere: the old way');
  frame(ctx, tide, hold, env, floor, {}); assert.notEqual(tide.held, first, 'a new floor');
  assert.equal(frame(ctx, tide, { level: 2, dir: 1, k: 0.2 }, env, floor, id), false); assert.equal(tide.held, null);
  for (let i = 0; i < 12; i++) frame(ctx, tide, { level: 2, dir: 1, k: 0.2 }, env, floor, id);
  frame(ctx, tide, { level: 3, dir: 0 }, env, floor, id); assert.equal(frame(ctx, tide, { level: 3, dir: 0 }, env, floor, id), true, 'ready a frame after the level is reached'); assert.equal(tide.held.level, 3);
  s.v = 1.2; assert.equal(frame(ctx, tide, { level: 3, dir: 0 }, env, floor, id), false, 'another scale');
  for (let i = 0; i < 9; i++) frame(ctx, tide, { level: 3, dir: 0 }, env, floor, id);
  const c = tide.held.canvas; S.freeBaked(tide); assert.equal(tide.held, null); assert.equal(c.width, 0); assert.deepEqual(tide.baked, {});
});
