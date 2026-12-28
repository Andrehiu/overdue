// While the water stands still it is one picture with the floor (drawHeldFloor in src/art/sunken.js), but for the places where a perk look
// draws under it. looksOnFloor() names those places by REACH: every hit, stain and bolt of every look has to stay inside.
import test from 'node:test';
import assert from 'node:assert/strict';
import { traceCtx } from './fit-trace.mjs';
import { CALM, REACH } from '../src/attention.js';
const L = await import('../src/art/looks.js'), { COMBO_PARTS } = await import('../src/art/looks-rules.js');

/** The furthest any drawing of `f` gets, by the distance `d(x, y)` of its corners and outlines. */
function far(f, d) {
  const g = traceCtx(), base = g.drawImage; let m = 0;
  g.drawImage = (c, ...n) => base(c, ...(n.length > 4 ? n.slice(4) : n));   // of the 9-value form, where it lands
  for (const k of ['stroke', 'fillRect', 'strokeRect', 'fillText']) g[k] = () => { throw new Error(`${k}: not measured here`); };
  f(g);
  for (const { box: [[a, b], [c, e]] } of g.images) m = Math.max(m, d(a, b), d(c, e));
  for (const s of g.shapes) for (const l of s.loops) for (const [x, y] of l) m = Math.max(m, d(x, y));
  return m;
}
const LOOKS = [...Object.keys(L.LOOK_PERKS), ...Object.keys(COMBO_PARTS)];

test('hits, stains and bolts of every look stay within the reach the held water keeps free', () => {
  const most = { hit: 0, mark: 0, bolt: 0 };
  for (const b of LOOKS) for (const l of [2, 3]) {
    for (const r of [14, 24, 46, 60]) for (const motion of [true, false]) for (const all of [true, false]) for (const seed of [0, 1, 2, 3, 4, 5]) for (const k of [0, 0.05, 0.1, 0.2, 0.3, 0.5, 0.7, 0.9, 0.99]) for (const a of [0, 0.8, 2.4, 3.9]) most.hit = Math.max(most.hit, far((g) => L.drawLookHit(g, b, l, 0, 0, a, k, r, motion, { crowd: 0, seed, all, lost: 2, streak: 1, side: seed }), Math.hypot) * CALM.hit.z);
    for (const seed of [0, 1, 2, 3, 4, 5, 6, 7]) for (const k of [0, 0.5, 0.9]) most.mark = Math.max(most.mark, far((g) => L.drawLookMark(g, b, l, 0, 0, k, seed, { crowd: 0, seed }), Math.hypot) * CALM.mark.z);
    for (const d of [5, 40, 100, 300]) for (const k of [0, 0.5, 0.9]) for (const seed of [0, 1, 2, 3]) most.bolt = Math.max(most.bolt, far((g) => L.drawLookBolt(g, b, l, 0, 0, d, 0, k, seed), (x, y) => Math.max(-x, x - d, Math.abs(y))) * CALM.bolt.z);
  }
  console.log(`furthest: hit ${most.hit.toFixed(0)}, stain ${most.mark.toFixed(0)}, bolt ${most.bolt.toFixed(0)} px`);
  for (const [n, v] of Object.entries(most)) { assert.ok(v > 5, `${n} was drawn`); assert.ok(v <= REACH[n], `${n}: ${v.toFixed(1)} px, REACH says ${REACH[n]}`); }
});
