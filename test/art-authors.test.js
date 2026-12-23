// The seven rogue authors (src/art/authors.js): every pose and mark on a stub canvas, the per-frame cost, and who owns which colour.
import test from 'node:test';
import assert from 'node:assert/strict';
import { stubCanvas } from './art-stub.mjs';

const { calls, ctx } = stubCanvas();
const A = await import('../src/art/authors.js');
const { isEnemyHue } = await import('../src/palette.js');
const ENVS = [{ time: 3.7, motion: true, player: { x: 50, y: 80 } }, { time: 0.2, motion: true, player: { x: 900, y: 80 }, white: true }, { time: 9, motion: false, player: { x: 50, y: 80 } }, {}];
const SHAPES = [{ x: 300, y: 200, r: 60 }, { x: 300, y: 200, r: 90, w: 40 }, { x: 300, y: 200, x2: 640, y2: 40, w: 26 }, { x: 5, y: 5 }];
const boss = (kind, au = {}, more = {}) => ({ x: 400, y: 300, r: 40, vs: 1.2, phase: 1, flash: 0, t: 1, ...more, au: { kind, move: 'idle', k: 0, t: 0.1, under: false, stun: 0, marks: [], ...au } });

test('every author draws in every move, phase and motion setting, changes nothing and stays in budget', () => {
  const seen = {};
  for (const kind of A.AUTHOR_KINDS) for (const env of ENVS) for (const phase of [1, 2, 3, undefined]) for (const move of ['idle', 'tell', 'act', 'rest', 'nonsense']) for (const k of [0, 0.1, 0.5, 0.95, 1, undefined, NaN]) for (const o of [{}, { under: true }, { stun: 0.6 }]) {
    const e = boss(kind, { move, k, ...o }, { phase }), was = JSON.stringify(e), c = ctx(); A.drawAuthor(c, e, env); seen[kind] = Math.max(seen[kind] || 0, c.count.drawImage);
    const m = ctx(); A.drawAuthorMarks(m, e, env); assert.equal(c.depth + m.depth, 0, 'save and restore match'); assert.equal(JSON.stringify(e), was, 'the art never changes the boss');
  }
  assert.equal(calls.nan, 0); console.log(seen); for (const n of Object.values(seen)) assert.ok(n <= A.COST.body, `${n} drawImage`);
});
test('every mark draws from any shape of numbers, and an unknown one still warns', () => {
  for (const kind of A.AUTHOR_KINDS) for (const env of ENVS) for (const type of [...A.MARK_TYPES, 'something-new']) for (const s of SHAPES) for (const k of [0, 0.4, 0.8, 1, undefined]) {
    const c = ctx(), e = boss(kind, { move: 'tell', k: 0.5, marks: [{ type, ...s, k }] }); A.drawAuthor(c, e, env); A.drawAuthorMarks(c, e, env); assert.equal(c.depth, 0, type);
  }
  assert.equal(calls.nan, 0); for (const t of A.RED_MARKS) assert.ok(A.MARK_TYPES.includes(t));
});
test('today\'s charge warns without a mark, and missing state falls back', () => {
  let strokes = 0; const c = new Proxy(ctx(), { get: (o, k) => (k === 'stroke' ? () => { strokes++; } : o[k]) }); A.drawAuthorMarks(c, boss('author-night', {}, { mode: 'windup', cAim: 1, modeT: 0.3 }), ENVS[0]); assert.ok(strokes >= 2);
  for (const e of [{}, { x: 1, y: 1 }, boss('author-of-nothing'), { x: 0, y: 0, au: { kind: 'author-green' } }]) { const g = ctx(); A.drawAuthor(g, e, {}); A.drawAuthorMarks(g, e, {}); assert.equal(g.depth, 0); }
  assert.equal(calls.nan, 0);
});
test('a beaten author draws from the blow to the last page', () => {
  for (const kind of A.AUTHOR_KINDS) for (const env of ENVS) for (const t of [0, 0.05, 0.3, 0.5, 1, 9, undefined]) { const c = ctx(); A.drawAuthorFallen(c, { kind, x: 9, y: 9, phase: 2, t }, env); assert.equal(c.depth, 0); }
  assert.equal(calls.nan, 0);
});
test('warmed sprites are not built again, and can be given back', () => {
  for (const kind of A.AUTHOR_KINDS) {
    A.freeAuthor(kind); A.warmAuthor(kind); const n = calls.canvases;
    for (const phase of [1, 2, 3]) for (const move of ['idle', 'tell', 'act', 'rest']) for (const time of [0, 0.3, 1.1]) for (const flash of [false, true]) { const e = boss(kind, { move, k: 0.5 }, { phase }), env = { time, motion: true, player: { x: 0, y: 0 }, white: flash }; A.drawAuthor(ctx(), e, env); A.drawAuthorMarks(ctx(), e, env); }
    assert.equal(calls.canvases, n, `${kind} built ${calls.canvases - n} more`);
  }
});
test('covers keep to the enemy hues; pale paper, black and brass belong to nobody', () => {
  const dark = (h) => [1, 3, 5].every((i) => parseInt(h.slice(i, i + 2), 16) < 64), pale = (h) => [1, 3, 5].every((i) => parseInt(h.slice(i, i + 2), 16) > 150);
  for (const [who, cols] of Object.entries(A.COL)) for (const [n, hex] of Object.entries(cols)) assert.ok(isEnemyHue(hex) || pale(hex) || dark(hex), `${who}.${n} ${hex}`);
  for (const k of A.AUTHOR_KINDS) assert.ok(A.AUTHOR_LOOK[k].glow && A.AUTHOR_LOOK[k].bar && A.AUTHOR_LOOK[k].burst.length);
});
test('the seam\'s own names and fields: line, sink, a landed stamp, no player in env', () => {
  const red = (e) => { const cols = new Set(), c = new Proxy(ctx(), { set: (o, k, v) => { if (k === 'fillStyle' || k === 'strokeStyle') cols.add(v); o[k] = v; return true; } }); A.drawAuthorMarks(c, e, { look: 1 }); return cols.has('#ff4d5e'); };
  const at = { x: 60, y: 60, r: 46 }, line = { x: 100, y: 60, x2: 300, y2: 60, w: 16 };
  assert.ok(red(boss('author-night', { move: 'act', marks: [{ type: 'stamp', ...at, k: 0.5, done: false }] }))); assert.ok(red(boss('author-western', { move: 'tell', marks: [{ type: 'line', ...line, k: 0.5 }] })));
  assert.ok(!red(boss('author-night', { move: 'act', marks: [{ type: 'stamp', ...at, k: 1, done: true }] })), 'a landed stamp is ink, not a warning');
  assert.ok(!red(boss('author-sunken', { move: 'tell', marks: [{ type: 'sink', ...at, k: 0.5 }] })), 'where he dives never hurts');
  const lit = (kind) => { const c = ctx(); A.drawAuthorMarks(c, boss(kind, { move: 'tell', k: 0.9, under: true }), { look: 1 }); return c.count.drawImage || 0; };
  assert.ok(lit('author-horror') > 0, 'closed, his eye still shows over the dark'); assert.equal(lit('author-sunken'), 0);
});
