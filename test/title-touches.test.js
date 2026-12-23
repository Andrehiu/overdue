// The title's quiet touches (src/title-touches.js): one at a time, in the lamp's wait, clear of the text, soft.
import test from 'node:test';
import assert from 'node:assert/strict';
import { FLICKER, lampDim } from '../src/title-flicker.js';
import { GAP, TOUCHES, isFree, touchNow } from '../src/title-touches.js';
const scene = (w, h) => { const u = w / 844; return { w, h, u, keep: [[240 * u, 161 * u, 363 * u, h - 161 * u]], lamps: [[27, 117], [27, 257], [817, 117], [817, 257]].map((p) => p.map((v) => v * u)), shelves: [[133, 75, 20, 70], [691, 75, 20, 70], [327, 73, 70, 20], [230, 293, 20, 40]].map(([x, y, a, b]) => ({ x: x * u, y: y * u, w: a * u, h: b * u })) }; };
const pen = () => { const calls = []; return { calls, g: new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? () => ({ addColorStop(p, c) { assert.ok(!/NaN|undefined/.test(c), c); } }) : (...a) => { for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)} ${a}`); calls.push(k); }), set: () => true }) }; };
test('every touch finds its place at 844 x 390, clear of the text, and draws real numbers', () => {
  const s = scene(844, 390);
  for (const q of TOUCHES) { const p = q.at(s); assert.ok(p, q.id); const { g, calls } = pen(); for (let k = 0.02; k < 1; k += 0.07) q.draw(g, p, k, k * q.s, s.u); if (!q.dim) assert.ok(calls.length > 5, q.id); }
  assert.equal(isFree(s, 200, 200, 40 - GAP + 1, 10), false); assert.equal(isFree(s, 200, 200, 40 - GAP, 10), true);
});
test('no room (text everywhere, no shelves): the touch stays away instead of covering the text', () => {
  const s = { ...scene(844, 390), keep: [[0, 0, 844, 390]] }; for (const q of TOUCHES) if (!q.dim) assert.equal(q.at(s), null, q.id);
  for (const id of ['eyes', 'book', 'glow']) assert.equal(TOUCHES.find((q) => q.id === id).at({ ...s, keep: [], shelves: [] }), null);
});
test('one a wait, never while the lamp moves, at least 3.9 s of stillness on both sides, all ten before a repeat', () => {
  const f = {}, runs = []; let cur = null;
  for (let t = 5; t < 900; t += 1 / 30) {
    const lamp = lampDim(f, t), on = touchNow(f, t); if (on) assert.equal(lamp, 0);
    if (on && !cur) { assert.equal(on.fresh, true); cur = { id: on.touch.id, a: t, from: f.from, at: f.at }; } else if (on) assert.equal(on.fresh, false);
    if (!on && cur) { runs.push({ ...cur, b: t }); cur = null; }
  }
  assert.ok(runs.length > 25); for (const r of runs) { assert.ok(r.a - r.from > 3.9 && r.at - r.b > 3.9, r.id); }
  for (let i = 0; i + 10 <= runs.length; i += 10) assert.equal(new Set(runs.slice(i, i + 10).map((r) => r.id)).size, 10);
  assert.ok(Math.max(...TOUCHES.map((q) => q.s)) + 7.8 <= FLICKER.every[0]);
});
test('the "!" only dims: softly, never out', () => { const n = TOUCHES.find((q) => q.dim); let last = 0; for (let t = 0; t <= n.s; t += 1 / 60) { const d = n.dim(t / n.s); assert.ok(d >= 0 && d <= 0.63 && Math.abs(d - last) < 0.06); last = d; } assert.ok(last < 0.01); });
